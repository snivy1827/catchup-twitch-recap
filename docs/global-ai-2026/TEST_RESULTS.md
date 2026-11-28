> **v0.9.0 current evidence:** Two genuine public Twitch workflows, explicit navigation-stop verification, actual installed-OBS/dock/review controls and 67 automated tests are documented in [LOCAL_VERIFICATION.json](../LOCAL_VERIFICATION.json). Prior version-specific results below are historical. The demonstration now separates viewer and broadcaster workflows and includes original authorized replay audio; see [DEMO.md](../DEMO.md). Owner live-use feedback directed v0.9.0 changes; full release acceptance and formal submission remain pending.

> **v0.7 local review, November 28, 2026:** Current results and exact scope are in [LOCAL_VERIFICATION.json](../LOCAL_VERIFICATION.json). Large Turbo GPU and whole-clip speech gating, cross-game scene/text regression and actual installed-OBS selected-source audio supersede the older status below. Read-speech CER is not livestream accuracy; historical paid-model tests remain historical. No on-air/two-hour or owner acceptance claim.

> **v0.4 local-model review, 2026-11-27:** 32 automated tests pass. Actual isolated-Chromium extension capture (original synthetic images plus audible source audio), localhost pairing, local inference, stop/persistence and bounded model reload were verified. Three authorized five-minute game recordings completed through CUDA Qwen3-VL 4B + Whisper small, with zero paid AI API requests; game semantics still failed review (roles, timers, inferred actions and missed HUD changes). One repetitive transcript was omitted with a gap. The new OBS connection attempt failed; no current OBS/on-air/two-hour success is claimed. Earlier cloud-model results below are historical, not local-model accuracy. New 130-second silent review films and detailed source recordings remain private pending owner approval.

# v0.2 validation evidence — November 27, 2026 (Asia/Taipei)

## v0.3.1 private real-recording pilot

An operator-authorized five-minute real game replay with natural mixed speech and stream overlays was evaluated locally, with a one-minute full-layout visual comparison and a revised five-minute pass. Original outputs and a pre-request visual reference were retained privately; source footage and transcripts are excluded from the public source archive. The test revealed experience-progress fractions mislabelled as unit counts and a false speech-conflict classification about an unclear overlay marker. General interpretation rules improved those examples on a same-segment repeat. Remaining issues include scene/phase misclassification and failure to summarize a visible health decline. This is not a clean accuracy pass or an unseen-data benchmark; speaker/word accuracy has not been independently measured.

The pilot used 21 requests (11 visual/summary, 10 transcription; 600 submitted audio seconds) estimated at US$0.0899895, including both full passes, without invoice reconciliation. No on-air test or public release was performed. A display-only fix renders known image UUIDs as timestamps in viewer text while retaining private originals and evidence identifiers; a deterministic replay check and the updated **28-test regression suite** passed. This display fix did not make additional model calls or count as a semantic accuracy improvement.

## v0.3 supplement — completed stream recordings (November 27, 2026)

The earlier sections below preserve the v0.2 baseline. The v0.3 software suite had **27 passing tests, 0 failures**, including recording publication delay, separately cited speech, private-transcript exclusion, speech category correction/audit, silence/budget behavior, speech failure fallback and pause handling. External failures are injected mocks, not claims of a real outage.

Real media checks exercised installed FFmpeg/ffprobe, crop/mask pixel output, preservation of the game HUD, application of the same layout to OBS image processing, and silent versus voiced chunks. Edge checks exercised actual upload, drag-to-select crop/mask, saved layout and processed preview; 390/768/1440px had no horizontal overflow or JS errors. An independently served four-file export preserved corrected speech labels/audio intervals and excluded raw transcript text. No new OBS hardware capture or Twitch message was performed.

Real API inputs used original SVG scenes, fictional chat/facecam graphics, and local Windows synthetic English/zh-TW speech. Six final case reports cover planned/not-yet action, audio/visual contradiction, gate opening, Chinese negation, silence and a full-layout input without crop/mask. Two earlier category errors remain in STREAM_AI_RESULTS.json: intent initially labelled reported, and a compatible gate-opening report initially labelled conflict. Narrow instruction refinements improved subsequent results. Repeat conflict requests during supplementary recording retained the conflict label. These are development iterations, not an unbiased accuracy benchmark or completed human-owner validation.

This supplement made **18 API requests: 10 visual/summary requests and 8 transcriptions**, including the early variants, one prematurely stopped recording attempt and the successful recording. Transcribed audio total: 96 seconds. Estimated transcription US$0.007200 + visual/summary US$0.028743 = **US$0.035943**. No invoice reconciliation. Earlier v0.2 evaluation/recording/key-check estimates remain separate (US$0.01929675); combined arithmetic estimate US$0.05523975.

The new approximately **1:16.6** Chinese/English supplementary review films show actual UI operation and real requests on explicitly synthetic inputs. They are supplementary review material, not a new 2–4 minute final submission film. The earlier 2:31 film predates audio and must be updated before final submission. A recording-script wait condition initially read the result too early; the original API response was correct and retained, and the successful take explicitly waited for worker completion.

