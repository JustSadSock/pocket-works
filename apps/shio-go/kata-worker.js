import { createNetwork, search, evaluateMove } from './katago.js';

const repair = new URL(self.location.href).searchParams.has('repair');
let network, backend;
async function asset(file) {
  const url = new URL('./assets/kata/' + file, import.meta.url);
  if (repair) url.searchParams.set('repair', '1');
  const response = await fetch(url, repair ? { cache: 'no-store' } : {});
  if (!response.ok) throw Error('download');
  return response.arrayBuffer();
}
async function load() {
  const [code, weights] = await Promise.all([asset('eval.wasm'), asset('g170.bin')]);
  backend = WebAssembly.validate(code) ? 'simd' : 'scalar';
  return createNetwork(backend === 'simd' ? code : await asset('scalar.wasm'), weights);
}
self.onmessage = async ({ data: { id, payload } }) => {
  try {
    if (!network) {
      try {
        network = await load();
      } catch (error) {
        self.postMessage({
          id,
          ok: false,
          error: {
            stage:
              error.message === 'binary'
                ? 'binary'
                : error instanceof WebAssembly.CompileError
                  ? 'model'
                  : 'download',
          },
        });
        return;
      }
    }
    self.postMessage({ id, stage: 'search' });
    const result = payload.actual
      ? evaluateMove(payload.game, payload.actual, network)
      : search(payload.game, payload.level, network);
    self.postMessage({ id, ok: true, result: { ...result, backend } });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: { stage: error.message === 'illegal replay' ? 'illegal' : 'search' },
    });
  }
};
