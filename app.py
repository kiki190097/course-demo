import base64
import os
from typing import Any

import httpx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

HF_TOKEN = os.getenv("HF_TOKEN", "").strip()
CHAT_MODEL = "google/gemma-4-31B-it:novita"
ASR_MODEL = "openai/whisper-large-v3"
CHAT_URL = "https://router.huggingface.co/v1/chat/completions"
ASR_URL = f"https://router.huggingface.co/hf-inference/models/{ASR_MODEL}"
MAX_AUDIO_BYTES = 25 * 1024 * 1024
MAX_IMAGE_BYTES = 12 * 1024 * 1024

app = FastAPI(title="AI 教育小幫手", docs_url=None, redoc_url=None)


def auth_headers() -> dict[str, str]:
    if not HF_TOKEN:
        raise HTTPException(
            status_code=503,
            detail="AI 服務尚未完成管理者設定，請稍後再試。",
        )
    return {"Authorization": f"Bearer {HF_TOKEN}"}


async def call_gemma(messages: list[dict[str, Any]]) -> str:
    headers = auth_headers()
    headers["Content-Type"] = "application/json"
    payload = {
        "model": CHAT_MODEL,
        "messages": messages,
        "max_tokens": 900,
    }
    async with httpx.AsyncClient(timeout=180) as client:
        try:
            response = await client.post(CHAT_URL, headers=headers, json=payload)
            response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            detail = "Gemma 模型服務暫時無法處理請求。"
            try:
                body = exc.response.json()
                error = body.get("error", detail)
                detail = error.get("message", detail) if isinstance(error, dict) else str(error)
            except Exception:
                pass
            raise HTTPException(status_code=502, detail=detail[:400]) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=502,
                detail="目前無法連線至 Gemma 模型服務，請稍後再試。",
            ) from exc

    data = response.json()
    choices = data.get("choices") or []
    if not choices:
        raise HTTPException(status_code=502, detail="Gemma 沒有回傳分析內容。")
    return (choices[0].get("message", {}).get("content") or "").strip()


@app.get("/api/health")
async def health():
    # Do not reveal the token itself; only report whether configuration exists.
    return {"ok": True, "token_configured": bool(HF_TOKEN)}


@app.get("/")
async def index():
    return FileResponse("index.html")


@app.get("/style.css")
async def stylesheet():
    return FileResponse("style.css", media_type="text/css")


@app.get("/script.js")
async def javascript():
    return FileResponse("script.js", media_type="application/javascript")


@app.post("/api/analyze-art")
async def analyze_art(
    grade: str = Form(...),
    focus: str = Form(...),
    extra: str = Form(""),
    image: UploadFile = File(...),
):
    headers = auth_headers()
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="請上傳有效的圖片檔案。")

    raw_image = await image.read()
    if not raw_image or len(raw_image) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="圖片不可為空，且大小不可超過 12 MB。")

    mime = image.content_type
    if mime not in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
        mime = "image/jpeg"
    image_data = base64.b64encode(raw_image).decode("ascii")

    instruction = f"""你是一位具備國小藝術教育專業的形成性評量助教。請以繁體中文分析這件{grade}學生的美術作品。{focus}。
請依下列架構回覆：
一、作品觀察：先客觀描述畫面中看得到的內容，不要臆測學生背景或創作動機。
二、值得肯定的地方：指出 2 至 3 個具體可見的優點，避免空泛稱讚。
三、藝術表現分析：分別觀察構圖、色彩、造形／創意、材料與技法；看不出來的項目請註明無法判斷。
四、給學生的鼓勵：用符合其年齡、溫暖且具體的語氣，提供 2 句可以直接對學生說的回饋。
五、教師引導建議：提出 1 至 2 個開放式提問或下一步創作建議。
重要原則：不打分數、不排名、不以成人審美定論；尊重多元表達，避免把 AI 推測當成事實。"""
    if extra.strip():
        instruction += f"\n教師補充的課程目標：{extra.strip()}"

    result = await call_gemma([{
        "role": "user",
        "content": [
            {"type": "text", "text": instruction},
            {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{image_data}"}},
        ],
    }])
    return {"result": result}


@app.post("/api/analyze-voice")
async def analyze_voice(
    mode: str = Form(...),
    extra: str = Form(""),
    audio: UploadFile = File(...),
):
    headers = auth_headers()
    raw_audio = await audio.read()
    if not raw_audio or len(raw_audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=400, detail="音檔不可為空，且大小不可超過 25 MB。")

    # Preserve the original browser implementation's JSON/base64 request format.
    payload = {
        "inputs": base64.b64encode(raw_audio).decode("ascii"),
        "parameters": {"return_timestamps": False},
    }
    headers["Content-Type"] = "application/json"
    async with httpx.AsyncClient(timeout=180) as client:
        try:
            response = await client.post(ASR_URL, headers=headers, json=payload)
            response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            raise HTTPException(
                status_code=502,
                detail="Whisper 語音轉錄服務暫時無法使用，請稍後再試。",
            ) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=502,
                detail="目前無法連線至 Whisper 語音服務。",
            ) from exc

    data = response.json()
    transcript = ""
    if isinstance(data, str):
        transcript = data
    elif isinstance(data, dict):
        transcript = data.get("text", "")
        if not transcript and isinstance(data.get("chunks"), list):
            transcript = " ".join(chunk.get("text", "") for chunk in data["chunks"])
    elif isinstance(data, list) and data and isinstance(data[0], dict):
        transcript = data[0].get("text", "")
    transcript = transcript.strip()
    if not transcript:
        raise HTTPException(
            status_code=502,
            detail="Whisper 未回傳文字，請確認音檔是否包含清晰語音。",
        )

    instructions = {
        "teacher": "請整理成「教師教學反思紀錄」，包含：1. 本次教學重點 2. 教學順利之處 3. 遇到的困難或學生反應 4. 可調整之處 5. 下一步行動。請區分逐字稿明確提到的內容與你的整理推論。",
        "lesson": "請整理成「課堂觀察與學生學習紀錄」，包含：1. 課堂活動流程 2. 學生參與與反應 3. 學習表現或困難 4. 教師支持策略 5. 後續教學建議。不要推測學生未被提及的個人特質。",
        "meeting": "請整理成「會議／行政工作紀錄」，包含：1. 討論主題 2. 重要決議 3. 待辦事項（負責人與期限若逐字稿有提及才列出）4. 尚待確認事項。",
        "general": "請用繁體中文整理：1. 重點摘要 2. 主要主題 3. 重要資訊 4. 行動項目。",
    }
    instruction = instructions.get(mode, instructions["general"])
    instruction += "\n請使用清楚的小標題與條列，內容以逐字稿為依據，不要自行補造細節。"
    if extra.strip():
        instruction += f"\n補充需求：{extra.strip()}"

    analysis = await call_gemma([{
        "role": "user",
        "content": f"{instruction}\n\n【逐字稿】\n{transcript}",
    }])
    return {"transcript": transcript, "analysis": analysis}
