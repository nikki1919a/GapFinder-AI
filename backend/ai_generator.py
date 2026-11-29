
import os
import logging

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

logger = logging.getLogger(__name__)

API_KEY = os.getenv("GEMINI_API_KEY")

PRIMARY_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
FALLBACK_MODEL = os.getenv(
    "GEMINI_FALLBACK_MODEL",
    "gemini-3.1-flash-lite"
)

if not API_KEY:
    raise ValueError("GEMINI_API_KEY is missing")

# 20-second HTTP timeout
client = genai.Client(
    api_key=API_KEY,
    http_options=types.HttpOptions(
        timeout=20000
    )
)


def call_gemini(model: str, prompt: str) -> str:
    logger.info("Sending request to Gemini model: %s", model)

    response = client.models.generate_content(
        model=model,
        contents=prompt
    )

    answer = response.text

    if not answer or not answer.strip():
        raise RuntimeError("Empty response from Gemini")

    return answer.strip()


def is_temporary_error(error):
    current = error
    visited = set()

    while current and id(current) not in visited:
        visited.add(id(current))

        status_code = getattr(current, "status_code", None)
        if status_code is None:
            status_code = getattr(current, "code", None)

        if str(status_code) in {"503", "504", "429"}:
            return True

        temporary_errors = {
            "ReadError",
            "ConnectError",
            "TimeoutException",
            "ReadTimeout",
            "ConnectTimeout",
            "RemoteProtocolError",
            "PoolTimeout"
        }

        if type(current).__name__ in temporary_errors:
            return True

        current = current.__cause__ or current.__context__

    return False


def generate_answer(prompt: str) -> str:
    if not prompt or not prompt.strip():
        raise ValueError("Prompt cannot be empty.")

    try:
        logger.info("Trying primary model: %s", PRIMARY_MODEL)
        answer = call_gemini(PRIMARY_MODEL, prompt)
        logger.info("Primary model succeeded")
        return answer

    except Exception as primary_error:
        if not is_temporary_error(primary_error):
            logger.exception("Primary Gemini request failed")
            raise RuntimeError("Gemini API request failed.") from primary_error

        logger.warning(
            "Primary model failed temporarily: %s. Trying fallback.",
            type(primary_error).__name__
        )

    try:
        logger.info("Trying fallback model: %s", FALLBACK_MODEL)
        answer = call_gemini(FALLBACK_MODEL, prompt)
        logger.info("Fallback model succeeded")
        return answer

    except Exception as fallback_error:
        logger.exception("Fallback Gemini request failed")
        raise RuntimeError(
            "Both AI models are temporarily unavailable."
        ) from fallback_error
