# CatchUp Local

**Open-source, on-device catch-up for Twitch viewers and broadcasters.**

A viewer can install the browser extension, explicitly capture the Twitch tab they are watching, and read a private recap generated on their own computer. Broadcasters can use the same local helper through an OBS custom browser dock.

[繁體中文](README.zh-TW.md) · [Installation and limits](docs/LOCAL_OPEN_SOURCE.md) · [Third-party licenses](docs/THIRD_PARTY.md)

> **v0.4 prototype — read the limitations.** The local extension workflow has been tested in isolated Chromium with original synthetic media. Three authorized game recordings were also processed locally, but game-semantic quality remains unreliable. The latest real OBS connection attempt failed. This is not a production service or a released native OBS plugin.

## Free local models

| Task | Local component |
|---|---|
| Sampled game-image understanding | Qwen3-VL-4B-Instruct, Q4_K_M weights + Q8 vision encoder |
| Speech transcription | Whisper small through whisper.cpp |
| Image/speech summaries | Qwen through llama.cpp; separate visual and speech requests |

**The free launcher does not use OpenAI or another paid inference provider.** It forces local mode, filters cloud keys out of child-process environments, and ignores cloud-provider selections in .env. There is no paid fallback if a local model fails. No AI subscription or provider API key is needed.

Software/model downloads are free; your computer supplies memory, CPU/GPU time, electricity and network bandwidth. First download is approximately 3.5 GB, plus about 0.8 GB of tools for NVIDIA CUDA. The initial downloads and Twitch playback need internet; model inference is local. Automatically generated loopback access tokens are local authentication, not purchased AI credentials.

A historical OpenAI adapter remains in the source for explicit legacy configuration. Manually selecting AI_PROVIDER=openai outside the free launcher can incur charges; it is not needed for these instructions, and the spectator endpoint rejects that mode.

## Quick start — Windows x64

Install **Node.js 24+** and **FFmpeg/ffprobe** (available on PATH). Extract or clone this repository, then run:

~~~sh
node scripts/setup-local.mjs
node scripts/start-local.mjs
~~~

Alternatively double-click **安裝免費模型.cmd**, then **啟動免費本機版.cmd**. Keep the launcher open and visit **http://localhost:3030/local**.

The setup script downloads SHA256-pinned official tool/model files into local-runtime/ and keeps their licenses. NVIDIA devices use the optional portable CUDA tools; no driver update is performed. Other devices can try the Vulkan backend, whose compatibility and performance are not guaranteed. See the detailed guide before changing backends.

The test machine had an RTX 4050 Laptop GPU (6 GB) and approximately 32 GB RAM. This is a tested configuration, not a minimum specification. Linux/macOS installation, low-memory devices and simultaneous gaming/streaming performance remain unverified. No npm install is needed for the application.

## Viewer: install the browser extension

1. Open chrome://extensions in Chrome, or edge://extensions in Edge. Enable Developer mode.
2. Choose **Load unpacked** and select this repository's **extension/** folder.
3. Open the local control page, copy its temporary connection code, and pair the extension. Restarting the helper invalidates the code.
4. Return to a Twitch channel, open the extension, optionally enable tab-audio analysis, and start recording.
5. Open **My recap** to read results; choose Stop to end capture. Closing the source tab also ends capture.

The viewer does not need broadcaster installation or Twitch chat authorization. The extension does not post to chat or access the microphone. It sends bounded tab images/audio to the paired local helper, not to our servers or a cloud AI provider. A running helper is required; this is not a browser-only model bundle or a store-published extension.

**Only content collected after activation is available.** It cannot reconstruct the half-hour before you joined, bypass access restrictions, or retrieve arbitrary historical streams. Browser suspension, sleep, unavailable media or slow inference can leave gaps.

## Broadcaster: OBS control dock

1. Start the local helper. Enable OBS WebSocket Server and put its password in your private .env as OBS_PASSWORD. Never share .env.
2. In OBS, add a **Custom Browser Dock** named CatchUp Local with URL **http://localhost:3030/obs-dock**.
3. In that dock, list sources, select the game source, and enable image analysis. Pause when finished.

