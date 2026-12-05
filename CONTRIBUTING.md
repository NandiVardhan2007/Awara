# Contributing to Awara

## Prerequisites
- **Python 3.12+** (with `backend\.venv` configured)
- **Node.js 20+** & `npm` (for `waha/` WhatsApp gateway and `frontend/`)
- **Flutter SDK** + Android SDK (for `mobile/` builds)
- **ffmpeg** in `PATH` (for `.ogg` Opus voice conversion)

---

## Development Workflow

1. **Backend (`backend/`)**:
   - Run tests before and after changes:
     ```powershell
     cd backend
     .\.venv\Scripts\python.exe -m pytest -v
     ```
   - Never hardcode API keys or tokens; use `Settings` in `backend/app/config.py` backed by `.env`.

2. **Frontend (`frontend/`)**:
   - Verify TypeScript & production build:
     ```powershell
     cd frontend
     npm run build
     ```

3. **Android App (`mobile/`)**:
   - Run widget tests and build release APK:
     ```powershell
     cd mobile
     flutter test
     flutter build apk --release
     ```
