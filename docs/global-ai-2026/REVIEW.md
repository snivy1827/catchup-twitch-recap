> **v0.4 review update:** The owner changed the target to open-source local inference and viewer installation. See [the current installation guide](../LOCAL_OPEN_SOURCE.md). Earlier videos below remain historical; they do not demonstrate the extension or local models. The owner authorized source publication to the existing CatchUp repository on November 27. Final film publication and contest submission still require owner review.

# CatchUp Visual v0.3｜本機驗收入口

2026-11-27（台灣時間）。未上傳新版程式、未公開影片、未正式交件。觀眾獨立擷取版依使用者指示暫不製作。

## 先看新增的部分

- 啟動 `node --env-file-if-exists=.env scripts/start-stream-review.mjs`，開啟 `http://localhost:3018/recording`，或雙擊 `開啟直播錄影驗收.cmd`。使用獨立測試資料、每場 US$0.25。
- 新增本機錄影匯入、手動遊戲區域與重疊遮罩、所選音軌轉錄、畫面／錄音分開的摘要、語音分類修正與私人逐字稿審查。詳細步驟與限制：[STREAM_RECORDING.md](STREAM_RECORDING.md)。
- 保留修正／隱藏／還原、5／10／20 分鐘篩選，以及後續回覆／章節／匯出／模型上下文同步。完成錄影不套用直播發布延遲；OBS 即時模式維持延遲。
- 觀眾讀取既有回顧不需 AI 金鑰；產生新分析由操作者的 API 額度負擔。沒有任意 Twitch 網址匯入或免費代付服務。

## 影片與測試的界線

新的中／英文補充驗收片約 1分16.6秒，呈現實際瀏覽器操作、真實 API 請求、自製直播版型及本機合成語音，無旁白。上一版 2分31秒主片保留為兩項核心功能的舊版驗收證據；它尚未涵蓋語音。兩片皆不是公開開台錄影。等取得授權遊戲素材並完成驗證後，需重整成一支符合 2～4 分鐘的最終投稿影片。

27 項自動／HTTP／故障測試通過；另外完成 FFmpeg 裁切遮罩與靜音檢查、瀏覽器匯入與拖曳區域、390／768／1440px 版面，以及含語音標籤的獨立四檔靜態匯出。實際 API 結果含中英文意圖、矛盾、開門、靜音與完整疊圖案例；早期兩個分類錯誤及修正後結果均保留。詳見 TEST_RESULTS.md、STREAM_AI_RESULTS.json；舊視覺基準在 AI_RESULTS.json。

本次語音補強全部迭代／錄影 18 次請求估算 US$0.035943，與前輪可核算支出合計 US$0.05523975，尚未帳單對帳。

## 仍需驗證與確認

1. 使用者將索取遊戲影片；目前沒有拿合成場景冒充真實遊戲準確率。自然語音、音樂／多人混音、快速事件與版型變動仍待測。
2. 區域是手動設定；沒有自動分區保證或說話者辨識／音源分離。OBS 即時音訊尚未接上。
3. 逐字稿與 AI 分類可能有錯，原始回答和人工修正分開保存。先前已送出的聊天訊息與已分享快照不能追回。
4. 私人逐字稿不直接匯出，但語音摘要、處理後證據仍須審查素材授權與公開範圍。
5. 請使用者實際檢查一項 AI 協作改動，回覆觀察與保留／修改／不採用的決定；這項人工驗收尚未完成。
6. 最後確認署名、隊伍與參賽者表單；實際需求敘述可維持假設，不捏造直播主身份、訪談或使用者成效。

參賽文字草稿 DEVPOST_DRAFT.md、改動邊界 CHANGES.md、評分證據 RUBRIC_EVIDENCE.md 已更新。正式公開與送出仍待使用者確認；本版不執行。
