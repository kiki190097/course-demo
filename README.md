---
title: AI 教育小幫手｜Gemma 多模態分析
emoji: 🎨
colorFrom: yellow
colorTo: yellow
sdk: static
pinned: false
short_description: 學生美術作品形成性回饋與教師語音教學紀錄
---

# AI 教育小幫手

本專案保留免費 Hugging Face Static Space 作為網頁介面，AI 模型呼叫改由 Cloudflare Worker 後端代為處理。使用者不需要輸入 Hugging Face Token。

## 功能

1. **學生美術作品評析**
   - 上傳作品照片並預覽。
   - 選擇國小年級與評析重點。
   - 使用 Gemma 多模態模型分析構圖、色彩、造形／創意、材料與技法。
   - 產出具體肯定、適齡鼓勵語句與教師引導問題。
   - 不提供分數或排名，定位為形成性評量參考。

2. **教師語音教學紀錄**
   - 上傳音訊，由 Whisper `openai/whisper-large-v3` 產生逐字稿。
   - 由 Gemma 整理教學反思、課堂觀察、會議紀錄或一般摘要。
   - 輸出逐字稿與整理結果，可複製文字。
   - 音檔上限維持 25 MB。

## 部署方式

### A. Hugging Face Space（維持免費 Static）

此專案的 Space SDK 維持 `static`，不要改成 Docker 或 Gradio。Static Space 不需要在 Hugging Face 設定 Token Secret。

### B. Cloudflare Worker（AI 後端）

1. 在 Cloudflare 建立一個 Worker。
2. 將本專案 `cloudflare/worker.js` 的程式碼貼入 Worker 編輯器並部署。
3. 在 Worker 的 **Settings → Variables and Secrets** 新增 Secret：
   - Name：`HF_TOKEN`
   - Value：具備 Hugging Face **Make calls to Inference Providers** 權限的 Token。
4. Worker 的程式只從 `env.HF_TOKEN` 讀取 Token，不會把 Token 傳到瀏覽器。
5. 複製 Worker 的 `workers.dev` 網址，回到 `script.js`，將 `API_BASE_URL` 改成該網址，再提交 GitHub。這一步完成後，Hugging Face Static Space 會自動同步更新。

## Cloudflare Worker 注意事項

- Worker 會限制瀏覽器來源為本 Space 的網域：`https://kiki190097-demo2.hf.space`。
- CORS 來源限制不是完整的身分驗證。公開提供給學生或其他使用者前，應再加入 Cloudflare Rate Limiting 或 Turnstile，避免第三方直接呼叫 API 消耗推論額度。
- Cloudflare Workers 免費方案的請求、CPU 與網路限制，請以官方最新文件為準。
- Hugging Face Inference Providers 仍可能依 Token 帳戶額度或方案產生費用。

## 技術

- 前端：HTML、CSS、原生 JavaScript（Hugging Face Static Space）
- 後端：Cloudflare Workers
- AI：Hugging Face Inference Router
- 影像／文字模型：`google/gemma-4-31B-it:novita`
- 語音辨識：`openai/whisper-large-v3`

## 隱私與使用提醒

- 不要把 Hugging Face Token 放進 GitHub、前端程式碼或公開截圖。
- 請避免上傳含有學生姓名、臉部、學號或其他可識別個人資料的內容。
- 錄音可能涉及學生或同仁資訊，請先取得適當同意。
- AI 產出可能有誤；作品評析與教學紀錄都應由教師核對，不應直接作為唯一評量依據。

## 原始專案

https://github.com/kiki190097/course-demo
