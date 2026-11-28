# Local evaluation

Run from the repository root with Node.js 24+. Use media you have permission to test. Downloaded recordings, screenshots, references and results belong in the ignored `review/` directory; they are not bundled with the source.

## Unit and HTTP tests

```sh
node --test tests/*.test.mjs
```

These tests use mock services and local HTTP endpoints. They establish software behavior, not game-recognition accuracy.

## Actual installed OBS

Start the free local helper (`npm start`) and enable authenticated OBS WebSocket on the same computer. Set its credentials in the private `.env`. Keep streaming and recording stopped and pause CatchUp before each run.

```sh
node evaluation/verify-local-obs.mjs VIDEO.mp4 LAYOUT.json review/obs-test arceus 40 review
```

Profiles: `general`, `tft`, `arceus`, `monster`. The minimum published evidence time is 1–300 seconds. Use a unique short tag for a separate scene/source. `general` may produce no visual events and fail this HUD-event acceptance criterion.

The script strips the audio track, mutes the dedicated OBS input, loops that private recording and runs the real capture/helper/model path. It checks published visual evidence, differing latest images for a moving test clip, advancing media cursor, pause and reconnect; it then restores the original program scene. An identical image can also be a legitimate still screen: this moving-input criterion is not a universal freeze detector. Replaying an excerpt is not a continuous full-recording test or an on-air Twitch test. Reports and original failure artifacts should be retained separately.

`capture-obs-checkpoints.mjs` seeks an existing test source, verifies the actual paused cursor and saves rendered frames without inference. Inspect those images and write `reference-before-analysis.json` **before** running:

```sh
node evaluation/check-hud-accuracy.mjs review/your-checkpoints
```

Reference format: `{ "author": "who annotated and when", "cases": [{ "profile": "arceus", "sec": 235, "actualMediaSec": 235.016, "scene": ["battle", "menu"], "facts": {"ownLevel": "18"} }] }`. Images are named `arceus-235.png`. References are scored after inference and never supplied to the model. Report missing, wrong and extra fields separately; distinguish raw model scene labels from the final HUD-grounded display. If rules are changed using these cases, subsequent results are same-set regression, not held-out accuracy.

`record-obs-recap.mjs` optionally records a silent browser tour of the real current recap, including event evidence. It needs an external Playwright installation (`CATCHUP_PLAYWRIGHT_PATH`) and installed Chromium (`PLAYWRIGHT_BROWSERS_PATH`). It does not record native OBS desktop controls or start broadcasting. Keep all resulting footage private until its publication scope has been reviewed.

## Real-time selected OBS audio

Build/install the optional native OBS 33 filter as described in native/obs-audio/README.md and restart OBS. With the free helper paused:

```sh
node evaluation/verify-obs-audio.mjs VIDEO.mp4 LAYOUT.json review/obs-speech arceus 150 final
```

Arguments end with profile (`arceus`, `monster` or `general`), original video start time, and a unique short scene/source tag. An optional final argument sets excerpt length to 90–150 seconds (default 150). This test retains the audio, sets the dedicated OBS source to mute and monitoring off, then uses the production native-filter/helper/Whisper/vision path. At 140–150 seconds it requires two batches through at least 100 seconds; shorter inputs require one batch through at least 40 seconds. Both require a published speech excerpt; general mode permits visual state without an OCR event. It checks packet statistics, zero API cost, pause, filter removal and scene restoration. Read `analyzedUntil`: completing this bounded test does not imply the entire excerpt was analyzed. Speech is mixed recording audio, not speaker-isolated microphone validation. The test never starts OBS recording or broadcasting. Run inference benchmarks sequentially to avoid contaminating latency measurements.

`test-obs-audio-ui.mjs INPUT_NAME SCENE_NAME OUTPUT` uses a pre-existing muted, monitoring-off test source to validate the actual dock page's opt-in/source/start/pause controls in muted Chromium. It checks service-side packet counts and waits for the async button handler to finish. Browser page operation is not native CEF mouse-operation evidence. Preserve initial failures separately when correcting the test harness.

## Genuine public Twitch workflow (v0.8)

With the free local helper ready and paused, an external Playwright installation (`CATCHUP_PLAYWRIGHT_PATH`) and its installed Chromium (`PLAYWRIGHT_BROWSERS_PATH`):

```sh
node evaluation/test-real-twitch.mjs CHANNEL_NAME review/unique-private-live-test
```

This uses real public Twitch playback, with no media interception or substituted test video. It pairs a disposable unpacked extension, operates its native popup, draws and saves game regions/masks through the actual UI, starts picture/optional audio capture, checks two completed analysis intervals and separate speech evidence, then stops and preserves the recap. It sends no chat messages and uses no Twitch account. The currently included overlay layouts are manually inspected layouts for `greentea` and `zrush`; other channels require an appropriate layout before their output can be meaningfully assessed. A live channel may be offline or have a changed layout.

The browser uses `--disable-audio-output` (Chromium fake audio output) to avoid physical playback while retaining non-silent tab capture; `--mute-audio` is deliberately removed. `chromium-action-popup.mjs` operates the genuine popup through a disposable browser's CDP extension-debugging interface. Do not enable this debugging flag in a personal browser. The generated profile, raw footage, transcripts, screenshots and reports belong in an ignored private directory. Public availability of a stream does not supply permission to publish those artifacts.

The report distinguishes accepted packets, ASR attempts, completed visual analyses, published interval, bounded-buffer replacement/skips and stop state. Stop discards in-flight work. A passing short workflow is not a general recognition-accuracy, two-hour stability or sustained gaming-load result.

## Actual OBS UI recording (v0.8)

```sh
node evaluation/record-obs-flow.mjs AUTHORIZED_VIDEO.mp4 LAYOUT.json review/unique-obs-ui-test
```

Use an authorized 150-second replay and a matching crop/mask layout. This creates the dedicated `CatchUp Local demo` scene and `CatchUp authorized replay` source in installed OBS, keeps the source muted with monitoring off, operates the real dock/region/start/pause/review pages in Chromium, and records silent browser video. It checks actual native-filter speech and vision processing through 100 seconds, then removes the owned filter and restores the original program scene. It does not start broadcasting or OBS recording. The dedicated source/scene remain available for review. This recording is not native CEF mouse-operation evidence or independent owner acceptance. Preserve failed reports before continuing or rerunning; never rewrite a model result to make a demonstration pass.
