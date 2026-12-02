import os
from pathlib import Path
from dotenv import load_dotenv
from openai import OpenAI



env_path = Path(__file__).resolve().parent / ".env"
if not env_path.is_file():
    raise RuntimeError(f".env nicht gefunden: {env_path}")

# Für diesen Test haben Werte aus der .env Vorrang.
load_dotenv(env_path, override=True)

def required(name):
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Umgebungsvariable fehlt oder ist leer: {name}")
    return value

def get_client():
    return OpenAI(
        api_key=required("AZURE_OPENAI_API_KEY"),
        base_url=required("AZURE_OPENAI_ENDPOINT"),
    )
def get_deployment(): 
    return required("AZURE_OPENAI_DEPLOYMENT")
