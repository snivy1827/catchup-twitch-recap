# DRAFT — CatchUp Local: your stream catch-up, on your computer

Owner review pending. Working name; not affiliated with CatchUp.help. v0.4 source is maintained in the existing CatchUp repository; it has not been submitted to this event. Exact source version, final video and verified results must be attached before submission.

## Problem and users

A viewer who returns after a break needs the current game context. Requiring the broadcaster to install and operate a paid AI service limits who can use a recap. Our revised hypothesis is an open-source local companion: viewers activate it themselves; broadcasters can optionally use it through OBS. The owner is not a streamer. We do not claim interviews, willingness to pay, audience retention improvements or broad adoption.

Generic livestream AI recaps are established. CatchUp.help publicly describes audio recaps, !recap commands and chapters; its archived May 2026 homepage predates our November prototype. We have not benchmarked that service and do not claim its features are absent. Our demonstrated contributions should be assessed as a concrete local implementation and reviewable evidence workflow, not invention of livestream summarization or the CatchUp name.

## What changed during this event

The prior prototype already had OBS screenshots, a cloud vision connection, Twitch command replies, evidence cards, a budget guard, static export and MIT licensing.

During this event we added correction/hide/restore propagated through subsequent outputs, 5/10/20-minute windows, completed recording analysis with manual game regions/masks and optional speech, then a local-model transport and a viewer-installed Chromium MV3 extension. A broadcaster can use the local helper through an OBS custom browser dock. This is not a released native OBS DLL plugin. MIT licensing itself is not a new technical contribution.

The owner challenged the broadcaster dependency, running costs and insufficient competitive differentiation, then explicitly approved local open-source models and viewer installation. Codex changed the access architecture in response. The owner has not yet accepted specific model outputs or the final build; this design feedback must not be presented as completed functional acceptance.

## AI and implementation

Qwen3-VL-4B-Instruct Q4_K_M and a Q8 vision encoder run in llama.cpp. Whisper small runs locally through whisper.cpp. The browser extension explicitly captures its current Twitch tab and sends bounded image/audio batches only to a paired loopback helper. It does not need the broadcaster to install anything, post to chat or give the viewer an AI API key. A local helper/model download and adequate hardware are still required.

Visual inference receives images and reviewed visual context, never speech transcripts. A separate text pass summarizes unverified speech, so ASR errors cannot overwrite visual state through shared model input. Short constrained evidence aliases map back to stored frame/audio IDs; raw responses and mappings remain in the private audit. This validates reference identity, not factual accuracy.

The broadcaster dock currently analyzes OBS images only. Viewer tab audio and completed recordings support local speech. Only content captured after activation is available; no historical replay or arbitrary stream downloader is provided. All viewers do not automatically share a hosted recap. Existing Twitch integration and manual static export remain optional broadcaster features.

The free launcher forces local inference and has no paid fallback. AI processing has no API charge, but consumes user hardware, electricity and model-download bandwidth. It may affect gameplay or streaming performance. The legacy cloud adapter is available only by explicit configuration and is rejected by the spectator capture endpoint.

## Reliability and evidence

Automated tests cover paid-key exclusion, loopback-only inference, separate visual/speech inputs, paired extension access, malformed media, stale review edits, recording failures and existing recap behavior. Real browser tests load the unpacked extension and capture original synthetic test media in isolated Chromium; the test URL is intercepted and is not a public Twitch broadcast.

Real authorized game recordings are tested privately with original outputs retained. Do not substitute earlier cloud-model results for local-model quality. Local pilots exposed incorrect long evidence IDs, ASR proper-name errors, repeated transcripts, speech contamination of visual state and a Vulkan device-loss crash. We added constrained aliases, independent inference, repetition rejection, private model authentication and bounded restart handling, and completed three five-minute recording runs with the NVIDIA CUDA backend. Game-semantic quality still failed review, and the current OBS connection attempt failed. Describe only the completed checks in the final report; do not claim all game progress is accurate or two-hour on-air stability.

## Installation and limits

See [local installation](../LOCAL_OPEN_SOURCE.md), [licenses](../THIRD_PARTY.md) and [event contributions](CHANGES.md). The current setup script targets Windows x64; other platforms and consumer hardware remain unverified. Raw footage/transcripts, .env, local auth tokens, private review files and downloaded runtimes are excluded from source packaging.

## Before submission

Attach the final test summary and a 2–4-minute actual-operation film, obtain owner review of the behavior and public media scope, publish the exact source version and final film only after approval, and complete participant/roster requirements. Earlier v0.2/v0.3 films do not show the extension or local models. No new public submission has been made.
