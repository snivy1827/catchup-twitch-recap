# CatchUp OBS audio filter

Optional **Windows x64 / OBS 33** filter, licensed **GPL-2.0-or-later** (see LICENSE). The Node helper and browser extension retain their existing MIT license. This directory provides the complete filter source; binaries are built locally, not downloaded from an unknown plugin publisher.

The filter returns OBS audio unchanged. After an explicit selection in CatchUp, it sends mono float PCM to a random **127.0.0.1 UDP** port, authenticated with a fresh 256-bit token per start. No remote destination, audio playback, file recording or new microphone source is implemented in the filter. The helper resamples to 16 kHz, keeps at most 90 seconds / 24 MB, detects missing intervals, transcribes locally, and removes its filter when paused. Audio is tapped **before OBS mute/volume**: muting an OBS source does not stop analysis; pause CatchUp to stop it.

## Build and install

From the CatchUp repository root, with Node.js 24+ and Python available:

```sh
node scripts/build-obs-audio.mjs
node scripts/install-obs-audio.mjs
```

The build script downloads the pinned official Zig 0.13.0 compiler and OBS 33.0.0 headers, verifies their SHA256, and keeps them in local-runtime/. It does not install a global toolchain. The installer adds only `C:\ProgramData\obs-studio\plugins\catchup-audio\catchup-audio.dll`, its data directory and license. It may require permission to write that directory. Restart OBS after installation, when not streaming or recording.

In the CatchUp dock, list OBS sources, choose the game image source, enable **同時分析 OBS 語音**, and explicitly choose the audio source. A broadcaster can select an existing microphone source; to test a recording containing commentary, choose that media source. CatchUp does not automatically select or open the microphone. Only pressing Start attaches the filter. Pause stops receipt and removes the owned filter; an OBS disconnection can leave a stale filter that can be removed manually.

The receiver is bounded and local; UDP loss, a disconnected source, sleep or slow transcription may create gaps. Scene image capture and selected source audio are aligned by arrival time and OBS timestamps, not word-level forced alignment. Mixed audio can contain the game, teammates, music and broadcaster. Speech notes identify the speaker as unverified and cannot establish game actions or replace OCR facts.

To uninstall, pause CatchUp, close OBS, and remove only the `catchup-audio` plugin folder. Existing OBS audio device, mute, monitoring and output settings are preserved by the application.
