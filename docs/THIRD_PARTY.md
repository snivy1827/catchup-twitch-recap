# Third-party components for optional local inference

CatchUp source remains MIT licensed. No model weights or third-party executables are included in the source ZIP. `scripts/local-models.json` pins downloaded files with SHA256; the setup script retrieves corresponding license text into local-runtime/.

| Component | Source | License |
| --- | --- | --- |
| llama.cpp (Windows Vulkan b12810) | https://github.com/ggml-org/llama.cpp | MIT |
| whisper.cpp (Windows CPU b5907) | https://github.com/ggml-org/whisper.cpp | MIT |
| Whisper small weights | https://huggingface.co/ggerganov/whisper.cpp and https://github.com/openai/whisper | MIT |
| Qwen3-VL-4B-Instruct GGUF and vision encoder | https://huggingface.co/Qwen/Qwen3-VL-4B-Instruct-GGUF | Apache-2.0 |
| FFmpeg, installed separately | https://ffmpeg.org/legal.html | Depends on the selected build; not redistributed here |

Model authors retain their rights. Preserve their licenses/notices when redistributing downloaded assets. MIT permits charging for derivative software; the project intent to offer a free installation does not prohibit others from charging under that license. Tests do not establish model suitability for every game or device. This project is not affiliated with CatchUp.help, Twitch, OBS, Qwen or the model/tool publishers.

## Local HUD OCR

RapidOCR code and its bundled PaddleOCR models use Apache-2.0. Preserve the separate model notices described in the [RapidOCR model-license document](https://github.com/RapidAI/RapidOCR/blob/main/python/MODEL_LICENSES.md). The optional installer retrieves the Python distributions and their metadata/licenses into local-runtime/ocr-packages; weights and binaries are not included in this repository's source ZIP.

OCR runtime dependencies include ONNX Runtime (MIT), OpenCV (Apache-2.0), NumPy (BSD), Pillow (HPND), Shapely (BSD, with separately licensed bundled GEOS), PyYAML (MIT), pyclipper (MIT), protobuf (BSD), flatbuffers (Apache-2.0) and supporting Python packages. Consult the installed distributions' license files for complete notices before redistributing runtime binaries. Sources: [RapidOCR](https://github.com/RapidAI/RapidOCR), [ONNX Runtime](https://github.com/microsoft/onnxruntime), [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR).
