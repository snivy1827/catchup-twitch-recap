# CatchUp Local

**Step away from a game stream. Come back with context.**

CatchUp Local turns sampled game pictures and optional speech into a time-based recap on your own computer. **Viewers can activate it without waiting for the broadcaster to install anything.** Broadcasters can instead use its OBS dock with their own image and audio sources.

**Open source. Local AI. No AI subscription or API key required.** Local computing resources are required; inference is not a hosted free service.

[Watch the v0.9.0 demo](https://www.youtube.com/watch?v=m4gqB4mKZoM) · [繁體中文](README.zh-TW.md) · [Advanced configuration and limits](docs/LOCAL_OPEN_SOURCE.md) · [Third-party licenses](docs/THIRD_PARTY.md)

## Why CatchUp Local

| Feature | What you get |
|---|---|
| Viewer-controlled capture | Pair the Chromium extension, select a Twitch channel, preview the game region, and start your own recap. No broadcaster installation or Twitch chat authorization. |
| Optional OBS integration | Select an existing OBS picture source and opt into a specific audio source. Use the same recap core regardless of where you broadcast. |
| Local picture and speech models | Qwen3-VL, Whisper and RapidOCR run on your computer. The free launcher has no paid API fallback. |
| Inspectable observations | Open the screenshot behind a HUD reading or the interval behind a speech excerpt. Visual observations and recorded speech remain separate. |
| Return after a break | Choose the last 5, 10 or 20 minutes of collected observations without another model request. Earlier, uncaptured content cannot be recovered. |
| Review and control | Correct, hide or restore observations. Pause analysis explicitly; leaving the captured Twitch tab also stops capture. |

This is a **Windows prototype**, with manually selected game regions. It is useful for collecting context, not a guarantee that every game, spoken name, quest or result is understood correctly. The viewer extension currently supports Twitch channel pages; OBS and local-recording inputs do not depend on a streaming platform.

## Choose your route

| | Viewer extension | Broadcaster OBS dock | Local recording |
|---|---|---|---|
| Input | Selected Twitch browser tab | Explicit OBS image/audio sources | A video file and selected audio track |
| Who starts it | The viewer | The broadcaster | The person analyzing the file |
| Broadcaster installation needed | No | Yes, on the OBS computer | No |
| Audio | Optional tab audio, no microphone access | Optional native source filter | Optional selected track |

All routes need the local helper and models below. They produce a private local recap; the viewer extension does not automatically share it in Twitch chat.

## Install and start

Install **Windows x64, Node.js 24+ and FFmpeg/ffprobe on PATH**. A dedicated GPU is recommended for trying the prototype. The tested machine has an RTX 4050 Laptop GPU (6 GB) and 32 GB RAM; minimum hardware requirements have not been established.

Download and extract this repository, then run from its directory:

```sh
npm run setup-local
npm start
```

The Chinese Windows launchers provide the same steps. Initial downloads are approximately 3.5 GB, or 5.6 GB with NVIDIA tools and the more accurate Whisper Large-v3-Turbo speech model. No application npm install is needed. When updating, run setup again before starting.

Keep the launcher open and visit **http://localhost:3030/local**. Wait for the model to become ready. Close the launcher to stop the service.

The control page shows the active speech model, GPU/CPU and language. NVIDIA installations automatically use local Turbo; other configurations retain Whisper small on CPU. Chinese is the default. For other languages, set `LOCAL_SPEECH_LANGUAGE=auto` in .env and restart. See the advanced guide.

For small HUD text such as levels, health and rounds, install **Python 3.12 x64 with pip**, then run:

```sh
npm run setup-ocr
```

OCR packages stay in this project's local-runtime/ directory. Without OCR, scene classification and speech summaries remain available, but HUD readings do not.

## Viewers: browser extension

1. Open chrome://extensions in Chrome, or edge://extensions in Edge.
2. Enable Developer mode, choose **Load unpacked**, and select the repository's extension directory.
3. On the local control page, copy the connection code and pair the extension. Pair again after restarting the helper.
4. Open a Twitch channel and choose **Preview tab / select game region**. This captures one still without speech analysis or model requests.
5. In the settings page, select the game region, mask chat/facecam/alerts, save, and inspect the processed preview. Repeat when the window size or stream layout changes.
6. Return to the original Twitch tab and choose **Start recording this channel**. Enable tab-audio analysis if you want speech notes.
7. Open **My recap** to read results; choose **Stop** when finished. Reloading, leaving or closing the source tab also stops capture; start again after returning.

Broadcaster installation is unnecessary. The extension captures the selected tab, does not use the microphone, and does not post to chat. It only summarizes content captured after activation; it cannot recover earlier stream content.

## Broadcasters: OBS dock

1. Enable OBS WebSocket Server under **Tools → WebSocket Server Settings**, keeping authentication enabled.
2. Put `OBS_PASSWORD=yourOBSpassword` in the project's private .env. The default address is ws://127.0.0.1:4455. Restart CatchUp after changes.
3. Under **Docks → Custom Browser Docks**, add **CatchUp Local** with URL **http://localhost:3030/obs-dock**.
4. In the dock, list OBS sources and select your game image source. For speech, install the optional filter below, enable OBS speech and explicitly select its audio source.
5. Start analysis, then pause when finished. Completed observations appear after their remaining publication delay.

Live OBS speech needs the optional **Windows x64 / OBS 33 native audio filter**, with Python available:

```sh
npm run build-obs-audio
npm run install-obs-audio
```

The build downloads and verifies an approximately 80 MB official compiler and 19 MB OBS source/header archive into local-runtime/. Installation may require permission to write the plugin directory. Restart OBS while not streaming or recording, then list sources again. See the [audio filter guide](native/obs-audio/README.md).

Select an existing microphone source for broadcaster speech, or a media source containing commentary for a replay test. CatchUp does not automatically open a microphone. The filter taps **pre-mute audio**: an OBS-muted source may still be analyzed; pause CatchUp to stop receipt. The application preserves source volume and monitoring settings. Broadcasting and OBS recording are unnecessary.

## Recording state and local records

The extension shows recording state, channel, start time and elapsed time. While capturing, Start is disabled, Stop becomes prominent and the toolbar displays REC. Stopping restores the controls; starting again creates a new session.

Under **My local database** on the control page, select old sessions to delete, delete all old sessions, or clear the current recap to a blank state. A confirmation names the scope, and cleanup is blocked during capture or analysis. Selected screenshots, transcripts, summaries and corresponding log rows are removed; models, settings, imported videos and separately exported files/backups remain.

Tab capture can continue in the background or with the browser minimized, provided the source keeps playing, the browser/helper stay open and the computer remains awake. Reloading, closing or navigating the source stops capture. Resizing the window changes crop/mask positions: stop and preview again. Background/minimized capture was verified with a disposable Chromium and original controlled media, not every site or power-saving configuration.

## Improve your results

- On **Recording / game region**, select the complete game picture and mask overlapping facecam, chat and alerts. Region selection is manual.
- Use **General** when switching games; it needs no game-specific profile. Adjust the crop when the stream layout changes. For specific numeric fields, select layout A (round/resources), B (battle status) or C (objective/timers). These depend on fixed HUD positions and do not apply to every game in a genre.
- General mode estimates scenes such as menus, exploration, combat, puzzles and management, and selects literal OCR text with screenshot evidence. Unlabelled numbers and unclear text are omitted. It does not infer numeric meanings, quest progress or victories, or understand every game's rules.
- Inspect referenced screenshots. Speech highlights select exact transcript excerpts with interval references; they cannot freely invent actions or causes. Transcription can still be wrong. Mixed audio may contain game dialogue, teammates and the broadcaster; speaker identity is unverified and speech does not establish game events.
- Use the review section on the full control page to correct or hide observations.

You can also upload a recording, select its time interval and audio track, and analyze it from the recording page.

## Troubleshooting

| Problem | Try |
|---|---|
| Model not ready | Wait for loading; inspect local-runtime/inference.log and available RAM/GPU resources. |
| OBS disconnected | Check OBS is running, WebSocket is enabled, and the port/password match .env; restart CatchUp after changes. |
| No OBS speech notes | Install the audio filter, restart OBS, enable speech and select a source with actual audio. Unclear speech can be omitted. |
| Extension pairing fails | Keep the helper running and copy its current connection code again. |
| No HUD readings | Install OCR, select a matching profile, and check the game crop and HUD positions. Unsupported or unreadable fields are omitted. |
| Gaps or delayed results | Reduce GPU load; keep the helper and source tab open. Busy intervals may be skipped. |

## How it works

```mermaid
flowchart LR
    T[Twitch tab extension] --> H[Loopback helper]
    O[OBS selected sources] --> H
    F[Local recording] --> H
    H --> V[Crop and masks → Qwen3-VL + OCR]
    H --> A[Optional audio → Whisper → exact excerpt selection]
    V --> R[Timestamped recap and evidence]
    A --> R
    R --> U[Inspect, correct, hide or restore]
```

Vision receives images and visual context, while a separate speech pass selects existing transcript excerpts. Speech cannot overwrite HUD facts. The selected source may contain several speakers; CatchUp does not identify who spoke. Bounded buffers retain recent input while inference is busy, and the recap reports detected gaps rather than claiming uninterrupted coverage.

For verification scope and model versions, see [LOCAL_VERIFICATION.json](docs/LOCAL_VERIFICATION.json). Short actual-Twitch and installed-OBS tests are available; two-hour on-air stability, minimum hardware and independent live-game transcription accuracy have not been established. Run the behavioral tests with `npm test`; [evaluation/README.md](evaluation/README.md) covers optional private integration checks.

## Data and licensing

Captures, transcripts and summaries stay in data/local/. They are not automatically published or uploaded to our servers. Keep .env, connection codes and session data private. Use the local database controls to manage records; stop capture and wait for analysis before clearing.

npm start uses free local models with no paid API fallback. Downloads and Twitch playback need internet; inference does not require a cloud AI service.

The helper and extension use [MIT](LICENSE); the optional OBS native audio filter uses [GPL-2.0-or-later](native/obs-audio/LICENSE). Models and tools retain their own licenses. Obtain appropriate permission before using or sharing third-party streams, games or music.
