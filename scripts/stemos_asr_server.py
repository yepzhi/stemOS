"""
stemOS Local ASR Microservice (CPU / RAM only, 0 VRAM)
Uses faster-whisper (int8 quantized on CPU) to transcribe student speaking clips.
"""

import os

# Force CPU-only execution before importing ctranslate2/faster_whisper so VRAM is never touched.
os.environ["CUDA_VISIBLE_DEVICES"] = ""
os.environ["HIP_VISIBLE_DEVICES"] = ""
os.environ["ROCR_VISIBLE_DEVICES"] = ""
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("OMP_NUM_THREADS", "6")
os.environ.setdefault("CT2_USE_EXPERIMENTAL_PACKED_GEMM", "1")

import re
import subprocess
import tempfile
import time
import wave
from typing import Optional

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel

ASR_MODEL_NAME = os.environ.get("STEMOS_ASR_MODEL", "base.en")
MAX_AUDIO_BYTES = 3 * 1024 * 1024  # 3 MB limit per clip
CPU_THREADS = int(os.environ.get("STEMOS_ASR_THREADS", "6"))
NUM_WORKERS = int(os.environ.get("STEMOS_ASR_WORKERS", "2"))

app = FastAPI(title="stemOS Local ASR Service", version="1.0.0")

ALLOWED_ORIGINS = [
    "https://stemos.org",
    "https://www.stemos.org",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
)

_model: Optional[WhisperModel] = None


def get_model() -> WhisperModel:
    global _model
    if _model is None:
        _model = WhisperModel(
            ASR_MODEL_NAME,
            device="cpu",
            compute_type="int8",
            cpu_threads=CPU_THREADS,
            num_workers=NUM_WORKERS,
        )
    return _model


@app.on_event("startup")
def _warmup_model() -> None:
    get_model()


@app.get("/health")
def health():
    return {
        "status": "ok",
        "engine": "faster-whisper",
        "model": ASR_MODEL_NAME,
        "device": "cpu",
        "computeType": "int8",
        "loaded": _model is not None,
    }


def _normalize_to_wav(src_path: str, dst_path: str) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        src_path,
        "-ar",
        "16000",
        "-ac",
        "1",
        "-c:a",
        "pcm_s16le",
        "-f",
        "wav",
        dst_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {proc.stderr.strip() or proc.returncode}")


def _load_wav_float32(wav_path: str) -> np.ndarray:
    with wave.open(wav_path, "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    return np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0


async def _handle_transcribe(
    upload: Optional[UploadFile],
    language: str = "en",
):
    if upload is None:
        raise HTTPException(status_code=400, detail="Missing audio file")

    raw_bytes = await upload.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty audio payload")
    if len(raw_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio file exceeds 3 MB limit")

    t0 = time.perf_counter()
    safe_ext = re.sub(r"[^a-zA-Z0-9.]", "", os.path.splitext(upload.filename or "clip.webm")[1]) or ".webm"
    src_path = None
    wav_path = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=safe_ext) as src_f:
            src_f.write(raw_bytes)
            src_path = src_f.name

        wav_path = src_path + ".wav"
        _normalize_to_wav(src_path, wav_path)
        audio_np = _load_wav_float32(wav_path)

        model = get_model()
        segments_iter, info = model.transcribe(
            audio_np,
            language=(language or "en")[:5],
            task="transcribe",
            beam_size=1,
            best_of=1,
            word_timestamps=True,
            vad_filter=True,
            condition_on_previous_text=False,
        )

        transcript_parts = []
        words_out = []
        logprobs = []

        for seg in segments_iter:
            txt = (seg.text or "").strip()
            if txt:
                transcript_parts.append(txt)
            if seg.avg_logprob is not None:
                logprobs.append(float(seg.avg_logprob))
            if getattr(seg, "words", None):
                for w in seg.words:
                    words_out.append({
                        "word": (w.word or "").strip(),
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                        "probability": round(float(getattr(w, "probability", 0.0) or 0.0), 3),
                    })

        transcript = re.sub(r"\s+", " ", " ".join(transcript_parts)).strip()
        duration_sec = round(float(getattr(info, "duration", 0.0) or 0.0), 3)
        avg_logprob = round(sum(logprobs) / len(logprobs), 4) if logprobs else None
        latency_ms = int((time.perf_counter() - t0) * 1000)

        return {
            "ok": True,
            "transcript": transcript,
            "language": getattr(info, "language", "en") or "en",
            "durationSec": duration_sec,
            "avgLogprob": avg_logprob,
            "words": words_out,
            "model": ASR_MODEL_NAME,
            "device": "cpu",
            "computeType": "int8",
            "latencyMs": latency_ms,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"ASR transcription error: {exc}")
    finally:
        for p in (src_path, wav_path):
            if p and os.path.exists(p):
                try:
                    os.remove(p)
                except OSError:
                    pass


@app.post("/api/asr/transcribe")
async def transcribe_api(
    file: Optional[UploadFile] = File(default=None),
    audio: Optional[UploadFile] = File(default=None),
    language: str = Form(default="en"),
):
    return await _handle_transcribe(file or audio, language=language)


@app.post("/v1/audio/transcriptions")
async def transcribe_openai_compat(
    file: Optional[UploadFile] = File(default=None),
    audio: Optional[UploadFile] = File(default=None),
    language: str = Form(default="en"),
):
    return await _handle_transcribe(file or audio, language=language)
