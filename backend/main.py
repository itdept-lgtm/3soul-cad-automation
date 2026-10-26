import asyncio
import base64
import logging
import os
import warnings
from io import BytesIO
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict, Field


LOGGER = logging.getLogger(__name__)
PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")

MAX_IMAGE_SIZE = 15 * 1024 * 1024
MAX_IMAGE_PIXELS = 20_000_000
SUPPORTED_IMAGES = {
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image")
GoldPurity = Literal["9K", "10K", "11K", "14K", "15K", "17K", "18K", "19K", "21K", "22K", "24K"]


class StoneGroup(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=60)
    shape: str = Field(min_length=1, max_length=40)
    quantity: int | None = Field(ge=0)
    size_mm: float | None = Field(ge=0)
    total_carat: float | None = Field(ge=0)
    setting_type: str | None = Field(max_length=40)
    confidence: Literal["high", "medium", "low"]
    notes: str = Field(max_length=300)


class JewelleryAnalysis(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: Literal["Ring", "Necklace", "Earrings", "Bracelet", "Pendant", "Other"]
    subcategory: str | None = Field(max_length=60)
    metal: Literal["Gold", "Platinum", "Silver", "Unknown"]
    metal_color: Literal["Yellow", "White", "Rose", "Two-tone", "Unknown"]
    metal_purity: GoldPurity | None
    setting_type: Literal["Prong", "Bezel", "Pavé", "Channel", "Other"] | None
    stone_groups: list[StoneGroup] = Field(max_length=30)
    confidence: Literal["high", "medium", "low"]
    observations: str = Field(max_length=800)


class CadView(BaseModel):
    name: Literal["overall", "front", "left", "right", "top"]
    label: str
    mime_type: Literal["image/jpeg"]
    image_base64: str


class CadViewsResponse(BaseModel):
    views: list[CadView]


def gemini_schema(model: type[BaseModel]) -> dict:
    """Return a JSON schema using only fields supported by Gemini."""
    schema = model.model_json_schema()

    def strip_unsupported(value):
        if isinstance(value, dict):
            return {
                key: strip_unsupported(item)
                for key, item in value.items()
                if key != "additionalProperties"
            }
        if isinstance(value, list):
            return [strip_unsupported(item) for item in value]
        return value

    return strip_unsupported(schema)


app = FastAPI(title="3Soul Jewellery Image Analysis", version="1.0.0")

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "UI_ORIGINS",
        "http://127.0.0.1:8000,http://localhost:8000,http://127.0.0.1:8765,http://localhost:8765",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
async def health() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "gemini_api_key_configured": bool(os.getenv("GEMINI_API_KEY")),
        "model": MODEL,
    }


@app.post("/api/analyze", response_model=JewelleryAnalysis)
async def analyze_upload(request: Request) -> JewelleryAnalysis:
    image_bytes, content_type = await read_validated_image(request)
    return await analyze_image(image_bytes, content_type)


@app.post("/api/cad-views", response_model=CadViewsResponse)
async def generate_cad_views(request: Request) -> CadViewsResponse:
    image_bytes, content_type = await read_validated_image(request)
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini is not configured. Set GEMINI_API_KEY in the project .env file and restart the server.",
        )

    client = genai.Client(api_key=api_key)
    try:
        results = await asyncio.gather(*[
            generate_cad_view(client, image_bytes, content_type, view)
            for view in CAD_VIEWS
        ])
    except Exception as error:
        LOGGER.exception("Gemini image generation failed")
        raise HTTPException(
            status_code=502,
            detail="Gemini could not generate all concept views. Check the Gemini key, model access, and billing.",
        ) from error

    return CadViewsResponse(views=results)


async def read_validated_image(request: Request) -> tuple[bytes, str]:
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if content_type not in SUPPORTED_IMAGES:
        raise HTTPException(status_code=415, detail="Choose a JPG, PNG, or WEBP image.")

    image_buffer = bytearray()
    async for chunk in request.stream():
        if len(image_buffer) + len(chunk) > MAX_IMAGE_SIZE:
            raise HTTPException(status_code=413, detail="Image exceeds the 15 MB upload limit.")
        image_buffer.extend(chunk)
    image_bytes = bytes(image_buffer)
    if not image_bytes:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(image_bytes)) as decoded_image:
                if decoded_image.format != SUPPORTED_IMAGES[content_type]:
                    raise HTTPException(
                        status_code=415,
                        detail="The image contents do not match the selected file type.",
                    )
                if decoded_image.width * decoded_image.height > MAX_IMAGE_PIXELS:
                    raise HTTPException(status_code=413, detail="Image dimensions are too large.")
                decoded_image.verify()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, Image.DecompressionBombWarning) as error:
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid supported image.") from error
    return image_bytes, content_type


