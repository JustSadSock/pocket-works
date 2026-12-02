import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { requestFromEvent, requestFromInputs, loadSuites, resolveTasks, partition, ISSUE_TITLE, MAX_SUITES } from './plan.mjs';
import { summarize, reportMarkdown } from './aggregate.mjs';

const createFixture = () => {
  const root = mkdtempSync(join(tmpdir(), 'pw-qa-'));
  const dir = join(root, 'apps', 'test-app');
  mkdirSync(join(dir, 'qa'), { recursive: true });
  writeFileSync(join(dir, 'app.config.json'), '{}');
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Test</title>');
  writeFileSync(join(dir, 'model.test.mjs'), '');
  writeFileSync(join(dir, 'qa', 'trial.mjs'), '');
  writeFileSync(join(dir, 'qa', 'flow.spec.ts'), '');
  return { root, dir, cleanup: () => rmSync(root, { recursive: true, force: true }) };
};
const manifest = fixture => {
  writeFileSync(join(fixture.dir, 'qa.plan.json'), JSON.stringify({
    schema: 1, suites: [
      { id: 'regression', kind: 'node-test', files: ['model.test.mjs'] },
      { id: 'parameter-sweep', kind: 'node', tier: 'deep',
        entry: 'qa/trial.mjs', args: ['--seed={seed}', '--out={output}/data.json'], seeds: [413, 7777, 9001] },
      { id: 'visual', kind: 'visual', viewports: ['mobile', 'desktop'],
        ready: 'body', steps: [{ action: 'visible', selector: 'body' }] },
      { id: 'interaction', kind: 'playwright', files: ['qa/flow.spec.ts'], tier: 'deep' }
    ]
  }));
};

test('fallback discovers tests and browser capture for any standalone app', () => {
  const f = createFixture();
  try {
    assert.deepEqual(loadSuites(f.root, 'test-app').map(x => x.id), ['regression', 'visual']);
    assert.equal(resolveTasks(f.root, { apps: ['test-app'] }).length, 2);
  } finally { f.cleanup(); }
});

test('agent-owned deep profiles fan out multiple seeds with no shell command', () => {
  const f = createFixture();
  try {
    manifest(f);
    const smoke = resolveTasks(f.root, { apps: ['test-app'], profile: 'smoke' });
    assert.equal(smoke[0].install, false);
    assert.deepEqual(smoke.map(t => t.suite), ['regression', 'visual']);
    const full = resolveTasks(f.root, { apps: ['test-app'], profile: 'deep' });
    assert.equal(full.length, 6);
    assert.equal(partition(full).cpu.include.length, 4);
    assert.equal(partition(full).browser.include.length, 2);
    assert(full.some(t => t.key === 'test-app-parameter-sweep-7777'));
  } finally { f.cleanup(); }
});

test('accepts 17 valid suites and selects exactly one Genesis Developed browser job', () => {
  const f = createFixture();
  try {
    const suites = Array.from({ length: 17 }, (_, i) => ({
      id: i === 0 ? 'genesis-developed-chromium' : 'suite-' + String(i).padStart(2, '0'),
      kind: i === 0 ? 'browser-node' : 'node',
      entry: 'qa/trial.mjs',
      ...(i === 0 ? { args: ['genesis-developed-chromium'] } : {})
    }));
    writeFileSync(join(f.dir, 'qa.plan.json'), JSON.stringify({ schema: 1, suites }));

    assert.equal(loadSuites(f.root, 'test-app').length, 17);
    const tasks = resolveTasks(f.root, {
      apps: ['test-app'], suite: 'genesis-developed-chromium', profile: 'smoke'
    });
    assert.deepEqual(tasks, [{
      key: 'test-app-genesis-developed-chromium',
      app: 'test-app',
      suite: 'genesis-developed-chromium',
      kind: 'browser-node',
      seed: null,
      install: false
    }]);
    const matrix = partition(tasks);
    assert.deepEqual(matrix.browser.include, tasks);
    assert.deepEqual(matrix.cpu.include, []);
  } finally { f.cleanup(); }
});

