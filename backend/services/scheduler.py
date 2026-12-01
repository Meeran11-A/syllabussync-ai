from datetime import date, datetime, timedelta

def _m(t): h, m = t.split(":"); return int(h) * 60 + int(m)
def _t(x): return f"{x // 60:02d}:{x % 60:02d}"

def free_slots(prefs, existing, from_date, exam_date):
    """Yield (date, start_min, end_min); respects daily hours, breaks, existing non-missed sessions."""
    session, brk = int(prefs["session_minutes"]), int(prefs["break_minutes"])
    start, end = _m(prefs["start_time"]), _m(prefs["end_time"])
    cap = int(float(prefs["daily_hours"]) * 60)
    d = from_date
    while d < exam_date:
        if d.weekday() in prefs["days"]:
            busy = sorted((_m(s["startTime"]), _m(s["endTime"])) for s in existing
                          if s["date"] == d.isoformat() and s.get("status") != "missed")
            used = sum(b - a for a, b in busy)
            cur = start
            while cur + session <= end and used + session <= cap:
                if any(cur < b + brk and cur + session > a - brk for a, b in busy):
                    cur += 5; continue
                yield d, cur, cur + session
                busy.append((cur, cur + session)); busy.sort()
                used += session; cur += session + brk
        d += timedelta(days=1)

def generate(topics, prefs, exam_date, today=None):
    today = today or date.today()
    exam = date.fromisoformat(exam_date)
    slots = free_slots(prefs, [], today, exam)
    sessions, left = [], []
    for t in topics:
        s = next(slots, None)
        if not s: left.append(t); continue
        d, a, b = s
        sessions.append({"topicId": t["id"], "subject": t["subject"], "unit": t["unit"], "topic": t["name"],
                         "date": d.isoformat(), "startTime": _t(a), "endTime": _t(b),
                         "duration": b - a, "status": "pending"})
    warn = None
    if left:
        warn = (f"Not enough time: {len(left)} of {len(topics)} topics could not be scheduled before the exam. "
                "Add study days, increase daily hours, or reduce the topic list.")
    return {"sessions": sessions, "unscheduled": [t["id"] for t in left], "warning": warn}

def reschedule(missed, existing, prefs, exam_date, today=None):
    """Propose new slots for missed sessions; completed sessions are never touched."""
    today = today or date.today()
    exam = date.fromisoformat(exam_date)
    busy = [s for s in existing if s.get("status") == "pending"]
    start = today if datetime.now().strftime("%H:%M") < prefs["end_time"] else today + timedelta(days=1)
    slots = free_slots(prefs, busy, start, exam)
    proposals, failed = [], []
    for m in missed:
        s = next(slots, None)
        if not s: failed.append(m["id"]); continue
        d, a, b = s
        proposals.append({"sessionId": m["id"], "date": d.isoformat(), "startTime": _t(a), "endTime": _t(b)})
    warn = None
    if failed:
        warn = (f"Only {len(proposals)} of {len(missed)} missed sessions fit before the exam. "
                "Consider extending daily hours or adding study days.")
    return {"proposals": proposals, "unplaceable": failed, "warning": warn}
