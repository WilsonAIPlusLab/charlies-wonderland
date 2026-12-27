# Recording the museum's voice

1. In a temporary folder: a Python environment with `kokoro-onnx` and `soundfile`; `onnxruntime-directml` in `dml/` and `onnx` in `tools/` (`pip install --target`); and in `model/` the files `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the releases of github.com/thewh1teagle/kokoro-onnx (about 350 MB).
2. `python -I patch.py tools model/kokoro-v1.0.onnx model2/kokoro-v1.0.onnx`, and copy `voices-v1.0.bin` to `model2/`. This lets the model run on the graphics chip; the sound stays the same.
3. `node extra.mjs heard.json` writes the sentences that games build from word lists (**add new ones there**), then `node lines.mjs ../../src/museum heard.json lines.json` lists everything to say.
4. `GPU=1 PYTHONUTF8=1 python -I record.py model2 lines.json <project>/public/voice 0 1`: records only what is missing. GPU 1 is the NVIDIA chip of this laptop. Names it would say wrongly are corrected in `SAY`.
5. `node finish.mjs`: writes `src/museum/recorded.json` and reports missing and unused recordings.