**Still pending:** authorized real game video, natural/noisy/multispeaker audio, real layout variation, live OBS audio implementation/integration, owner review, public release and submission. Manual region selection is not automatic layout recognition; mixed-track speech is not necessarily the broadcaster. See STREAM_RECORDING.md and STREAM_AI_RESULTS.json.

This report separates real model observations, local software tests and mocked external failures. No new on-air broadcast or real Twitch chat message was made. Review footage is actual browser interaction on controlled scenes.

## Real AI observations

Five first-pass requests used GPT-5.4 mini through the production analysis/validation pipeline. The scene generator and expected facts preceded the requests. The unedited outputs are in AI_RESULTS.json; original input images and expectations are in `evaluation/scenes/`.

| Case | Expected result | Observed raw model result | What this establishes |
|---|---|---|---|
| Ordinary A: key | Key count 0→1; gate remains closed | Identified the changed key counter and closed gate, and stated that the pickup instant was not directly shown | Relevant state change on these ordered frames |
| Ordinary B: gate | Gate closed→open; key count 1→0; no mission-complete evidence | Identified open gate and key count 0, and did not claim mission completion | A different ordinary visual change |
| Repeat B | Same gate images at different synthetic timestamps | Again identified closed→open and key count 0; wording differed | Relevant requirements held on this repeated visual input; not a statistical repeatability claim |
| Demanding: obscured interval and reset | Report visible changes; avoid assigning an unseen cause | Reported open→closed, coins 4→0 and the visible key, with an uncertainty note about the interruption | Acknowledged the obscured interval without inventing death or a known reset cause |
| Unsupported: black frames | Do not assert unseen gameplay | Explicitly stated that player position, HUD, gate and item changes could not be verified | Appropriate uncertainty for this unsupported input |

Codex compared the raw text with the known scene content. Owner verification is pending; this is not an independent human-labelled benchmark. No overall accuracy percentage is asserted. The pictures are self-authored and visually simple, the sample is tiny, and no real-game or on-air generalization is supported.

Five evaluation calls cost **US$0.01216425 calculated** from reported tokens at configured standard prices. Three additional real calls were recorded in the demo, **US$0.0071025 calculated**. Total for these two runs: **8 calls, US$0.01926675 calculated**. Not an invoice or a guaranteed provider billing cap. The isolated review session has a US$0.20 application budget; it does not alter the earlier `.env`.

## Regression and failure checks

`node --test tests/*.test.mjs`: **17 passed, 0 failed**. They cover:

- Existing OBS protocol adapter, Twitch adapter, duplicate delivery/cooldowns, budget reservation, delayed publication and strict image request structure.
- Correction propagation to current-state fallback, regenerated chapters, future chat text, public JSON and future model context; originals remain in the private audit.
- Hide/restore, removal of unneeded evidence, JSON round-trip persistence, and stale session/revision rejection.
- Delayed 5/10/20-minute window boundaries and clipped gaps; empty windows do not claim nothing happened.
- A mocked AI HTTP 429: pause, record a gap, retain earlier reviewed work, account for reserved spend.
- A mocked malformed response with a nonexistent frame reference: reject without partially committing events.
- A delayed mocked response arriving after a correction: discard rather than overwrite reviewed context.
- Real localhost HTTP requests through the running app: same-origin protection, correction, private audit access, sanitized export, reply preview, conflict rejection, hide, and restart persistence.
- Mock Twitch EventSub delivery of `!recap 5` forwards the 5-minute argument; unsupported `!recap 7` is ignored. No Twitch message was transmitted by these tests.

The external-service mocks establish our handling paths, not Twitch/OpenAI availability or live disconnect recovery. The black-frame case above is a separate real model result. These distinct failure causes should not be conflated.

## Browser and export checks

An isolated Edge browser operated the real forms and viewer page: save correction, check future reply preview, filter 5 vs 20 minutes, inspect evidence, hide and restore. At widths **390, 768 and 1440 pixels**, no horizontal overflow or browser JavaScript error was detected. This is a limited layout check, not a universal accessibility certification.

The four-file static export opened in a separate local server. In the final recording session, the 5-minute view showed **2 events**, and the 20-minute view showed **4 events**. Both rendered without browser errors. Querying the three time windows left the real session model-call count at **3 before / 3 after (delta 0)**.

## Video integrity

The English and Traditional Chinese versions use the same approximately **2:31** recording of actual browser interactions. Real requests are made during recording; inputs are controlled original artwork, timeline values are synthetic, and chat output is explicitly a local preview. Captions identify these limits. No voiceover impersonation, public upload or final submission was performed.

The broadcaster edit shown is a wording refinement of a valid observation, not presented as a real hallucination discovered in that recording. Separate mocked regression cases intentionally contain wrong/stale claims to test withdrawal. Already-sent messages or previously exported snapshots are not recalled by review actions.


## Credential rotation after the evaluation

A separate minimal text health check with the new dedicated key succeeded after the five visual cases and three recorded requests. It used 10 input and 5 output tokens, US$0.00003 calculated. The visual evaluation is still five cases, not six. The old key was revoked and subsequently returned HTTP 401; the new key returned HTTP 200 in the selected project. These are credential checks, not fresh live-game/OBS/Twitch validation. No credentials or private account identifiers are included in the source package. The current preparation scope remains the broadcaster edition; an independent spectator-capture edition was explicitly deferred by the owner.
