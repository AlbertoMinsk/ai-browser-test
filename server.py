"""Lokaler FastAPI-Server. Start: python -m uvicorn server:app --reload"""
from contextlib import asynccontextmanager, ExitStack
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from openai import APIError, APIConnectionError, APITimeoutError, APIStatusError
from pydantic import BaseModel, Field, ConfigDict

from ai_client import get_client, get_deployment
from browser_tools import BrowserTools, respond_with_tools

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"
logger = logging.getLogger("chat.backend")
INSTRUCTIONS = (
    "Du bist ein hilfreicher Assistent. Antworte auf Deutsch, verständlich "
    "und präzise. Kennzeichne Unsicherheit und erfinde keine Fakten."
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ein Client für Verbindungen, aber kein globaler Gesprächskontext.
    # Die bestehende ai_client.py lädt weiterhin deine lokale .env.
    app.state.client = get_client()
    app.state.deployment = get_deployment()
    if not app.state.deployment:
        raise RuntimeError("Der Azure-Bereitstellungsname fehlt.")
    try:
        yield
    finally:
        app.state.client.close()


app = FastAPI(title="Mein AI-Chat", version="0.1.0", lifespan=lifespan,
              docs_url=None, redoc_url=None, openapi_url=None)
# Bewusst nur lokale Hosts. Vor produktivem Hosting gezielt anpassen.
app.add_middleware(TrustedHostMiddleware,
                   allowed_hosts=["127.0.0.1", "localhost", "[::1]", "testserver"])


@app.middleware("http")
async def local_security_headers(request: Request, call_next):
    # Browserseitige Cross-Site-POSTs abweisen. Kein CORS-Wildcard.
    if request.method == "POST":
        origin = request.headers.get("origin")
        expected = f"{request.url.scheme}://{request.url.netloc}"
        if origin is not None and origin != expected:
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": "Diese Herkunft ist nicht erlaubt."},
                                status_code=403)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self'; style-src 'self'; "
        "img-src 'self' data:; connect-src 'self'; font-src 'self'; "
        "frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    )
    return response


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    message: str = Field(min_length=1, max_length=12000)
    previous_response_id: str | None = Field(default=None, min_length=1, max_length=250)


class ChatResponse(BaseModel):
    text: str
    response_id: str


@app.get("/api/health")
def health():
    # Bestätigt nur, dass der Webserver läuft; kein kostenpflichtiger Modelltest.
    return {"status": "ok"}


@app.post("/api/chat", response_model=ChatResponse)
def chat(payload: ChatRequest, request: Request):
    # Synchroner OpenAI-Client: FastAPI führt dieses def im Threadpool aus.
    try:
        client = request.app.state.client.with_options(timeout=120.0, max_retries=0)
        with ExitStack() as stack:
            response = respond_with_tools(
                client, request.app.state.deployment, INSTRUCTIONS,
                payload.message, payload.previous_response_id, BrowserTools(stack),
            )
    except APITimeoutError:
        raise HTTPException(504, "Azure hat nicht rechtzeitig geantwortet. Bitte später erneut versuchen.") from None
    except APIConnectionError:
        raise HTTPException(502, "Azure ist nicht erreichbar. Netzwerk oder VPN prüfen.") from None
    except APIStatusError as exc:
        # Keine vollständigen Fehlerobjekte loggen: können vertrauliche Daten enthalten.
        logger.warning("Azure-Aufruf fehlgeschlagen: HTTP %s", exc.status_code)
        if exc.status_code == 429:
            raise HTTPException(429, "Azure meldet ein Nutzungs- oder Kontingentlimit. Bitte später erneut versuchen.") from None
        if exc.status_code == 400:
            raise HTTPException(400, "Azure konnte die Anfrage nicht verarbeiten. Eingabe prüfen oder einen neuen Chat starten.") from None
        if exc.status_code in (401, 403, 404):
            raise HTTPException(502, "Azure-Konfiguration, Netzwerkzugang oder Gesprächs-ID prüfen.") from None
        raise HTTPException(502, "Der Azure-Dienst meldet einen Fehler. Bitte später erneut versuchen.") from None
    except APIError:
        logger.warning("Azure-SDK-Fehler")
        raise HTTPException(502, "Der API-Aufruf ist fehlgeschlagen.") from None

    if not response.output_text or not response.output_text.strip():
        raise HTTPException(502, "Keine Textantwort erhalten. Bitte Eingabe prüfen oder einen neuen Chat starten.")
    return ChatResponse(text=response.output_text, response_id=response.id)


@app.get("/")
def index():
    return FileResponse(FRONTEND_DIR / "index.html")


# Nur frontend/ veröffentlichen, niemals den Projektordner mit .env!
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")
