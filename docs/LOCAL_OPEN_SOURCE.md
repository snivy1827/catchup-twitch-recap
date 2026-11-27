# CatchUp Local v0.4 — 本機開源版（待使用者驗收）

2026-11-27。CatchUp Local 是暫用名稱；與 catchup.help 無關。既有專案已使用 MIT 授權，本次實質新增的是免費本機推論、觀眾自行啟用的瀏覽器外掛及 OBS 控制入口。原始碼維持在既有 CatchUp GitHub；尚未上架外掛商店或提交本次比賽。

## 安裝與啟動

目前提供 Windows x64 安裝腳本。需要 Node.js 24+、FFmpeg/ffprobe，以及足夠的磁碟與記憶體；第一次約下載 3.5 GB；NVIDIA CUDA 執行工具另約 0.8 GB。測試機為 RTX 4050 Laptop 6 GB／約 32 GB RAM，不代表所有電腦均能即時運作。Linux/macOS 使用者需自行安裝相容的 llama.cpp／whisper.cpp 並設定執行檔路徑；本輪未驗證。

1. 執行 `安裝免費模型.cmd`，或 `node scripts/setup-local.mjs`。腳本從官方來源下載 llama.cpp、whisper.cpp、Qwen3-VL-4B Q4_K_M、Q8 視覺編碼器及 Whisper small，依固定清單驗證 SHA256，另存授權文件。偵測到 NVIDIA 顯示卡時也下載可攜式 CUDA 執行工具，無須更新系統顯示卡驅動；可用 --vulkan 明確選擇僅下載通用版本。
2. 執行 `啟動免費本機版.cmd`，或 `node scripts/start-local.mjs`。保持此程式運作；關閉它會停止模型與服務。
3. 開啟 `http://localhost:3030/local`。不需要建立 OpenAI／其他付費服務帳號，不需要 API 金鑰。本機模型預設無任何付費備援。

模型檔存於被 Git 忽略的 `local-runtime/`；本機資料存於 `data/local/`。原 .env 金鑰不刪除也不公開；免費啟動器只接受 OBS 等白名單設定，會排除檔案中的雲端金鑰，並從子程序環境移除 OPENAI_*，強制使用 local provider。僅在使用者明確另行設成 `AI_PROVIDER=openai` 時，舊的雲端分析才可使用；觀眾外掛拒絕連接該模式。

## 觀眾自行安裝

1. Chrome 開啟 `chrome://extensions`，或 Edge 開啟 `edge://extensions`。
2. 啟用開發人員模式 → 載入未封裝項目 → 選取專案 `extension/`。
3. 在本機控制頁按「複製外掛連線碼」，貼入外掛並配對。連線碼只存當次瀏覽器工作階段；本機程式重啟後失效。它不是 AI API 金鑰。
4. 回到想看的 Twitch 頻道，點外掛 → 開始記錄。可選擇分析分頁音訊；不讀取麥克風、不代替觀眾發聊天室訊息。
5. 點「查看我的回顧」。關閉外掛選單不會停止擷取；按停止或關閉來源分頁會停止。離線超過 90 秒，服務端會暫停並記錄缺口。

外掛權限只有 activeTab、tabCapture、offscreen、storage 與固定 localhost 3030 連線，不會將影片送往我們的伺服器。模型在本機 8090 推論，應用程式在本機 3030，均綁定 127.0.0.1。推論服務另使用程式自動產生的本機通行憑證，不需要使用者申請或付費；不會送到外部服務。擷取時會保持原分頁聲音播放。

只能整理啟用後取得的內容。新進台前已發生的事情不會憑空出現；開始前沒有紀錄，就無法回顧前半小時。分頁、電腦休眠、音訊或模型中斷均可能造成缺口。不支援繞過訂閱、登入或其他存取限制。

## 主播在 OBS 啟用

這一版利用 OBS **內建自訂瀏覽器停駐視窗**，需搭配本機程式，並非已發布的原生 DLL 外掛。

1. OBS → 工具 → WebSocket 伺服器設定，啟用並將本機密碼填入 .env 的 OBS_PASSWORD。不要分享 .env。
2. OBS → 停駐視窗 → 自訂瀏覽器停駐視窗；名稱 CatchUp Local，網址 `http://localhost:3030/obs-dock`。
3. 在面板讀取來源、選擇遊戲來源，再啟用分析。每 20 秒截圖、三張一批；處理不及不堆積，留下缺口。
4. 按暫停。已送出的本機運算可能仍持續至完成，但暫停後不會加入新觀察。

OBS 入口目前是畫面分析，尚未取得 OBS 即時混音。主播可另用瀏覽器外掛分析自己正在播放的直播影音，或匯入有授權的完整錄影分析語音。不要在展示中宣稱已完成 OBS 即時音訊擷取。

本機回顧只在自己的電腦可讀；主播若要對所有觀眾分享，仍需另外配置 Twitch 聊天授權或人工匯出／發布，並自行決定公開範圍。本版不會自動發布截圖或逐字稿。

## 分析、隱私與限制

本機 Whisper small 先轉錄選用音軌。Qwen 的畫面判讀不接收逐字稿或舊語音事件；語音由另一次純文字推論整理，不能覆寫畫面狀態。小模型的語音分類只提供 intent／reported／commentary，不自動宣稱偵測畫面矛盾。過度重複的轉錄會留下缺口並略過，原始結果留在私人稽核。

來源圖像以本機亂數證據 ID 保存。模型只引用短代號；程式以確定對照還原，原始回答及代號表也保存。不會把不合法代號猜成最接近的來源。合法證據 ID 不等於描述正確。

既有的手動畫面範圍／遮罩、5／10／20 分鐘回顧、修正／隱藏／還原仍可使用。不是自動辨識聊天區域，不是說話者辨識，不是逐秒完整理解。免費不代表精準；小字、物件名稱、快節奏戰鬥與混音仍可能看錯或漏掉。電腦同時遊戲、直播與推論的效能尚未完成長時間驗證。初測曾發生 Vulkan 裝置遺失與程序中止，原因未定，保留失敗紀錄並另測 NVIDIA CUDA。運作中模型中止時，摘要服務保留並至多自動重載兩次；不會切到付費服務。

程式會在私人本機目錄保留截圖、轉錄及原始模型結果，以利核對；不會自動上傳。需要清除時，先停止程式，再自行刪除相應場次資料。模型首次下載需要網路，Twitch 播放也需要網路；下載完成後的 AI 推論不需要連外。

## 驗證方式

`node --test tests/*.test.mjs` 驗證資料邊界、免費推論沒有金鑰或付費備援、獨立視覺／語音流程及外掛配對。

`evaluation/local-benchmark.mjs` 對已授權本機影片做真實免費推論，保留原始輸出、耗時與失敗；不載入 .env。`evaluation/test-local-browser.mjs` 使用獨立 Chromium，實際載入外掛並擷取原創測試素材。它攔截測試網址，不是公開 Twitch 開台／真實頻道驗證；執行需另備 Playwright 與自製測試影片。私人結果在 review/，不進 source ZIP。最終結果依本機驗收報告，不把先前付費模型成績當成本機模型成績。

## English summary

This MIT-licensed prototype runs local Qwen3-VL 4B and Whisper small, with no AI API subscription or paid fallback. Viewers load an unpacked Chromium extension and explicitly capture their current Twitch tab; broadcasters can use an OBS custom browser dock with the local helper. The dock currently samples images only. Viewer tab audio and completed-recording audio use local transcription. Only content collected after activation can be summarized. Model accuracy, computer resources and installation requirements remain real limitations. The new version is local review work and has not been publicly released or submitted.
