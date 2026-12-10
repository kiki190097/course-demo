---
title: AI 教育小幫手｜Gemma 多模態分析
emoji: 🎨
colorFrom: yellow
colorTo: orange
sdk: static
pinned: false
short_description: 學生美術作品形成性回饋與教師語音教學紀錄
---

# AI 教育小幫手

以原本的 Gemma 多模態分析助手為基礎，保留影像分析與語音轉文字／摘要能力，新增兩項教育情境功能。

## 功能

1. **學生美術作品評析**
   - 上傳作品照片，預覽影像。
   - 選擇國小年級與評析重點。
   - 由 Gemma 觀察構圖、色彩、造形／創意、材料與技法。
   - 產出具體肯定、適齡鼓勵語句與教師引導問題。
   - 不提供分數或排名，定位為形成性評量參考。

2. **教師語音教學紀錄**
   - 上傳音訊，由 Whisper `openai/whisper-large-v3` 產生逐字稿。
   - 由 Gemma 整理教學反思、課堂觀察、會議紀錄或一般摘要。
   - 輸出逐字稿與整理結果，可複製文字。

## 使用方式

1. 將 `index.html`、`style.css`、`script.js` 與本 README 放在同一個資料夾。
2. 以 Hugging Face Spaces 的 Static SDK 部署。
3. 首次分析時輸入 Hugging Face Token；Token 儲存在目前瀏覽器的 `localStorage`。
4. 選擇美術作品評析或教師語音紀錄，依畫面提示上傳檔案。

## 參考的 GitHub Skills

本專案的介面與檢查流程參考以下 Skills 的工作方法（Skills 是提供給 AI 程式代理閱讀的工作指引，不是直接載入網頁的 JavaScript 套件）：

1. [frontend-design｜Anthropic Skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design)：先依教育使用情境規劃視覺方向、色彩、版面與互動，再實作；本專案保留暖陽色系，重新安排雙功能入口、表單與結果區。
2. [web-design-guidelines｜Vercel Agent Skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines)：檢視響應式版面、鍵盤焦點、表單標籤、文字可讀性與減少動態效果；本專案加入窄螢幕版面、focus-visible 樣式與 reduced-motion 支援。
3. [webapp-testing｜Anthropic Skills](https://github.com/anthropics/skills/tree/main/skills/webapp-testing)：作為後續以 Playwright 檢查互動流程、瀏覽器錯誤與截圖的測試參考。本次僅完成 JavaScript 語法檢查，尚未完成瀏覽器端與真實 API 的端對端測試。

## 技術

- HTML、CSS、原生 JavaScript
- Hugging Face Inference Router
- `google/gemma-4-31B-it:novita`
- `openai/whisper-large-v3`

## 隱私與使用提醒

- 不要將 Hugging Face Token 寫入程式碼、公開截圖或提交到 GitHub。
- 請避免上傳含有學生姓名、臉部、學號或其他可識別個人資料的內容。
- 錄音可能涉及學生或同仁個資，請先取得適當同意。
- AI 產出可能有誤；美術作品評析與教學紀錄都應由教師核對，不應直接作為唯一評量依據。

## 原始專案

https://github.com/kiki190097/course-demo
