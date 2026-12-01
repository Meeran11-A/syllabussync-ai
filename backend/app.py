import os
from dotenv import load_dotenv
from flask import Flask, jsonify, request, g
from flask_cors import CORS
load_dotenv()
from services import pdf, ai, scheduler

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024
CORS(app, origins=[os.getenv("CORS_ORIGIN", "http://localhost:5173")])

DEMO_AUTH = not os.path.exists(os.getenv("FIREBASE_CREDENTIALS", "serviceAccount.json"))
if not DEMO_AUTH:
    import firebase_admin
    from firebase_admin import auth, credentials
    firebase_admin.initialize_app(credentials.Certificate(os.getenv("FIREBASE_CREDENTIALS")))

@app.before_request
def verify():
    if request.method == "OPTIONS" or request.path == "/api/health": return
    if DEMO_AUTH: g.uid = "demo"; return  # local demo only: no Firebase credentials configured
    h = request.headers.get("Authorization", "")
    try: g.uid = auth.verify_id_token(h.removeprefix("Bearer "))["uid"]
    except Exception: return jsonify(error="Unauthorized"), 401

@app.get("/api/health")
def health():
    return jsonify(ok=True, gemini=bool(os.getenv("GEMINI_API_KEY")), demoAuth=DEMO_AUTH)

@app.post("/api/syllabus/analyze")
def analyze():
    f = request.files.get("file")
    if not f or not f.filename.lower().endswith(".pdf"): return jsonify(error="Please upload a PDF file."), 400
    data = f.read()
    if not data.startswith(b"%PDF"): return jsonify(error="File is not a valid PDF."), 400
    try:
        result, demo = ai.analyze(pdf.extract_text(data))
    except pdf.ScannedPdfError as e: return jsonify(error=str(e), code="OCR_REQUIRED"), 422
    except ValueError as e: return jsonify(error=str(e)), 422
    except Exception: return jsonify(error="AI analysis failed. Please try again."), 502
    return jsonify(data=result, demo=demo)

def _prefs(p):
    for k in ("daily_hours", "start_time", "end_time", "days", "session_minutes", "break_minutes"):
        if k not in p: raise ValueError(f"Missing {k}")
    if p["start_time"] >= p["end_time"]: raise ValueError("Start time must be before end time")
    return p

@app.post("/api/timetable/generate")
def generate():
    b = request.get_json(force=True)
    try: return jsonify(scheduler.generate(b["topics"], _prefs(b["prefs"]), b["examDate"]))
    except (ValueError, KeyError) as e: return jsonify(error=str(e)), 400

@app.post("/api/timetable/reschedule")
def reschedule():
    b = request.get_json(force=True)
    try: return jsonify(scheduler.reschedule(b["missed"], b["existing"], _prefs(b["prefs"]), b["examDate"]))
    except (ValueError, KeyError) as e: return jsonify(error=str(e)), 400

if __name__ == "__main__": app.run(port=5000, debug=True)
