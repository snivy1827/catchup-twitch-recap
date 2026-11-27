> **Version note:** This document began with the v0.3 cloud-backed recording workflow. v0.4 also supports local Qwen/Whisper without a provider API key. Use [the current local guide](../LOCAL_OPEN_SOURCE.md) for free setup; the original cloud requirements below are historical/optional.

# 直播錄影與語音補強｜Local stream recordings

2026-11-27，v0.3 本機驗收版，尚未公開或提交。使用者已授權沿用既有 CatchUp 專用 API 金鑰；金鑰與原始錄影不在原始碼包內。

## 現在能做什麼

- 匯入本機 MP4、MKV、WebM 等完成的錄影（可解碼、最多 1 GiB／4 小時），每次選 1 秒至 30 分鐘分析。
- 在完整預覽圖拖曳選取遊戲區域，並加上最多六個排除遮罩。遮罩先套用，再裁切；處理後畫面才傳送視覺模型、保存為圖片證據。OBS 即時截圖也套用相同設定。
- 語音為選用功能；選擇錄影內的一個音軌，每分鐘取一段 16 kHz 單聲道音訊轉錄。完全靜音可在本機略過。沒有音軌時仍可分析畫面。
- 視覺 state／事件與錄音說法分開保存。錄音標為 intent（意圖）、reported（錄音陳述）、conflict（矛盾）或 commentary（其他相關內容），一律標示說話者未確認。
- 語音摘要可修正文案與分類、隱藏或還原。後續回覆、章節、匯出和模型上下文保留來源標籤。原始逐字稿只在本機私人審查區，不直接放進公開 JSON；錄音摘要本身仍會進入公開回顧。
- 轉錄非致命失敗會留下語音缺口，再嘗試畫面分析；401／403／429 或預算不足會暫停。已產生的結果保留。暫停不取消已送出的 API 請求。
- 完成錄影不套用直播發布延遲，因此最後一段摘要不會卡在延遲後方；OBS 即時模式仍保留原有延遲。

## 如何驗收

需要 Node.js 24+ 與已安裝的 FFmpeg／ffprobe。原本的離線範例不需 FFmpeg；新增錄影功能才需要。可用 `.env.example` 的本機執行檔路徑設定，勿將金鑰放進網頁或版本控制。

執行 `node --env-file-if-exists=.env scripts/start-stream-review.mjs`，開啟 `http://localhost:3018/recording`。此入口使用獨立 `review/global-ai-2026/stream-session/`，每場應用預算 US$0.25，發布延遲為 0，供本機驗收；一般啟動仍保留原設定。另有 Windows `開啟直播錄影驗收.cmd`。

1. 載入已取得授權的錄影；此步不呼叫 AI。
2. 查看不同時間點，選遊戲區域、遮住重疊鏡頭／聊天室，儲存後檢查「AI 實際接收的畫面」。不要遮掉重要 HUD。
3. 選時間範圍；需要語音時勾選語音並選音軌。有獨立主播軌時優先選用，不能只靠軌號判斷內容。
4. 確認素材分析用途後，按開始。這會封存原場次並建立新場次，不會上傳 YouTube、發送 Twitch 訊息或開始直播。
5. 到觀眾頁看畫面觀察與錄音說法；在本機私人區對照逐字稿，到控制台修正或隱藏。

## 費用與資料

轉錄預設 `gpt-transcribe`，依官方 2026-11-27 單價 **US$0.0045／分鐘**估算，另加 GPT-5.4 mini 圖文摘要的 token 費用。每段音訊秒數向上取整；不明失敗保留估算。這不是供應商硬性支出上限或帳單對帳。新場次重新計算場次預算；查詢既有摘要不另呼叫模型。

官方：[轉錄模型與價格](https://developers.openai.com/api/docs/models/gpt-transcribe)、[檔案轉錄](https://developers.openai.com/api/docs/guides/speech-to-text)。若變更轉錄模型，必須同步設定對應價格與驗證輸出格式。

原始檔、音訊暫存、逐字稿與模型原始回答保存在私人資料目錄。HTTP 不提供原始錄影下載；私人 API 要求本機控制頁 cookie，修改請求另檢查 Origin。這是本機原型，並非加密儲存或公共多使用者服務。匯出前仍需人工審查摘要、證據與授權。

## 證據與限制

測試使用自製 SVG 場景、虛構聊天室、合成鏡頭圖案，以及 Windows 本機合成英文／繁中語音。期望值先寫在產生器內；實際 API 回答另存，人工修正不算原始模型表現。

一開始抓到兩種分類問題：計畫被標為 reported，以及正常開門說法被標為 conflict。保留原始結果後補強指令，重測改善；沒有宣稱分類永不出錯。完整畫面另測一例未裁切的聊天／鏡頭干擾，但這不是自動分區的保證。

仍待真實遊戲與自然語音驗證，尤其背景音樂、多人混音、口音、快速切場景與移動疊圖。畫面抽樣每分鐘三張，音訊只有區段時間、沒有逐字對齊；無法判斷所有瞬間事件。手動版型改變需重設；遮罩也可能遮掉遊戲資訊。無說話者辨識或音源分離，不能將混音全部當作主播本人。

**完成錄影分析與 OBS 即時音訊是不同能力：這版尚未接上即時 OBS 音訊。** 沒有任意 Twitch 網址擷取、觀眾獨立擷取版、自動發布或新一輪 Twitch 開台驗證。使用者將另索取遊戲素材；目前不把合成素材結果寫成真實遊戲準確率。