CAD_VIEWS = (
    ("overall", "Overall / three-quarter", "a three-quarter overall product view"),
    ("front", "Front", "a straight-on front view"),
    ("left", "Left side", "a left-side profile view"),
    ("right", "Right side", "a right-side profile view"),
    ("top", "Top", "an overhead top view"),
)


async def generate_cad_view(
    client: genai.Client,
    image_bytes: bytes,
    content_type: str,
    view: tuple[str, str, str],
) -> CadView:
    name, label, angle_description = view
    prompt = (
        "Create one photorealistic jewellery design concept image by editing the supplied reference. "
        f"Show the same single piece from {angle_description}. Match the visible design, metal colour, "
        "stone layout, stone shapes, and overall proportions as closely as possible to the reference. "
        "For details hidden by this angle, make only a conservative plausible continuation and do not "
        "add prominent new stones or decorative elements. This is a visual design concept, not a measured "
        "technical drawing. Show the complete jewellery piece centred on a clean, light neutral studio "
        "background with soft consistent lighting. Return one image only: no collage, multiple panels, "
        "labels, text, watermark, hands, packaging, or extra jewellery."
    )
    response = await asyncio.to_thread(
        client.models.generate_content,
        model=IMAGE_MODEL,
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=content_type),
            prompt,
        ],
        config=types.GenerateContentConfig(response_modalities=["TEXT", "IMAGE"]),
    )
    image_part = next(
        (
            part
            for candidate in (response.candidates or [])
            for part in (candidate.content.parts or [])
            if getattr(part, "inline_data", None) and part.inline_data.data
        ),
        None,
    )
    if image_part is None:
        raise HTTPException(status_code=502, detail=f"Gemini returned no image for the {label} view.")
    return CadView(
        name=name,
        label=label,
        mime_type="image/jpeg",
        image_base64=base64.b64encode(image_part.inline_data.data).decode("ascii"),
    )


async def analyze_image(image_bytes: bytes, content_type: str) -> JewelleryAnalysis:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini is not configured. Set GEMINI_API_KEY in the project .env file and restart the server.",
        )

    system_prompt = (
        "You assist jewellery staff by describing only what is visibly supported by the supplied image. "
        "Return separate stone groups when visible, such as centre, halo/surrounding, and shoulder stones. "
        "Counts, dimensions, carat estimates, and setting types are approximate; use null when not reasonably "
        "visible, and lower confidence where uncertain. Never infer metal purity from colour or appearance; "
        "set metal_purity to null unless an explicit purity hallmark is legible and matches one of "
        "9K, 10K, 11K, 14K, 15K, 17K, 18K, 19K, 21K, 22K, or 24K. Do not claim a diamond is "
        "lab-grown or natural from an image. Identify coloured gemstones separately in observations rather "
        "than counting them as diamond groups. Do not invent invisible design details."
    )
    try:
        client = genai.Client(api_key=api_key)
        response = await asyncio.to_thread(
            client.models.generate_content,
            model=MODEL,
            contents=[
                system_prompt,
                types.Part.from_bytes(data=image_bytes, mime_type=content_type),
                "Analyze this jewellery image for staff review.",
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=gemini_schema(JewelleryAnalysis),
            ),
        )
        parsed = JewelleryAnalysis.model_validate_json(response.text)
    except Exception as error:
        LOGGER.exception("Gemini image analysis request failed")
        diagnostic = str(error).replace(api_key, "[redacted]")[:500]
        raise HTTPException(
            status_code=502,
            detail=(
                "Gemini image analysis failed. Check the Gemini API key, model access, network connection, "
                f"and billing. Provider detail: {diagnostic}"
            ),
        ) from error

    return parsed


@app.get("/", include_in_schema=False)
async def index() -> FileResponse:
    return FileResponse(PROJECT_ROOT / "index.html")


for directory in ("assets", "css", "js"):
    app.mount(f"/{directory}", StaticFiles(directory=PROJECT_ROOT / directory), name=directory)
