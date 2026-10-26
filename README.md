# 3Soul CAD Studio

This project currently provides Gemini-backed jewellery image analysis,
AI-generated overall/front/left/right/top concept images, editable staff review,
and a manual lab-grown estimate. The generated angle images are visual concepts
extrapolated from one photograph. They are not a rotatable 3D model, precise
measurements, editable CAD geometry, or manufacturing files. STEP/STL exports
are not implemented.

## Start the application on Windows

From the project folder, create and activate a virtual environment, then install
the Python dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Create a local API configuration file and add the key on your own computer (do
not put it in browser JavaScript or commit it):

```powershell
Copy-Item .env.example .env
notepad .env
```

Set `GEMINI_API_KEY` in `.env`, save it, and start the app:

```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The health endpoint at
`/api/health` confirms whether a key is configured without revealing it.

The uploaded image is size/type validated, held in memory, sent to the configured
Gemini model, and not saved by this application. After analysis, the app makes
five image-edit API calls to create the angle views. Image generation uses
additional API credits and may require model access. Gemini processes images
according to the account and API terms configured for the project. The views are approximate; the AI may invent details on
surfaces hidden in the original photo. Staff must verify all details. The model
must not infer metal purity or whether a diamond is lab-grown from appearance.
Only staff-entered rates are used in the lab-grown estimate. Before estimating,
staff must confirm that every included diamond group is lab-grown and natural
stones are excluded.

The current login is a demo UI, not authentication. The server binds to the
local computer only by default. Do not expose it to a company network or the
internet until real staff authentication and access controls are implemented.

## Test

Install test dependencies and run the backend tests:

```powershell
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
```
