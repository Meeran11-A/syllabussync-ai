import json, os, re
PROMPT = """Extract the structure of this academic syllabus. Return ONLY valid JSON:
{"subjects":[{"subject_name":str,"units":[{"unit_number":int,"unit_title":str,"topics":[{"topic_name":str,"subtopics":[str]}]}]}]}
Rules: use ONLY content present in the text, keep original terminology, never invent topics.

SYLLABUS:
"""
DEMO = {"subjects": [{"subject_name": "Demo: Mathematics", "units": [
    {"unit_number": 1, "unit_title": "Calculus", "topics": [
        {"topic_name": "Limits", "subtopics": []}, {"topic_name": "Derivatives", "subtopics": []}]},
    {"unit_number": 2, "unit_title": "Algebra", "topics": [
        {"topic_name": "Matrices", "subtopics": []}, {"topic_name": "Determinants", "subtopics": []}]}]}]}

def validate(d):
    if not isinstance(d, dict) or not isinstance(d.get("subjects"), list) or not d["subjects"]:
        raise ValueError("AI response missing 'subjects'")
    out = []
    for s in d["subjects"]:
        units = []
        for i, u in enumerate(s.get("units", [])):
            topics = [{"topic_name": str(t["topic_name"]).strip(),
                       "subtopics": [str(x) for x in t.get("subtopics", [])]}
                      for t in u.get("topics", []) if isinstance(t, dict) and t.get("topic_name")]
            if topics:
                units.append({"unit_number": int(u.get("unit_number", i + 1)),
                              "unit_title": str(u.get("unit_title", "")), "topics": topics})
        if s.get("subject_name") and units:
            out.append({"subject_name": str(s["subject_name"]), "units": units})
    if not out: raise ValueError("No valid subjects found in AI response")
    return {"subjects": out}

def analyze(text):
    key = os.getenv("GEMINI_API_KEY")
    if not key: return validate(DEMO), True
    import google.generativeai as genai
    genai.configure(api_key=key)
    model = genai.GenerativeModel(os.getenv("GEMINI_MODEL", "gemini-1.5-flash"),
        generation_config={"response_mime_type": "application/json", "temperature": 0.1})
    raw = model.generate_content(PROMPT + text[:60000]).text
    raw = re.sub(r"^```(?:json)?|```$", "", raw.strip(), flags=re.M).strip()
    return validate(json.loads(raw)), False
