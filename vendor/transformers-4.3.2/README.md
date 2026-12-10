# transformers.js 4.3.2 with onnxruntime-web 1.31.0-dev (vendored)

Hugging Face's transformers.js, which runs Whisper (speech to text) in the browser, and the ONNX Runtime files it runs
the model with. Copied unchanged from the npm packages; nothing here is edited.

| File | From | Bytes | sha256 |
|---|---|---|---|
| `transformers.min.js` | `@huggingface/transformers@4.3.2`, `dist/transformers.min.js` | 587917 | `8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb` |
| `ort-wasm-simd-threaded.asyncify.mjs` | `onnxruntime-web@1.31.0-dev.20260914-8d85527a0`, `dist/` | 53057 | `0966b6105cd936744498aa60df7a22cbd47af3374dbc64a9ab561c08a71e3611` |
| `ort-wasm-simd-threaded.asyncify.wasm` | the same package, `dist/` | 26861777 | `49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082` |
| `LICENSE` | `@huggingface/transformers@4.3.2` (Apache-2.0) | 11358 | `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30` |

The packages as fetched from the npm registry (2026-12-10):
- `@huggingface/transformers-4.3.2.tgz`: sha256 `5414fb47b11ae2a8c10a3aac68f833e6fb6e9bde03e9e612ad7da3ea9e9d2663`
  (npm integrity `sha512-V3+dqf3iWlRYJ9I9GreM3zGQd0lAXnnoPeddmkOQYWAEE4l/+Fi6p7tx/qVUJlKQgLXGim2W76rTOzz+eC0i7g==`).
- `onnxruntime-web-1.31.0-dev.20260914-8d85527a0.tgz`: sha256
  `0de27582f3e3189dec4a2082513a0af1ea79ae7fd3039bbfe634a526e173cbe0` (onnxruntime commit
  `8d85527a010e294a26b274749f74294b2a32cec5`; the exact version transformers.js 4.3.2 asks for). MIT licence (the
  package names it and ships no licence file; Copyright (c) Microsoft Corporation).

`tools/checks/lyrics.mjs` (checks.mjs 1gd) recomputes every hash in the table above and fails on a difference, and
fails if this folder grows past 40 MB.

Why it is here and not on a CDN: the console is signed in with write access to the class's data, so no third-party
script comes from a mutable URL; `lyrics.html`'s Content-Security-Policy runs scripts from its own origin only.
transformers.js would fetch the ONNX Runtime files from cdn.jsdelivr.net by itself: `lyrics/engine.js` points it here
(`env.backends.onnx.wasm.wasmPaths`) and turns off its blob copy of the `.mjs` (`env.useWasmCache = false`).

Who loads it: `lyrics/engine.js`, in a Worker of `lyrics.html` (the words by listening, a console-only page opened from
the console's Quick song page), and only when the teacher presses "Write the words" there. No other page loads it; it
is in no `sw.js` list. The model itself (onnx-community/whisper-large-v3-turbo) is NOT here: the browser downloads it
from huggingface.co on first use and keeps it in its own cache (`transformers-cache`).
