# CatchUp Local

Private, on-device catch-up notes for Twitch game streams, with sampled screenshots and optional speech summaries. Viewers can install a browser extension; broadcasters can use an OBS dock.

**Free and open source. No AI subscription or API key required.** Qwen, Whisper and RapidOCR run on your computer. This Windows prototype can misread content.

[繁體中文](README.zh-TW.md) · [Advanced configuration and limits](docs/LOCAL_OPEN_SOURCE.md) · [Third-party licenses](docs/THIRD_PARTY.md)

## Install and start

Install **Windows x64, Node.js 24+ and FFmpeg/ffprobe on PATH**. A dedicated GPU is recommended for trying the prototype. The tested machine has an RTX 4050 Laptop GPU (6 GB) and 32 GB RAM; minimum hardware requirements have not been established.

Download and extract this repository, then run from its directory:

```sh
npm run setup-local
npm start
```

The Chinese Windows launchers provide the same steps. Initial model downloads are approximately 3.5 GB; NVIDIA tools add approximately 0.8 GB. No application npm install is needed.

Keep the launcher open and visit **http://localhost:3030/local**. Wait for the model to become ready. Close the launcher to stop the service.

For small HUD text such as levels, health and rounds, install **Python 3.12 x64 with pip**, then run:

```sh
npm run setup-ocr
```

OCR packages stay in this project's local-runtime/ directory. Without OCR, scene classification and speech summaries remain available, but HUD readings do not.

## Viewers: browser extension

1. Open chrome://extensions in Chrome, or edge://extensions in Edge.
2. Enable Developer mode, choose **Load unpacked**, and select the repository's extension directory.
3. On the local control page, copy the connection code and pair the extension. Pair again after restarting the helper.
4. Open a Twitch channel and choose **Start recording this channel** in the extension. Enable tab-audio analysis if you want speech notes.
5. Open **My recap** to read results; choose **Stop** when finished.

Broadcaster installation is unnecessary. The extension captures the selected tab, does not use the microphone, and does not post to chat. It only summarizes content captured after activation; it cannot recover earlier stream content.

## Broadcasters: OBS dock

1. Enable OBS WebSocket Server under **Tools → WebSocket Server Settings**, keeping authentication enabled.
2. Put `OBS_PASSWORD=yourOBSpassword` in the project's private .env. The default address is ws://127.0.0.1:4455. Restart CatchUp after changes.
3. Under **Docks → Custom Browser Docks**, add **CatchUp Local** with URL **http://localhost:3030/obs-dock**.
4. In the dock, list OBS sources, select your game source, and start image analysis. Pause when finished. Completed observations appear after their remaining publication delay.

This is a browser dock, not a native DLL plugin. Live OBS audio is not connected yet. For image-and-speech analysis, use the viewer extension or import a recording with an audio track. You do not need to start broadcasting.

## Improve your results

- On **Recording / game region**, select the complete game picture and mask overlapping facecam, chat and alerts. Region selection is manual.
- Select a matching HUD profile on the control page and apply it. Profiles cover TFT, Pokémon Legends: Arceus and Monster Hunter. Use **General** when your layout does not match.
- Only supported, readable fields are reported. General mode classifies scenes without numeric HUD readings.
- Inspect referenced screenshots. Separate speech notes may mix game dialogue, teammates and broadcaster audio; they do not establish completed game events.
- Use the review section on the full control page to correct or hide observations.

You can also upload a recording, select its time interval and audio track, and analyze it from the recording page.

## Troubleshooting

| Problem | Try |
|---|---|
| Model not ready | Wait for loading; inspect local-runtime/inference.log and available RAM/GPU resources. |
| OBS disconnected | Check OBS is running, WebSocket is enabled, and the port/password match .env; restart CatchUp after changes. |
| Extension pairing fails | Keep the helper running and copy its current connection code again. |
| No HUD readings | Install OCR, select a matching profile, and check the game crop and HUD positions. Unsupported or unreadable fields are omitted. |
| Gaps or delayed results | Reduce GPU load; keep the helper and source tab open. Busy intervals may be skipped. |

## Data and licensing

Captures, transcripts and summaries stay in data/local/. They are not automatically published or uploaded to our servers. Keep .env, connection codes and session data private. Stop the helper before deleting data/local/ to clear records.

npm start uses free local models with no paid API fallback. Downloads and Twitch playback need internet; inference does not require a cloud AI service.

Source code is [MIT](LICENSE); models and tools retain their own licenses. Obtain appropriate permission before using or sharing third-party streams, games or music.
