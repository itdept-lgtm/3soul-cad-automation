import asyncio
import os
from io import BytesIO
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from PIL import Image

from backend.main import (
    CAD_VIEWS,
    MAX_IMAGE_SIZE,
    JewelleryAnalysis,
    analyze_image,
    app,
)


client = TestClient(app)


def png_bytes() -> bytes:
    image = Image.new("RGB", (32, 32), "white")
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def sample_analysis() -> JewelleryAnalysis:
    return JewelleryAnalysis(
        category="Ring",
        subcategory="Halo",
        metal="Gold",
        metal_color="Yellow",
        metal_purity=None,
        setting_type="Prong",
        stone_groups=[
            {
                "name": "Centre",
                "shape": "Round",
                "quantity": 1,
                "size_mm": 6.5,
                "total_carat": None,
                "setting_type": "Prong",
                "confidence": "medium",
                "notes": "Approximate visual estimate.",
            }
        ],
        confidence="medium",
        observations="Purity and diamond origin cannot be confirmed visually.",
    )


class TestAnalysisApi(unittest.TestCase):
    def test_health_reports_configuration_without_disclosing_key(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-secret"}):
            response = client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["gemini_api_key_configured"])
        self.assertNotIn("test-secret", response.text)

    def test_missing_api_key_returns_actionable_error(self):
        with patch.dict(os.environ):
            os.environ.pop("GEMINI_API_KEY", None)
            response = client.post(
                "/api/analyze",
                content=png_bytes(),
                headers={"Content-Type": "image/png"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertIn("GEMINI_API_KEY", response.json()["detail"])

    def test_rejects_wrong_content_type(self):
        response = client.post(
            "/api/analyze",
            content=b"not an image",
            headers={"Content-Type": "text/plain"},
        )

        self.assertEqual(response.status_code, 415)

    def test_rejects_oversized_upload(self):
        response = client.post(
            "/api/analyze",
            content=b"x" * (MAX_IMAGE_SIZE + 1),
            headers={"Content-Type": "image/png"},
        )

        self.assertEqual(response.status_code, 413)

    def test_rejects_invalid_image_bytes(self):
        response = client.post(
            "/api/analyze",
            content=b"not a png",
            headers={"Content-Type": "image/png"},
        )

        self.assertEqual(response.status_code, 400)

    def test_valid_upload_returns_structured_analysis_without_gemini_call(self):
        with patch("backend.main.analyze_image", new=AsyncMock(return_value=sample_analysis())) as mocked:
            response = client.post(
                "/api/analyze",
                content=png_bytes(),
                headers={"Content-Type": "image/png"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["stone_groups"][0]["name"], "Centre")
        self.assertIsNone(response.json()["metal_purity"])
        mocked.assert_awaited_once()

    def test_gemini_call_uses_image_input_and_structured_schema(self):
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = SimpleNamespace(
            text=sample_analysis().model_dump_json()
        )

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-secret"}):
            with patch("backend.main.genai.Client", return_value=mock_client):
                result = asyncio.run(analyze_image(b"image-bytes", "image/png"))

        self.assertEqual(result.category, "Ring")
        mock_client.models.generate_content.assert_called_once()
        call = mock_client.models.generate_content.call_args.kwargs
        self.assertEqual(call["model"], "gemini-3.8-flash")
        self.assertEqual(call["config"].response_mime_type, "application/json")

    def test_rejects_image_content_type_mismatch(self):
        response = client.post(
            "/api/analyze",
            content=png_bytes(),
            headers={"Content-Type": "image/jpeg"},
        )

        self.assertEqual(response.status_code, 415)

    def test_cad_views_requires_api_key(self):
        with patch.dict(os.environ):
            os.environ.pop("GEMINI_API_KEY", None)
            response = client.post(
                "/api/cad-views",
                content=png_bytes(),
                headers={"Content-Type": "image/png"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertIn("GEMINI_API_KEY", response.json()["detail"])

    def test_cad_views_return_five_editable_view_images(self):
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = SimpleNamespace(
            candidates=[SimpleNamespace(content=SimpleNamespace(parts=[SimpleNamespace(
                inline_data=SimpleNamespace(data=b"encoded-jpeg")
            )]))]
        )

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-secret"}):
            with patch("backend.main.genai.Client", return_value=mock_client):
                response = client.post(
                    "/api/cad-views",
                    content=png_bytes(),
                    headers={"Content-Type": "image/png"},
                )

        self.assertEqual(response.status_code, 200)
        views = response.json()["views"]
        self.assertEqual([view["name"] for view in views], [view[0] for view in CAD_VIEWS])
        self.assertTrue(all(view["mime_type"] == "image/jpeg" for view in views))
        self.assertTrue(all(view["image_base64"] == "ZW5jb2RlZC1qcGVn" for view in views))
        self.assertEqual(mock_client.models.generate_content.call_count, 5)
        self.assertEqual(
            mock_client.models.generate_content.call_args_list[0].kwargs["model"],
            "gemini-3.1-flash-image",
        )
