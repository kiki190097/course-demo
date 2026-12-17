---
title: AI 教育小幫手｜Gemma 多模態分析
emoji: 🎨
colorFrom: yellow
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
short_description: 學生美術作品形成性回饋與教師語音教學紀錄
---

# AI 教育小幫手

保留原有學生美術作品評析與教師語音教學紀錄功能，並將 Hugging Face Token 移至 Space 後端 Secret，使用者不需輸入 Token。

## 功能

1. **學生美術作品評析**
   - 上傳作品照片並預覽。
   - 選擇國小年級與評析重點。
   - 使用 Gemma 多模態模型分析作品。
   - 產出具體肯定、適齡鼓勵語句與教師引導問題。
   - 不提供分數或排名，定位為形成性評量參考。

2. **教師語音教學紀錄**
   - 上傳音訊，由 Whisper `openai/whisper-large-v3` 產生逐字稿。
   - 由 Gemma 整理教學反思、課堂觀察、會議紀錄或一般摘要。
   - 輸出逐字稿與整理結果，可複製文字。

## 部署設定

1. Space SDK 使用 Docker。
2. 在 Hugging Face Space 的 **Settings → Variables and secrets → New secret** 新增：
   - Name：`HF_TOKEN`
   - Value：具備 **Inference Providers** 權限的 Hugging Face Token（只在 Space 設定內輸入，不要放進程式碼）。
3. 儲存 Secret 後，Space 會重新啟動。
4. GitHub Actions 的 Repository Secret 與 Hugging Face Space 的 Runtime Secret 是兩個不同位置：前者的 `HF_TOKEN` 需有推送至 Space 的權限；後者的 `HF_TOKEN` 需有 **Inference Providers** 權限。
5. 使用者打開網頁即可操作，不會再看到 Token 輸入視窗。

## 技術

- 前端：HTML、CSS、原生 JavaScript
- 後端：FastAPI、Uvicorn
- AI：Hugging Face Inference Router
- 影像／文字模型：`google/gemma-4-31B-it:novita`
- 語音辨識：`openai/whisper-large-v3`

## 隱私與使用提醒

- Token 只由後端讀取環境變數 `HF_TOKEN`，不會傳到瀏覽器。
- 請避免上傳含有學生姓名、臉部、學號或其他可識別個人資料的內容。
- 錄音可能涉及學生或同仁個資，請先取得適當同意。
- 此 Space 若設為公開，任何人都可能呼叫分析 API，並消耗帳號的 Inference Providers 額度或費用；公開提供給學生前，請先評估使用範圍與成本。
- AI 產出可能有誤；作品評析與教學紀錄都應由教師核對，不應直接作為唯一評量依據。

## 原始專案

https://github.com/kiki190097/course-demo
