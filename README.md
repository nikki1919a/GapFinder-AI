"# GapFinder-AI" 
download file create a .env in main directory 

GEMINI_API_KEY=******** you api key
GEMINI_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODEL=gemini-3.1-flash-lite

run cd C:\Users\NANI\GapFinderAI

venv\Scripts\activate

uvicorn backend.main:app --reload in one command prompt


open second and run cd frontend 
npm run dev
