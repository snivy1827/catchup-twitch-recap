> **Historical cloud-mode document:** The default v0.4 free launcher now uses local Qwen/Whisper and strips OpenAI keys from its child processes. These cloud credit/pricing notes do not apply to that free flow. See [current local installation](../LOCAL_OPEN_SOURCE.md).

# 誰能使用、誰付費｜Access and costs

查核日期：2026-11-27。以下描述目前 v0.3 的實作，不是未來功能承諾。

## 中文說明

| 使用方式 | 沒有 AI 訂閱或 API 金鑰能用嗎？ | 由誰付費／目前限制 |
|---|---|---|
| 試用離線固定範例 | 可以 | 不呼叫模型，API 費用為 0；不能證明 AI 準確率。 |
| 主播自行安裝，分析自己的遊戲畫面 | 不需要 ChatGPT Plus／Pro，但需要可用 API 金鑰及 API 額度 | 金鑰所屬 API 專案負擔用量；還要設定本機 OBS 與 Twitch 授權。工具不附贈模型額度。 |
| 觀眾使用已啟用 CatchUp 的主播所提供的摘要 | 不需要觀眾的 AI 訂閱或 API 金鑰 | 共用主播端已分析的結果；查詢不新增模型呼叫。輸入聊天室指令仍需一般 Twitch 帳號及該聊天室允許發言。 |
| 觀眾開啟主播提供的圖文回顧頁 | 不需要觀眾的 AI 訂閱或 API 金鑰 | 主播要將四檔快照手動上傳靜態主機；本機 localhost 網址不能給遠端觀眾開啟。快照不自動更新。 |
| 觀眾貼任意 Twitch 網址，獨立產生該直播摘要 | 目前沒有這項功能 | 沒有直播網址擷取器、觀眾瀏覽器外掛或免費代付分析服務。即使主播沒有安裝，也不能宣稱觀眾能直接分析。 |

目前沒有本地離線模型模式；沒有可用 API 額度、也沒有他人已產生的回顧時，不能自行生成新的真實 AI 摘要。離線固定範例不等於離線 AI。

ChatGPT 訂閱與 OpenAI API 分開計費。API 可以使用帳戶實際擁有的可用額度，包括適用的贈送額度；不能因有 ChatGPT 訂閱就假定有無限 API。
官方：https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform

## 費用如何計算

目前模型 GPT-5.4 mini 的一般單價（每一百萬 tokens）：輸入 US$0.75、輸出 US$4.50；適用的快取輸入為 US$0.075。圖片與文字上下文都會形成輸入 tokens，並非每張圖固定一個實際價格。
官方：https://developers.openai.com/api/docs/models/gpt-5.4-mini

程式目前用一般單價計算：

`顯示費用（美元）= input_tokens / 1,000,000 × 0.75 + output_tokens / 1,000,000 × 4.50`

本輪五次評估與三次錄影分析，共八次：17,481 input tokens、1,368 output tokens、cached input tokens 0，計算為 **US$0.01926675**。這是回傳用量的價格估算，沒有做帳單或額度扣抵對帳。

成功回應以用量計算；快取輸入仍以一般價格估算，因此有快取折扣時可能高估。缺少 usage、逾時或請求失敗時，應用會保守保留預留估算為已消耗，不表示供應商一定收取同額。

直播預設每十秒一張圖、六張一批，約每分鐘一次分析。每分鐘一次不等於每位觀眾各一次。五／十／二十分鐘篩選、修正、隱藏及既有章節整理不另呼叫模型。實際直播每小時費用尚未測量，不能把這次三圖受控樣本當成六圖直播的實測時薪價格。

一般預設每場 US$1；隔離驗收版每場 US$0.20。這是應用端的預留與暫停機制，不是 OpenAI 帳戶的硬性支出上限，也不是每日或每月上限；新建場次會有新的場次預算。主機、網路流量等成本不含在上述 API 估算內。

## English summary for participants and judges

- Installing the source does not include AI credits. The operator needs a usable API key and API credits for real analysis, but does not need a ChatGPT subscription.
- Viewers reuse the operator's reviewed observations and need no AI account/key. Chat commands do not trigger a model request per viewer. Normal Twitch chat access requirements still apply.
- The local server is not a public service. A remote image recap requires the operator to manually publish the four-file read-only snapshot; updates are manual.
- Independent viewers cannot paste any Twitch URL into this version and obtain a new recap. A stream URL fetcher, spectator extension, local model mode and sponsored free analysis are not implemented.
- The scripted offline fixture is free, but it is not an offline AI model. The controlled evaluation page calls the real paid API when explicitly run.
- The cost display uses reported input/output usage at configured standard prices. Cached inputs are conservatively overcounted at the standard input rate; missing usage/errors retain a reservation. It is an application estimate, not invoice reconciliation or a provider-enforced spending cap.
- Eight requests in the current evaluation/recording used 17,481 input and 1,368 output tokens, with no cached input reported: US$0.01926675 calculated. A real hourly livestream cost has not been measured.

## v0.3 錄影語音增補

本機錄影可選一個音軌轉錄，預設 gpt-transcribe，官方單價 US$0.0045／分鐘，另計畫面摘要 tokens。原本 OBS 即時模式尚未加入音訊。此次全部迭代與補充錄影 18 次請求（10 圖文、8 轉錄）估算 US$0.035943；含前述 v0.2 與金鑰驗證合計 US$0.05523975，均未帳單對帳。完全靜音案例在本機略過轉錄；查詢、人工修正、分類調整仍不新增模型請求。操作與限制見 STREAM_RECORDING.md。官方：https://developers.openai.com/api/docs/models/gpt-transcribe 。
