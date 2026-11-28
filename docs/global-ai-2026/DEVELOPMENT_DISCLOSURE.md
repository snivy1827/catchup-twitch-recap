# Development and AI disclosure — review draft

CatchUp extends a prototype begun before this event. Earlier work included OBS screenshot capture, a paid cloud-model adapter, Twitch command replies, evidence cards, spending controls and export. The entry must identify those as prior work.

Meaningful event work includes review propagation and time-away windows; completed recording/audio analysis; a viewer-installed extension and local-model architecture; conservative OCR evidence; an optional native OBS audio filter; upgraded local speech; and actual Twitch testing with fixes to bounded buffering, source selection, preview/crop setup and navigation cleanup. See CHANGES.md and the submitted commit for the exact boundary.

## AI in the submitted product

- Qwen3-VL-4B-Instruct Q4_K_M estimates visual scenes and selects existing OCR/transcript candidates.
- Whisper Large-v3-Turbo Q5 transcribes locally on the tested NVIDIA installation; other configurations can use small CPU with different performance.
- Silero VAD gates whole clips that contain no detected speech; a detected-speech clip keeps all original samples.
- RapidOCR supplies candidate text. Code enforces existing evidence references, bounded selections and exact transcript membership.

The free launcher excludes OpenAI credentials and has no paid API fallback. An explicitly configured historical cloud adapter remains in the repository. Earlier development experiments used it; their outcomes are not presented as submitted local-model quality. Model/tool names do not imply affiliation or endorsement.

## AI used during development

OpenAI Codex assisted architecture, code, tests, debugging, documentation and video assembly scripts. The human owner defined the use case, challenged running costs and broadcaster dependency, chose the open-source direction, requested broader game/audio tests and retained final publication/submission control. Do not claim the owner wrote every generated line.

The owner tried the viewer workflow on a live channel and identified unclear start/stop feedback, game-name examples in the layout selector and a missing way to remove older local records. The decision was to change the interface and implementation: v0.9.0 adds explicit state/timing, generic layout labels and confirmed session cleanup. This is a concrete human check followed by changes. It does not establish independent verification of every model output or acceptance of the entire final release. Automated tests and Codex inspection do not substitute for that final acceptance.

## Media and publication

Raw live-channel footage, transcripts, pairing tokens and session data stay outside the source package. Actual Twitch testing is distinguished from authorized replay tests and controlled synthetic tests. A local video prepared for owner review is not evidence of publication permission or a submitted entry. Participant names, roster, private contact forms and final publication remain owner-controlled.