This uses OBS's built-in browser-dock feature; it is not a native DLL plugin. **The dock currently analyzes pictures only, not live OBS audio.** Viewer tab audio and completed-recording imports support local speech. The latest real OBS connection attempt did not succeed, so this flow still needs real-device acceptance.

Localhost recaps are private to that computer. Optional legacy Twitch commands and manually exported snapshots are separate broadcaster features; shared online recaps are not automatically hosted.

## Reviewable observations

- Last 5/10/20-minute windows, with observation gaps explicitly shown.
- Referenced sampled frames, and separate speech notes with unverified speaker identity.
- Correct, hide or restore events; reviewed context propagates to later outputs.
- Manual game-region crop and exclusion masks; no automatic facecam/chat segmentation.
- Completed recording imports with an optional selected audio track.

Speech transcripts are excluded from local visual inference. Short constrained evidence aliases map back to actual stored IDs. These safeguards do not prove the claims are correct: sampling misses actions, small models can misread HUD values or roles, and speech can contain transcription/category errors.

## Verification and known failures

~~~sh
node --test tests/*.test.mjs
~~~

Tests cover offline flow, protocol mocks, local-only transport, key exclusion, paired capture authorization, malformed inputs, review revisions and recording errors. They require localhost socket permissions. Automated test success is not game-accuracy evidence.

Recorded checks on November 27, 2026:

| Check | Observed result |
|---|---|
| Isolated Chromium extension | Loaded, paired, captured original synthetic images and audible tab content, ran local transcription/inference, stopped and retained its recap |
| Three authorized five-minute game recordings | Completed locally in approximately 104 / 124 / 114 seconds on the test machine; no paid inference requests |
| Game-semantic review | **Not passed:** incorrect roles/timers, inferred unseen actions and missed important HUD changes |
| Local model interruption | Helper/recap remained available and local model reloaded |
| OBS / public Twitch / two-hour live use | Current OBS connection failed; no new public on-air or two-hour validation |

A Vulkan device-loss crash and other failed iterations were retained privately. CUDA completed the three recording runs; this does not establish long-term stability. The scripts currently supply Windows tools and a hardware-dependent prototype, not an accuracy guarantee. Earlier cloud-model reports in docs/global-ai-2026/ are historical and must not be treated as local-model scores.

See the [sanitized local-only verification receipt](docs/LOCAL_VERIFICATION.json): the checked request completed against 127.0.0.1, using the native Qwen model and no OpenAI credential.

## Privacy and local data

The helper binds to 127.0.0.1:3030; inference binds to 127.0.0.1:8090 with an automatically generated local credential. Keep both local. Do not tunnel or publish the management server.

Private captures, transcripts and raw model responses are retained on your computer for review. data/, review/, exports/, local-runtime/ and .env are excluded from Git/source packaging. Stop the helper before manually clearing session data. Review any exported snapshot before sharing it; exported images and summaries are public to recipients.

## Project history and attribution

This continues the same [CatchUp repository](https://github.com/snivy1827/catchup-twitch-recap); no separate repository is required. The prior v0.1 was submitted to [Codex x TwitchCon](https://devpost.com/software/catchup-visual-recaps-for-twitch). Its [historical README](https://github.com/snivy1827/catchup-twitch-recap/blob/a7db444/README.md) and demo do not demonstrate the new extension/local models. Publishing this source is not a new contest submission.

Owner: **Yu-Hsuan Chang (張育瑄)** — product scope, requirements, access/cost decisions and review direction. **Codex** assisted with implementation, tests, debugging and documentation. Owner functional acceptance, audience adoption and retention effects are not claimed.

Working name only; not affiliated with CatchUp.help, Twitch, OBS or the model publishers. **MIT** covers this project's code and original fixtures; Qwen is Apache-2.0 and the other components retain their own licenses. Third-party broadcasts, games and music require their own usage rights.
