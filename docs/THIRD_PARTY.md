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
