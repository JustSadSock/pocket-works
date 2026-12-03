import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { requestFromEvent, requestFromInputs, resolveTargetSha, loadSuites, resolveTasks, partition, ISSUE_TITLE, MAX_SUITES } from './plan.mjs';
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

test('manifest capacity accepts 17 and 24 suites and rejects 25', () => {
  const f = createFixture();
  try {
    assert.equal(MAX_SUITES, 24);
    const cfg = join(f.dir, 'qa.plan.json');
    const writeSuites = count => writeFileSync(cfg, JSON.stringify({
      schema: 1,
      suites: Array.from({ length: count }, (_, i) => ({
        id: 'suite-' + (i + 1), kind: 'visual'
      }))
    }));
    for (const count of [17, 24]) {
      writeSuites(count);
      assert.equal(loadSuites(f.root, 'test-app').length, count);
    }
    writeSuites(25);
    assert.throws(() => loadSuites(f.root, 'test-app'),
      /Too many QA suites \(25 > 24\) for test-app/);
  } finally { f.cleanup(); }
});

test('genesis-developed-chromium selection from 17 suites creates one Browser task and no CPU task', () => {
  const f = createFixture();
  try {
    const suites = [{
      id: 'genesis-developed-chromium',
      kind: 'browser-node',
      tier: 'smoke',
      entry: 'qa/trial.mjs',
      args: ['genesis-developed-chromium']
    }];
    for (let i = 1; i < 17; i++)
      suites.push({ id: 'support-' + i, kind: 'visual' });
    writeFileSync(join(f.dir, 'qa.plan.json'), JSON.stringify({ schema: 1, suites }));

    assert.equal(loadSuites(f.root, 'test-app').length, 17);
    const tasks = resolveTasks(f.root, {
      apps: ['test-app'], suite: 'genesis-developed-chromium', profile: 'smoke'
    });
    const matrices = partition(tasks);
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].kind, 'browser-node');
    assert.equal(matrices.browser.include.length, 1);
    assert.equal(matrices.cpu.include.length, 0);
  } finally { f.cleanup(); }
});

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

test('owner Issue may pin one exact Git SHA without changing legacy request defaults', () => {
  const workflowSha = 'b'.repeat(40);
  const ref = 'a'.repeat(40);
  const event = { action: 'opened', issue: { title: ISSUE_TITLE,
    user: { login: 'JustSadSock' },
    body: JSON.stringify({ app: 'test-app', suite: 'journey', profile: 'smoke', ref }) } };
  const request = requestFromEvent(event, 'issues', 'JustSadSock');
  assert.deepEqual(request, { app: 'test-app', suite: 'journey', profile: 'smoke', ref });
  assert.equal(resolveTargetSha(request, workflowSha), ref);
  assert.throws(() => requestFromEvent({
    ...event, issue: { ...event.issue, body: JSON.stringify({ app: 'test-app', ref: 'abc123' }) }
  }, 'issues', 'JustSadSock'), /full 40-character lowercase Git SHA/);
  assert.throws(() => requestFromInputs({ app: 'test-app', ref }), /Unknown QA request field/);
  assert.deepEqual(requestFromEvent({ inputs: { app: 'test-app', suite: 'journey', profile: 'deep' } },
    'workflow_dispatch', 'JustSadSock'), { app: 'test-app', suite: 'journey', profile: 'deep' });
  assert.equal(resolveTargetSha({ app: 'test-app' }, workflowSha), workflowSha);
  assert.throws(() => resolveTargetSha({ app: 'test-app' }, 'not-a-sha'), /full 40-character/);
  assert.throws(() => requestFromEvent(event, 'issues', 'stranger'), /Untrusted/);
});

test('plan, CPU and Browser jobs all pin the same resolved target SHA', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/universal-qa.yml', import.meta.url), 'utf8');
  const section = (name, next) => {
    const start = workflow.indexOf('\n  ' + name + ':');
    const end = workflow.indexOf('\n  ' + next + ':', start + 1);
    assert(start >= 0 && end > start, 'workflow job section exists: ' + name);
    return workflow.slice(start, end);
  };
  const plan = section('plan', 'receipt_discovery');
  const cpu = section('cpu', 'browser');
  const browser = section('browser', 'summary');
  assert.match(plan, /ref: \$\{\{ steps\.target\.outputs\.target_sha \}\}/);
  assert.match(plan, /path: qa-target/);
  assert.match(plan, /QA_SOURCE_ROOT:/);
  assert.match(cpu, /ref: \$\{\{ needs\.plan\.outputs\.target_sha \}\}/);
  assert.match(browser, /ref: \$\{\{ needs\.plan\.outputs\.target_sha \}\}/);
  assert.ok(browser.includes('run: test "$(git -c safe.directory="$GITHUB_WORKSPACE" rev-parse HEAD)" = "$QA_TARGET_SHA"'));
  assert.match(workflow, /target_sha: \$\{\{ steps\.target\.outputs\.target_sha \}\}/);
  assert.match(workflow, /node scripts\/universal-qa\/plan\.mjs --resolve-target/);
  assert.match(workflow, /QA_TARGET_SHA: \$\{\{ needs\.plan\.outputs\.target_sha \}\}/);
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
    const sourceSha = 'a'.repeat(40);
    assert.match(reportMarkdown(complete, sourceSha), new RegExp(sourceSha));
    assert.throws(() => reportMarkdown(complete, 'not-a-sha'), /Invalid QA source SHA/);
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
