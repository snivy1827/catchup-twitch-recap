# Devpost fields — prepared draft, not submitted

## Project name

CatchUp Local

## Elevator pitch

Private game-stream catch-up notes on your computer: a viewer-installed Twitch extension and optional OBS dock, with local AI and inspectable picture and speech evidence.

## Inspiration

A viewer returning after a break needs context without searching through chat or replaying the entire interval. Requiring the broadcaster to operate a paid AI service also limits access. We explored a local, open-source companion that viewers can activate themselves and broadcasters can optionally use through OBS. This is a concrete use hypothesis; we have not measured audience retention or claimed interviews we did not conduct.

## What it does

The viewer pairs an unpacked Chromium extension with a loopback helper, previews a selected Twitch tab, manually selects the game region and masks overlays, then starts sampled picture and optional tab-audio analysis. The recap presents current scene estimates, supported HUD/text readings, separately attributed recorded-speech excerpts, reference images and collection gaps. Only content collected after activation is available. Existing observations can be filtered into 5/10/20-minute windows and reviewed, corrected or hidden.

Broadcasters can use a local OBS dock with explicitly selected image/audio sources. An optional native OBS filter taps pre-mute audio; muting OBS is not the stop control. Completed local recordings are another input. The extension currently accepts Twitch channel pages only; OBS-source analysis is independent of the destination platform, but cross-platform viewer capture is not implemented.

## How we built it

Node.js provides the loopback helper, bounded media processing, session state and evidence validation. A Chromium MV3 extension uses tabCapture and an offscreen document. Qwen3-VL 4B runs through llama.cpp; Whisper Large-v3-Turbo Q5 and Silero speech detection run through whisper.cpp on the tested NVIDIA configuration; RapidOCR reads candidate text. Models run locally with no paid API fallback.

The vision request receives cropped/masked images and reviewed visual context, not speech transcripts. A separate pass selects an exact existing transcript excerpt. Recorded speech therefore remains an attributed claim and cannot overwrite visual HUD facts. This does not make ASR or OCR correct; users can inspect and review the evidence.

The helper/extension use MIT. The optional native OBS audio filter uses GPL-2.0-or-later. Model/runtime licenses are documented separately. Windows, Node.js, FFmpeg and adequate local hardware are required; OCR also requires Python. This is not a zero-install hosted service or a store release.

## Supported comparison and tradeoff

Our concrete baseline is the earlier broadcaster-operated version of this same project, documented in the prior source and CHANGES.md. We have not performed a head-to-head competitor benchmark or claimed to invent stream summarization.

| Same viewer goal | Earlier prototype | Current viewer route |
|---|---|---|
| Access a recap for a channel | Broadcaster must run the OBS/cloud-model service and configure the optional Twitch command integration | Viewer runs their own local helper and extension; actual public-channel tests require no broadcaster participation or Twitch account login |
| Pay for new model analysis | Explicitly configured paid cloud adapter | Local models with US$0 paid AI API spend in these tests |
| Meet operating requirements | Broadcaster's integration and source access | Viewer's model downloads, suitable hardware and manual region setup; local compute is a real cost/tradeoff |

The supported benefit is removal of broadcaster participation and paid AI API dependency for this tested viewer workflow. It is not a measured audience-retention or time-saved claim. Returning to an inspectable list of collected observations is an alternative to manually locating moments in an available replay; we have not timed that comparison.

## Challenges and decisions

Real Twitch testing exposed a busy-flush path that discarded queued input and a source-navigation path that kept capture active. We introduced a single in-flight request with bounded recent frames/PCM, explicit navigation cleanup, and source-tab selection tied to the actual popup. The new still-preview workflow makes manual game cropping available without starting model analysis.

We compared free speech candidates and selected Turbo for this tested installation. On six Mandarin FLEURS read-speech samples (74.58 seconds, 224 normalized reference characters), CER was 14.3% for small CPU and 4.9% for deployed Turbo GPU plus whole-clip speech gating. SenseVoice Q8 scored 4.5% on that tiny read-speech sample but did not establish a consistent advantage in qualitative game-mix checks. These are not livestream accuracy rates or a controlled speed ranking.

Direct speech-segment trimming omitted short game utterances, so the submitted gate only skips wholly speech-free clips. General visual mode restricts output to scene estimates and selected OCR text instead of inventing actions, quest completion or numeric meanings. Tests still show misheard colloquialisms, small-text errors and ambiguous scenes.

## What we checked

The v0.8 capture engine passed two genuine public Twitch workflows using native extension preview/start/stop and the actual crop/mask UI. Each completed two visual analyses with non-silent tab-audio transcription, publishing observations through approximately 60 seconds, with no reported gaps or buffered-audio discard in these short runs. A separate real-channel navigation check verified that leaving the source pauses the helper and closes capture. A fresh v0.8.1 authorized 150-second replay through installed OBS 33, the native audio filter and real dock controls produced two speech/vision batches through 100 seconds; the review UI hid and restored an observation. The source was muted, monitoring was off and the original OBS scene was restored. All analysis used local models, with US$0 paid AI API spend. The 67 automated checks test behavior and boundaries, not recognition accuracy. Exact scope and limitations are in LOCAL_VERIFICATION.json; raw public-channel recordings and transcripts remain outside source distribution; the replacement demonstration uses only the authorized 宅。角落 replay, with a labelled v0.9.0 controlled extension capture and actual local model inference, plus genuine earlier v0.8.1 OBS operations.

## What we learned and what is next

Practical access and truthful evidence matter alongside model quality. Whole-clip speech handling, local compute sharing, manual region selection and explicit gaps made the tradeoffs visible. Next work should evaluate broader layouts/languages and game-mix transcripts, reduce setup effort and test sustained gameplay/encoding load. Arbitrary game understanding, speaker separation and two-hour on-air stability are not demonstrated capabilities.

## Prior work and development disclosure

This entry improves an existing prototype. See CHANGES.md for prior/event boundaries and DEVELOPMENT_DISCLOSURE.md for AI integrated into the product versus Codex-assisted development. The owner remains responsible for checking the final behavior and deciding what to publish. Do not prefill human acceptance as passed.

## Links and participant fields to confirm

- Existing repository: https://github.com/snivy1827/catchup-twitch-recap — v0.9.0 is published; anonymous source ZIP download and an independent installation were verified.
- Demo: https://www.youtube.com/watch?v=A1KnAwGcHm4 — 3:35, unlisted; anonymous playback and playback in the Devpost draft preview verified.
- Team: one participant, @pokemonsnivy1827; certificate details were supplied privately and are not stored in the repository.
- Private participant contact form: draft saved, not submitted; sponsor opt-ins remain unselected.
- Devpost: current source and demo references are saved, 4/5 steps complete. Formal submission and final terms acceptance remain withheld for owner review.


Current version evidence: [LOCAL_VERIFICATION.json](../LOCAL_VERIFICATION.json). AI/development disclosure: [DEVELOPMENT_DISCLOSURE.md](DEVELOPMENT_DISCLOSURE.md). Owner acceptance remains [pending](OWNER_REVIEW.md).
