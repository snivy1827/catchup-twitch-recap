# Meaningful work during Global AI Builder’s Challenge

Work dates: November 27–28, 2026, Asia/Taipei. Current source: v0.9.0. Earlier version-specific entries below describe their historical scope. Current results: [LOCAL_VERIFICATION.json](../LOCAL_VERIFICATION.json).

## Before the event

v0.1 already sampled a selected OBS source, sent ordered images to a vision model, validated referenced frame IDs, stored event cards and ten-minute chapters, handled Twitch commands, limited budgets, applied a publication delay, and exported a manual static snapshot. It also included explicitly scripted offline fixtures. The earlier TwitchCon entry and its tests are historical work, not this event's contribution.

## Built during this event

1. **Reviewable observations:** correct, hide and restore actions, per-event revision checks, session checks, private original text and audit history, explicit public correction labels, persistence across restart.
2. **Consistent downstream results:** reviewed text drives current-state fallbacks, regenerated chapters, future reply text, exports and future model context. Hidden observations and unneeded evidence images are excluded. An in-flight response created before review is discarded when the review revision changes.
3. **Time-away recap:** 5/10/20-minute history windows in the viewer UI, JSON routes, local reply previews, Twitch command parsing and portable static snapshots. Queries reuse analyzed observations; they do not trigger a model request.
4. **Evidence and limitations:** all retained referenced frames are inspectable; expired evidence and observation gaps are explained; no-observation windows do not assert that nothing happened.
5. **Reproducible evaluation:** original controlled visual scenes with an independent expectation manifest, an opt-in local test input route through the production analysis pipeline, real model outputs saved before editing, new regression checks and a browser interaction recording.
6. **Normal stream inputs:** local recording import, bounded sampling, manual game regions/overlay masks, processed-frame preview, selected-track transcription, separately attributed speech context, editable categories and private transcript audit. The optional OBS 33 native filter now provides opt-in selected-source real-time audio; it does not open a microphone automatically.

A source-only starting snapshot with SHA-256 hashes was saved locally before edits. It contains no credentials or session data. New source changes can be compared with that snapshot. All AI-assisted implementation remains subject to owner review; do not describe the owner as the independent author of every line.

## Deliberately outside this version

Automatic layout recognition, speaker separation/identification, multi-platform accounts, automated public hosting, bot-account identity redesign, on-air testing, public Twitch messages, a representative commercial-game accuracy benchmark, and measured audience outcomes. This is an extension of an existing prototype, not a claim to have invented AI stream summaries.

## v0.3.1 local patch

Real recording testing exposed ambiguous HUD counters and unclear spoken references. Added general constraints against confusing experience fractions with unit counts and against declaring conflicts about unidentified markers/tools. Same-segment repeats improved those cases; remaining phase and health-summary errors are documented in TEST_RESULTS.md. Viewer text formats known image UUIDs as readable timestamps without altering private model originals. The operator-authorized recording, transcript and detailed source-specific reports stay private and are not included in the source package.


## v0.4 local open-source direction — November 27, 2026

Owner approved spectator installation and local free models. Added a Chromium MV3 tab-capture extension, paired loopback transport, local Qwen3-VL/Whisper adapters, isolated visual/speech inference, OBS browser-dock controls, hash-pinned model setup and source-only packaging. MIT licensing existed already and is not claimed as a new technical contribution. No new public release/submission. Old v0.2/v0.3 films do not demonstrate these additions. See LOCAL_OPEN_SOURCE.md and the latest private review results; do not substitute the earlier paid-model results for local model accuracy.


## v0.4.1 — README and free-launch credential isolation

Replaced mixed-version English/Traditional Chinese READMEs with the current installation and honest validation status. The free launcher now imports only whitelisted integration settings from .env, strips inherited OPENAI_* variables from child processes, and remains forced to local. npm start now uses that launcher; npm run demo is the no-model fixture. Added a regression check for inherited/file cloud credentials and provider overrides. Source publication was authorized to the existing repository; no new repository, video upload or contest submission was authorized by that request.

## v0.5–v0.7 — Local accuracy and actual OBS verification

- Added conservative local OCR profiles, per-frame citations, withdrawal of corrected readings and no stale HUD carry-over. General mode now handles scene estimates and literal text across games, with bounded OCR selection and exclusion of unlabelled numeric strings/control labels.
- Added an optional GPL native OBS pre-mute audio filter with explicit source selection, bounded authenticated loopback PCM, loss accounting, pause cleanup and preserved mute/monitoring settings. The helper/extension remain MIT.
- Speech highlights now select exact transcript spans. A referenced transcript can still be wrong; no free-form rewrite into game actions or causes is allowed.
- Compared small, SenseVoice and Large Turbo locally. Supported NVIDIA installs now choose Large-v3-Turbo Q5 GPU and reserve memory by partially offloading vision to CPU. Whole-clip speech detection skips speech-free input without trimming short utterances. CPU small remains available with different quality/performance.
- Expanded private authorized recording and installed-OBS tests. Published metadata in LOCAL_VERIFICATION.json distinguishes tiny read-speech CER, same-set visual regression, installed-OBS replay acceptance and unverified on-air/two-hour conditions. Media and raw transcripts remain outside the source package.

## v0.8 — Actual Twitch workflow and submission review

Actual anonymous Twitch tests use genuine public playback without substituted media, native extension preview/start/stop controls and the real crop/mask UI. Fixed busy-flush audio loss, source-navigation cleanup and source-tab focus. Added a one-still preview that does not create an analysis session. Preserved failed test artifacts, including popup timing/localhost test-harness issues, separately from final successful runs. Added current OBS dock/source/review UI recordings, a captioned 2–4 minute owner-review film and copy-ready submission/disclosure fields. No new public release, film upload or submission is implied.

## v0.8.1 — Product documentation and submission-format demonstration

Reorganized English and Traditional Chinese READMEs around viewer independence, optional OBS integration, local AI, evidence inspection and installation. Replaced internal acceptance/submission-status copy in the product page with product-facing text. Recorded a fresh successful installed-OBS/dock workflow and native OBS preview for a two-chapter demonstration with original replay audio. Existing v0.8.0 actual Twitch evidence remains version-labelled; no new recognition-accuracy or long-duration claim is added. See ../DEMO.md for media provenance.

## v0.9.0 — Recording clarity and local session management

Added visible extension start/recording/stop state, timer, explicit active controls and toolbar badge; replaced game-name dropdown examples with fixed-layout descriptions; added local session listing and confirmed per-session/history cleanup with authentication, paused-state and stale-session guards. Current recap clearing creates a blank session; uploaded videos, settings and separately exported artifacts remain. Verified actual popup controls and background/minimized capture with original controlled media in a disposable headed Chromium, plus real browser cleanup UI on isolated data. 67 behavioral tests pass, including in a fresh public-repository clone. Updated the demonstration to 3:35 with genuine v0.9.0 control/library recordings and development disclosure; prior inference footage remains version-labelled. No new model-accuracy claim is added.