test('suite manifest capacity is bounded at MAX_SUITES', () => {
  const f = createFixture();
  try {
    const makeSuites = count => Array.from({ length: count }, (_, i) => ({
      id: 'suite-' + String(i).padStart(2, '0'),
      kind: 'node',
      entry: 'qa/trial.mjs'
    }));
    const cfg = join(f.dir, 'qa.plan.json');
    writeFileSync(cfg, JSON.stringify({ schema: 1, suites: makeSuites(MAX_SUITES) }));
    assert.equal(loadSuites(f.root, 'test-app').length, MAX_SUITES);

    writeFileSync(cfg, JSON.stringify({ schema: 1, suites: makeSuites(MAX_SUITES + 1) }));
    assert.throws(() => loadSuites(f.root, 'test-app'), new RegExp('1-' + MAX_SUITES + ' suites'));
  } finally { f.cleanup(); }
});

test('rejects path escapes and runaway matrix size', () => {
  const f = createFixture();
  try {
    manifest(f);
    const cfg = join(f.dir, 'qa.plan.json');
    const suites = JSON.parse(readFileSync(cfg, 'utf8'));
    suites.suites[0].files = ['../../secrets.test.mjs'];
    writeFileSync(cfg, JSON.stringify(suites));
    assert.throws(() => loadSuites(f.root, 'test-app'), /Unsafe QA file path/);
    suites.suites[0].files = ['model.test.mjs'];
    suites.suites[1].seeds = Array.from({ length: 21 }, (_, i) => i + 1);
    writeFileSync(cfg, JSON.stringify(suites));
    assert.throws(() => loadSuites(f.root, 'test-app'), /max 20/);
    assert.throws(() => resolveTasks(f.root, { apps: ['../test-app'] }), /Invalid/);
  } finally { f.cleanup(); }
});

test('only owner-issued requests may start agent dispatch', () => {
  const body = '{"app":"test-app","profile":"deep","suite":"parameter-sweep"}';
  const event = { action: 'opened', issue: { title: ISSUE_TITLE,
    user: { login: 'JustSadSock' }, body } };
  assert.deepEqual(requestFromEvent(event, 'issues', 'JustSadSock'),
    { app: 'test-app', profile: 'deep', suite: 'parameter-sweep' });
  assert.throws(() => requestFromEvent(event, 'issues', 'stranger'), /Untrusted/);
  assert.throws(() => requestFromEvent({ ...event, issue: { ...event.issue, user: { login: 'stranger' } } }, 'issues', 'JustSadSock'), /Untrusted/);
  assert.throws(() => requestFromInputs({ app: 'a', shell: 'rm -rf /' }), /Unknown/);
  assert.throws(() => requestFromInputs({ app: '../evil' }), /valid app slug/);
});

test('aggregate fails closed when reports are missing or failed', () => {
  const f = createFixture();
  try {
    const good = join(f.root, 'qa-x');
    mkdirSync(good, { recursive: true });
    writeFileSync(join(good, 'result.json'), '{"app":"test-app","suite":"visual","success":true,"durationMs":25}');
    const complete = summarize(f.root, ['x']);
    assert.equal(complete.success, true);
    assert.match(reportMarkdown(complete), /1\/1 passed/);
    assert.deepEqual(summarize(f.root, ['x', 'y']).missing, ['y']);
    writeFileSync(join(good, 'result.json'), '{"app":"test-app","suite":"visual","success":false}');
    assert.equal(summarize(f.root, ['x']).success, false);
  } finally { f.cleanup(); }
});


test('large maintenance PR keeps all tasks while manual request remains bounded', () => {
 const f = createFixture();
 try {
  const apps = Array.from({length: 24}, (_,i) => 'app-'+i);
  for(const app of apps){const dir=join(f.root,'apps',app);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'app.config.json'),'{}');writeFileSync(join(dir,'index.html'),'<!doctype html>');writeFileSync(join(dir,'model.test.mjs'),'');}
  assert.throws(()=>resolveTasks(f.root,{apps}),/Too many QA jobs/);
  const tasks=resolveTasks(f.root,{apps,pullRequest:true});
  assert.equal(tasks.length,48);assert.equal(partition(tasks).cpu.include.length,24);assert.equal(partition(tasks).browser.include.length,24);
  assert.equal(new Set(tasks.map(t=>t.key)).size,48);
 } finally {f.cleanup();}
});
