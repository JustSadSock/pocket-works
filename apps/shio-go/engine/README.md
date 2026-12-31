# Shio Go neural engine

The bundled model is KataGo g170-b6c96-s175395328-d26788732, model 8, input format 7, by David J. Wu and contributors. The g170 weights are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) under the [KataGo network licensing statement](https://katagotraining.org/network_license/). The source archive is mirrored as kata1-b6c96.txt.gz, despite being a g170 network.

- [Pinned original weights](https://huggingface.co/salty-flower/weiqi-models/resolve/4e432c4280c6a447c264084f825ee512e91a21e3/payload/kata1-b6c96.txt.gz)
- Original SHA-256 48d6754de3c4754f95bf6a5ca40957a49e5e915aaaeede133a17b9ccf8fa5fcb
- Packed SHA-256 517938bba59062e05e297db96bfe72ec465a777377ce7a35c7362b96b90c8dfe

Shio Go uses its own implementation of the inference graph and board search. The input encoding follows [KataGo V7](https://github.com/lightvector/KataGo/blob/master/cpp/neuralnet/nninputs.cpp), with simplified territory and ladder estimates. The engine reads planar features and emits one logit per intersection, one for passing and three outcome logits. During review, the normalized value planes feed the original g170 vownership/w convolution followed by tanh. Returned estimates are signed in Black’s perspective. No ownership is inferred for terminal positions. The policy is conditioned on legal moves. Search applies tactical priors and backs up value estimates in alternating player perspective.

## Rebuild

From apps/shio-go use Python with NumPy 2.5.3 and Zig 0.13.0. Save the pinned archive outside the app and adjust its path below. The packer converts the convolution layout to blocks of four output channels, merges batch normalization parameters and extracts the 32 ownership weights into ownership.h and discards the unused score head.

```sh
python engine/pack.py /path/to/kata1-b6c96.txt.gz assets/kata/g170.bin
zig cc -target wasm32-freestanding -O3 -msimd128 -ffreestanding -fno-builtin -nostdlib -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all -o assets/kata/eval.wasm engine/kata.c
zig cc -target wasm32-freestanding -O3 -mno-simd128 -ffreestanding -fno-builtin -nostdlib -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all -o assets/kata/scalar.wasm engine/kata.c
node --test rules.test.mjs
```

The binary layout is fixed to this network. Changing it requires updating the graph, the size checks and the cache version together. No dynamic allocation, external numerical library, threads, external API or generated code service is required at runtime.
