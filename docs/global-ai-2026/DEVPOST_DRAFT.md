# DRAFT — CatchUp Local: your stream catch-up, on your computer

Owner review pending. Working name; not affiliated with CatchUp.help. v0.7 source is maintained in the existing CatchUp repository; it has not been submitted to this event. Exact source version, final video and verified results must be attached before submission.

## Problem and users

A viewer who returns after a break needs the current game context. Requiring the broadcaster to install and operate a paid AI service limits who can use a recap. Our revised hypothesis is an open-source local companion: viewers activate it themselves; broadcasters can optionally use it through OBS. The owner is not a streamer. We do not claim interviews, willingness to pay, audience retention improvements or broad adoption.

Generic livestream AI recaps are established. CatchUp.help publicly describes audio recaps, !recap commands and chapters; its archived May 2026 homepage predates our November prototype. We have not benchmarked that service and do not claim its features are absent. Our demonstrated contributions should be assessed as a concrete local implementation and reviewable evidence workflow, not invention of livestream summarization or the CatchUp name.

## What changed during this event

The prior prototype already had OBS screenshots, a cloud vision connection, Twitch command replies, evidence cards, a budget guard, static export and MIT licensing.

During this event we added correction/hide/restore propagated through subsequent outputs, 5/10/20-minute windows, completed recording analysis with manual game regions/masks and optional speech, then a local-model transport and a viewer-installed Chromium MV3 extension. A broadcaster can use the local helper through an OBS custom browser dock. The optional OBS 33 audio tap is a native GPL plugin; the dock is a local browser interface. Neither is a store release. MIT licensing itself is not a new technical contribution.

The owner challenged the broadcaster dependency, running costs and insufficient competitive differentiation, then explicitly approved local open-source models and viewer installation. Codex changed the access architecture in response. The owner has not yet accepted specific model outputs or the final build; this design feedback must not be presented as completed functional acceptance.

## AI and implementation

Qwen3-VL-4B-Instruct Q4_K_M and a Q8 vision encoder run in llama.cpp. Whisper Large-v3-Turbo Q5 runs locally through whisper.cpp on supported NVIDIA installations, with small CPU retained for other configurations. Whole-clip speech detection skips no-speech input without trimming short utterances. The browser extension explicitly captures its current Twitch tab and sends bounded image/audio batches only to a paired loopback helper. It does not need the broadcaster to install anything, post to chat or give the viewer an AI API key. A local helper/model download and adequate hardware are still required.

Visual inference receives images and reviewed visual context, never speech transcripts. A separate text pass selects exact unverified transcript excerpts, so ASR errors cannot overwrite visual state through shared model input. Short constrained evidence aliases map back to stored frame/audio IDs; raw responses and mappings remain in the private audit. This validates reference identity, not factual accuracy.

The broadcaster dock supports selected OBS images and opt-in selected-source audio through the native pre-mute filter. Viewer tab audio and completed recordings also support local speech. Only content captured after activation is available; no historical replay or arbitrary stream downloader is provided. All viewers do not automatically share a hosted recap. Existing Twitch integration and manual static export remain optional broadcaster features.

The free launcher forces local inference and has no paid fallback. AI processing has no API charge, but consumes user hardware, electricity and model-download bandwidth. It may affect gameplay or streaming performance. The legacy cloud adapter is available only by explicit configuration and is rejected by the spectator capture endpoint.

## Reliability and evidence

Automated tests cover paid-key exclusion, loopback-only inference, separate visual/speech inputs, paired extension access, malformed media, stale review edits, recording failures and existing recap behavior. Real browser tests load the unpacked extension and capture original synthetic test media in isolated Chromium; the test URL is intercepted and is not a public Twitch broadcast.

Real authorized game recordings are tested privately, including farming, two puzzle games, character creation, platforming and shooting, alongside existing Arceus/Monster Hunter HUD profiles. General mode estimates scenes and selects literal OCR text; it does not infer every game rule or numeric meaning. Generic digit strings and common key/button labels are excluded. Outputs that informed tuning are regression evidence, not held-out accuracy.

A six-recording Mandarin FLEURS sample with published human references (74.58 seconds, 224 normalized characters) measured character error rates of 14.3% for small CPU and 4.9% for deployed Turbo GPU plus whole-clip speech gating. SenseVoice Q8 was also tested (4.5% on this sample); it was not adopted because qualitative game-mix outputs did not establish a consistent advantage. These tiny read-speech results do not measure livestream accuracy. Natural mixed-game clips still contain misheard names and colloquialisms. Synthetic silence/tone/noise inputs return no transcript; this is not a music-robustness guarantee.

See ../LOCAL_VERIFICATION.json for the latest installed-OBS runs, exact bounded durations, test count and limits. Do not substitute earlier paid-model results for local-model quality or claim on-air/two-hour stability. Owner functional acceptance and public-media review remain pending.

## Installation and limits

See [local installation](../LOCAL_OPEN_SOURCE.md), [licenses](../THIRD_PARTY.md) and [event contributions](CHANGES.md). The current setup script targets Windows x64; other platforms and consumer hardware remain unverified. Raw footage/transcripts, .env, local auth tokens, private review files and downloaded runtimes are excluded from source packaging.

## Before submission

Attach the final test summary and a 2–4-minute actual-operation film, obtain owner review of the behavior and public media scope, publish the exact source version and final film only after approval, and complete participant/roster requirements. Earlier v0.2/v0.3 films do not show the extension or local models. No new public submission has been made.
