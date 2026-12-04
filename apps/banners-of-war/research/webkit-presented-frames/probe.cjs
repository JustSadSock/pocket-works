// One isolated protocol probe for Playwright 1.55.0 / WebKit 2203.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { dirname, join } = require('node:path');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');
const playwright = require('playwright');
const playwrightVersion = require('playwright/package.json').version;
const { browsers } = require(join(dirname(require.resolve('playwright-core/package.json')), 'browsers.json'));

async function main() {
  assert.equal(playwrightVersion, '1.55.0');
  const { revision } = browsers.find(browser => browser.name === 'webkit');
  assert.equal(revision, '2203');

  const browser = await playwright.webkit.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    // The pinned package exposes no public WebKit inspector session.
    const delegate = page._connection.toImpl(page).delegate;
    const { _pageProxySession: proxy, _session: target } = delegate;
    await page.setContent(`<!doctype html><style>
      body { margin: 0; background: #203349 }
      #bar { width: 160px; height: 900px; background: #e0a044 }
      .moving { animation: slide 1s linear infinite }
      @keyframes slide { to { transform: translateX(1280px) } }
      </style><div id="bar"></div>`);
    const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }));
    assert.deepEqual(viewport, { width: 1440, height: 900, dpr: 1 });

    async function attempt(call) {
      try { return { ok: true, result: await call() }; }
      catch (error) { return { ok: false, error: error.message.split('\n')[0] }; }
    }
    const protocolChecks = {
      pageCDP: await attempt(() => context.newCDPSession(page)),
      browserCDP: await attempt(() => browser.newBrowserCDPSession()),
      schemaDiscovery: await attempt(() => target.send('Schema.getDomains')),
      chromiumScreencastCommand: await attempt(() => target.send('Page.startScreencast', {})),
    };

    const captures = [];
    const timeline = [];
    const started = performance.now();
    let phase = 'static-before';
    proxy.on('Screencast.screencastFrame', payload => {
      const { data, ...fields } = payload;
      captures.push({
        phase,
        receivedAfterMs: performance.now() - started,
        fields,
        jpegSha256: createHash('sha256').update(data, 'base64').digest('hex'),
      });
    });
    function record(entry) {
      if (entry.type === 'RenderingFrame' || entry.type === 'Composite') {
        const { type, startTime, endTime } = entry;
        timeline.push({ phase, type, startTime, endTime, sourceFields: Object.keys(entry).sort() });
      }
      for (const child of entry.children ?? []) record(child);
    }
    target.on('Timeline.eventRecorded', ({ record: event }) => record(event));

    protocolChecks.timeline = await attempt(async () => {
      await target.send('Timeline.enable');
      return target.send('Timeline.start', { maxCallStackDepth: 0 });
    });
    try {
      // Use Playwright's existing ACK handling for the browser's image event.
      await delegate.setScreencastOptions({ width: 1440, height: 900, quality: 40 });
      await delay(350);
      phase = 'animation';
      await page.evaluate(() => document.getElementById('bar').className = 'moving');
      await delay(1500);
      phase = 'static-after';
      await page.evaluate(() => document.getElementById('bar').className = '');
      await delay(350);
      await delegate.setScreencastOptions(null);
    } finally {
      if (protocolChecks.timeline.ok) await target.send('Timeline.stop');
    }
    assert(captures.length > 0, 'WebKit screencast produced no image events');
    const domain = {
      protocol: 'Screencast.screencastFrame',
      frames: captures.length,
      uniqueJpegs: new Set(captures.map(frame => frame.jpegSha256)).size,
      timestamps: captures.filter(({ fields }) => Object.keys(fields).some(key => /time/i.test(key))).length,
      payloadKeys: [...new Set(captures.flatMap(({ fields }) => Object.keys(fields)))].sort().concat('data'),
    };
    const records = Object.fromEntries(['RenderingFrame', 'Composite'].map(type => {
      const entries = timeline.filter(record => record.type === type);
      return [type, {
        count: entries.length,
        nondecreasingStartTimes: entries.length > 0 && entries.every(({ startTime }, i) => Number.isFinite(startTime) && (!i || startTime >= entries[i - 1].startTime)),
      }];
    }));
    console.log(JSON.stringify({
      playwright: playwrightVersion, webkit: browser.version(), revision, platform: process.platform,
      headless: true, viewport, protocolChecks, domain, records, captures, timeline,
    }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
