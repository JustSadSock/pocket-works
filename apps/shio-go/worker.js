'use strict';

const BUILD = '1.4.2';
let compiled, memory;
// Pinned binary size must match the precache check in sw.js.
const BINARY_BYTES = 6230776;
const repair = new URL(self.location.href).searchParams.has('repair') ? '&repair=1' : '';
const LOADER_URL = new URL(`./assets/gnugo/gnugo.js?v=${BUILD}${repair}`, self.location.href).href;
const WASM_URL = new URL(`./assets/gnugo/gnugo.wasm?v=${BUILD}${repair}`, self.location.href).href;
let loader = null;

function errorPayload(stage, error) {
  const value = error instanceof Error ? error : new Error(String(error));
  return {
    stage,
    name: value.name || 'Error',
    message: value.message || String(error),
  };
}

function loadClassicLoader() {
  if (loader) return loader;

  self.exports = {};
  self.module = { exports: self.exports };
  self.exit = (status) => {
    throw new Error(`GNU Go requested exit(${status})`);
  };

  try {
    importScripts(LOADER_URL);
  } catch (error) {
    throw Object.assign(new Error(errorPayload('loader', error).message), { stage: 'loader' });
  }

  loader = self.module?.exports?.get ? self.module.exports : self.exports;
  if (typeof loader?.get !== 'function') {
    throw Object.assign(new Error('GNU Go loader has no get() function'), { stage: 'loader' });
  }
  return loader;
}

async function download() {
  let bytes;
  try {
    const response = await fetch(WASM_URL, repair ? { cache: 'no-store' } : {});
    if (!response.ok) throw Error('HTTP ' + response.status);
    bytes = await response.arrayBuffer();
  } catch (error) {
    throw Object.assign(Error(String(error)), { stage: 'download' });
  }
  if (bytes.byteLength !== BINARY_BYTES || new DataView(bytes).getUint32(0) !== 0x0061736d)
    throw Object.assign(Error('Incomplete GNU Go binary'), { stage: 'binary' });
  return bytes;
}
async function executeRead(payload) {
  let runtime;
  try {
    const engine = loadClassicLoader();
    if (!compiled) {
      const bytes = await download();
      compiled = await WebAssembly.compile(bytes);
    }
    // The pinned build needs > 21 MiB even for a one-stone opening. Allocate
    // its usual post-growth heap up front. Never reuse native globals or data.
    if (!memory) {
      try {
        memory = new WebAssembly.Memory({ initial: 512 });
      } catch {
        memory = new WebAssembly.Memory({ initial: 384 });
      }
    } else {
      new Uint8Array(memory.buffer).fill(0);
    }
    runtime = await engine.get(compiled, memory);
  } catch (error) {
    throw Object.assign(error instanceof Error ? error : new Error(String(error)), {
      stage: error?.stage || (error instanceof RangeError ? 'memory' : 'wasm'),
    });
  }
  if (!runtime?.ccall) {
    throw Object.assign(new Error('GNU Go runtime did not expose ccall()'), { stage: 'wasm' });
  }

  try {
    const version = runtime.ccall('get_version', 'string', [], []);
    const output = runtime.ccall(
      'play',
      'string',
      ['number', 'string'],
      [payload.seed >>> 0, String(payload.input || '')],
    );
    return { version, output };
  } catch (error) {
    const text = String(error);
    const stage = /stack (?:size exceeded|overflow|exhausted)|too much recursion|recursion limit/i.test(text)
      ? 'stack'
      : /out of memory|cannot enlarge|allocation failed/i.test(text)
        ? 'memory'
        : /requested exit/.test(text)
          ? 'exit'
          : error instanceof WebAssembly.RuntimeError
            ? 'trap'
            : 'play';
    throw Object.assign(Error(text), { stage });
  }
}

// Only one native invocation may own the memory at a time.
let busy = false;
self.onmessage = async (event) => {
  const { id, type, payload } = event.data || {};
  if (busy) return self.postMessage({ id, ok: false, error: { stage: 'busy' } });
  busy = true;
  try {
    if (type !== 'read')
      throw Object.assign(new Error(`Unknown GNU Go request: ${type}`), { stage: 'protocol' });
    const result = await executeRead(payload || {});
    self.postMessage({ id, ok: true, result });
  } catch (error) {
    self.postMessage({ id, ok: false, error: errorPayload(error?.stage || 'worker', error) });
  } finally {
    busy = false;
  }
};
