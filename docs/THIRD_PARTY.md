# Third-party components for optional local inference

CatchUp's Node helper and browser extension remain MIT licensed. The optional native OBS audio filter in native/obs-audio/ is GPL-2.0-or-later, with its full source and LICENSE. No model weights or executables are included in the source ZIP. `scripts/local-models.json` pins downloaded model files with SHA256; the setup script retrieves corresponding license text into local-runtime/.

| Component | Source | License |
| --- | --- | --- |
| llama.cpp (Windows Vulkan b12810) | https://github.com/ggml-org/llama.cpp | MIT |
| whisper.cpp (Windows CPU/CUDA b5907) | https://github.com/ggml-org/whisper.cpp | MIT |
| Whisper small / Large-v3-Turbo Q5 weights | https://huggingface.co/ggerganov/whisper.cpp and https://github.com/openai/whisper | MIT |
| Silero VAD v5.1.2 GGML weights | https://huggingface.co/ggml-org/whisper-vad and https://github.com/snakers4/silero-vad | MIT |
| Qwen3-VL-4B-Instruct GGUF and vision encoder | https://huggingface.co/Qwen/Qwen3-VL-4B-Instruct-GGUF | Apache-2.0 |
| FFmpeg, installed separately | https://ffmpeg.org/legal.html | Depends on the selected build; not redistributed here |
| OBS 33.0.0 headers, optional audio-filter build only | https://github.com/obsproject/obs-studio/tree/33.0.0 | GPL-2.0-or-later; retained in local-runtime, filter source/license included |
| Zig 0.13.0 portable compiler, optional build only | https://ziglang.org/download/0.13.0/ | MIT and bundled component notices; compiler not redistributed |

Model authors retain their rights. Preserve their licenses/notices when redistributing downloaded assets. MIT permits charging for derivative software; the project intent to offer a free installation does not prohibit others from charging under that license. Tests do not establish model suitability for every game or device. This project is not affiliated with CatchUp.help, Twitch, OBS, Qwen or the model/tool publishers.

## Local HUD OCR

RapidOCR code and its bundled PaddleOCR models use Apache-2.0. Preserve the separate model notices described in the [RapidOCR model-license document](https://github.com/RapidAI/RapidOCR/blob/main/python/MODEL_LICENSES.md). The optional installer retrieves the Python distributions and their metadata/licenses into local-runtime/ocr-packages; weights and binaries are not included in this repository's source ZIP.

OCR runtime dependencies include ONNX Runtime (MIT), OpenCV (Apache-2.0), NumPy (BSD), Pillow (HPND), Shapely (BSD, with separately licensed bundled GEOS), PyYAML (MIT), pyclipper (MIT), protobuf (BSD), flatbuffers (Apache-2.0) and supporting Python packages. Consult the installed distributions' license files for complete notices before redistributing runtime binaries. Sources: [RapidOCR](https://github.com/RapidAI/RapidOCR), [ONNX Runtime](https://github.com/microsoft/onnxruntime), [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR).
