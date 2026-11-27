# Meaningful work during Global AI Builder’s Challenge

Work date: November 27, 2026, Asia/Taipei. Status: local v0.3 review build; not submitted.

## Before the event

v0.1 already sampled a selected OBS source, sent ordered images to a vision model, validated referenced frame IDs, stored event cards and ten-minute chapters, handled Twitch commands, limited budgets, applied a publication delay, and exported a manual static snapshot. It also included explicitly scripted offline fixtures. The earlier TwitchCon entry and its tests are historical work, not this event's contribution.

## Built during this event

1. **Reviewable observations:** correct, hide and restore actions, per-event revision checks, session checks, private original text and audit history, explicit public correction labels, persistence across restart.
2. **Consistent downstream results:** reviewed text drives current-state fallbacks, regenerated chapters, future reply text, exports and future model context. Hidden observations and unneeded evidence images are excluded. An in-flight response created before review is discarded when the review revision changes.
3. **Time-away recap:** 5/10/20-minute history windows in the viewer UI, JSON routes, local reply previews, Twitch command parsing and portable static snapshots. Queries reuse analyzed observations; they do not trigger a model request.
4. **Evidence and limitations:** all retained referenced frames are inspectable; expired evidence and observation gaps are explained; no-observation windows do not assert that nothing happened.
5. **Reproducible evaluation:** original controlled visual scenes with an independent expectation manifest, an opt-in local test input route through the production analysis pipeline, real model outputs saved before editing, new regression checks and a browser interaction recording.
6. **Normal stream-recording inputs:** local recording import, bounded sampling, manually selected game regions and overlapping overlay masks, processed-frame preview, optional selected-track transcription, separately attributed speech context, editable speech categories, private transcript audit, silence bypass and visual-only fallback. See STREAM_RECORDING.md. This is completed-recording analysis; live OBS audio is still outside the build.

A source-only starting snapshot with SHA-256 hashes was saved locally before edits. It contains no credentials or session data. New source changes can be compared with that snapshot. All AI-assisted implementation remains subject to owner review; do not describe the owner as the independent author of every line.

## Deliberately outside this version

Live OBS audio capture, automatic layout recognition, speaker separation/identification, multi-platform accounts, automated public hosting, bot-account identity redesign, on-air testing, public Twitch messages, a commercial-game accuracy benchmark, and measured audience outcomes. This is an extension of an existing prototype, not a claim to have invented AI stream summaries.

## v0.3.1 local patch

Real recording testing exposed ambiguous HUD counters and unclear spoken references. Added general constraints against confusing experience fractions with unit counts and against declaring conflicts about unidentified markers/tools. Same-segment repeats improved those cases; remaining phase and health-summary errors are documented in TEST_RESULTS.md. Viewer text formats known image UUIDs as readable timestamps without altering private model originals. The operator-authorized recording, transcript and detailed source-specific reports stay private and are not included in the source package.


## v0.4 local open-source direction — November 27, 2026

Owner approved spectator installation and local free models. Added a Chromium MV3 tab-capture extension, paired loopback transport, local Qwen3-VL/Whisper adapters, isolated visual/speech inference, OBS browser-dock controls, hash-pinned model setup and source-only packaging. MIT licensing existed already and is not claimed as a new technical contribution. No new public release/submission. Old v0.2/v0.3 films do not demonstrate these additions. See LOCAL_OPEN_SOURCE.md and the latest private review results; do not substitute the earlier paid-model results for local model accuracy.


## v0.4.1 — README and free-launch credential isolation

Replaced mixed-version English/Traditional Chinese READMEs with the current installation and honest validation status. The free launcher now imports only whitelisted integration settings from .env, strips inherited OPENAI_* variables from child processes, and remains forced to local. npm start now uses that launcher; npm run demo is the no-model fixture. Added a regression check for inherited/file cloud credentials and provider overrides. Source publication was authorized to the existing repository; no new repository, video upload or contest submission was authorized by that request.
