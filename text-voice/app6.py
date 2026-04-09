import os
import json
import re
import random
from flask import Flask, render_template, jsonify, request, session
import google.generativeai as genai
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "mock_interview_secret_2024")

# ─────────────────────────────────────────────
# 🔑  Gemini setup
# ─────────────────────────────────────────────
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
gemini_model = None
if GEMINI_API_KEY:
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        gemini_model = genai.GenerativeModel("gemini-1.5-flash")
        print("✅  Gemini AI connected (gemini-1.5-flash)")
    except Exception as e:
        print(f"❌  Gemini init failed: {e}")
else:
    print("⚠️  No API key — local fallback active")

# ─────────────────────────────────────────────
# 📋  Question Bank
# ─────────────────────────────────────────────
QUESTION_BANK = [
    {"q": "Tell me about yourself.", "cat": "Behavioral",
     "tip": "Keep it 60-90 seconds. Cover: background → key skills → why you're here."},
    {"q": "What is your greatest strength?", "cat": "Behavioral",
     "tip": "Pick ONE strength and back it with a concrete example."},
    {"q": "What is your biggest weakness?", "cat": "Behavioral",
     "tip": "Name a real weakness, then explain what you're doing to improve."},
    {"q": "Describe a time you faced a challenge and how you handled it.", "cat": "Behavioral",
     "tip": "Use the STAR method: Situation, Task, Action, Result."},
    {"q": "Tell me about a time you worked in a team to achieve a goal.", "cat": "Behavioral",
     "tip": "Highlight your specific role and contribution, not just the team result."},
    {"q": "Explain a project you worked on and the technologies you used.", "cat": "Technical",
     "tip": "Structure: Problem → Approach → Tech stack → Outcome / metrics."},
    {"q": "How do you approach debugging a complex issue?", "cat": "Technical",
     "tip": "Describe your systematic process: reproduce → isolate → fix → verify."},
    {"q": "What programming languages are you most proficient in and why?", "cat": "Technical",
     "tip": "Don't just list languages — explain what you've built with them."},
    {"q": "Explain the concept of RESTful APIs and why they are important.", "cat": "Technical",
     "tip": "Use a concrete example of an API you've worked with or built."},
    {"q": "How do you ensure code quality in your projects?", "cat": "Technical",
     "tip": "Mention testing, code reviews, linting, CI/CD, documentation."},
    {"q": "If you disagree with your manager's decision, how would you handle it?", "cat": "Situational",
     "tip": "Show diplomacy: listen first, present data, accept the final decision."},
    {"q": "How would you handle a tight deadline with incomplete requirements?", "cat": "Situational",
     "tip": "Talk about prioritization, communication, and iterative delivery."},
    {"q": "What would you do if a teammate was not contributing to the project?", "cat": "Situational",
     "tip": "Show empathy first, then escalation only if needed."},
    {"q": "How would you prioritize multiple urgent tasks?", "cat": "Situational",
     "tip": "Mention frameworks: urgency vs. importance, stakeholder impact."},
    {"q": "Describe how you would onboard yourself into a new codebase.", "cat": "Situational",
     "tip": "Read docs → run the app → trace a request → ask questions."},
    {"q": "Why should we hire you?", "cat": "HR",
     "tip": "Connect YOUR skills directly to THEIR needs — don't be generic."},
    {"q": "Where do you see yourself in five years?", "cat": "HR",
     "tip": "Show ambition aligned with growth in their company/field."},
    {"q": "Why are you leaving your current role?", "cat": "HR",
     "tip": "Stay positive — focus on what you're moving toward, not away from."},
    {"q": "What motivates you to do your best work?", "cat": "HR",
     "tip": "Be genuine — connect it to the role you're applying for."},
    {"q": "How do you handle feedback and criticism?", "cat": "HR",
     "tip": "Give a real example where feedback helped you improve."},
    {"q": "Describe a project where you took the lead. What was the outcome?", "cat": "Leadership",
     "tip": "Focus on decisions YOU made and their impact on the team/product."},
    {"q": "How do you handle conflicts within your team?", "cat": "Leadership",
     "tip": "Show you address it directly, listen to both sides, find common ground."},
    {"q": "Tell me about a time you failed. What did you learn?", "cat": "Leadership",
     "tip": "Own the failure genuinely, then focus 70% on the lesson and growth."},
    {"q": "How do you stay updated with new technologies?", "cat": "Leadership",
     "tip": "Mention specific resources: blogs, courses, communities, side projects."},
    {"q": "What is the most innovative solution you have implemented?", "cat": "Leadership",
     "tip": "Describe the problem, why standard solutions did not work, and your creative approach."},
]

# ─────────────────────────────────────────────
# 🎯  Session helpers
# ─────────────────────────────────────────────
def get_session_questions():
    if "questions" not in session:
        by_cat = {}
        for q in QUESTION_BANK:
            by_cat.setdefault(q["cat"], []).append(q)
        selected = []
        for cat, qs in by_cat.items():
            selected.extend(random.sample(qs, min(2, len(qs))))
        random.shuffle(selected)
        session["questions"] = selected
        session["scores"] = []
        session["answers"] = []
    return session["questions"]

@app.route("/")
def home():
    session.clear()
    return render_template("index.html")

@app.route("/get_question/<int:index>")
def get_question(index):
    questions = get_session_questions()
    total = len(questions)
    if index < total:
        q = questions[index]
        return jsonify({"question": q["q"], "category": q["cat"],
                        "tip": q["tip"], "current": index + 1, "total": total})
    return jsonify({"question": "Interview completed", "current": total, "total": total})

# ─────────────────────────────────────────────
# 🧠  Gemini evaluation — clean, robust
# ─────────────────────────────────────────────
def call_gemini(question, answer, category):
    """Call Gemini and return parsed dict, or None on failure."""
    word_count = len(answer.split())
    excerpt    = answer[:600]

    # ── Plain text prompt – no f-string JSON template to avoid escape issues ──
    prompt = (
        "You are an expert interview coach. Evaluate this candidate's answer.\n\n"
        f"QUESTION ({category}): {question}\n\n"
        f"CANDIDATE ANSWER ({word_count} words): {excerpt}\n\n"
        "Return ONLY valid JSON (no markdown, no backticks, no explanation) with these exact keys:\n"
        "score (integer 0-10, be strict: short/vague=3-4, no example=max 6, good=7-8, excellent=9-10),\n"
        "feedback (2-3 sentences referencing specific words from their answer),\n"
        "strength (1 sentence quoting what they said well),\n"
        "improvement (1 sentence on the most critical gap in THIS answer),\n"
        "sample_line (1-2 sentences showing how to improve their specific answer),\n"
        "follow_up (1 sharp follow-up question based on what they said),\n"
        "tone (one word: Confident/Vague/Structured/Rambling/Nervous/Professional/Authentic),\n"
        "correct_answer (4-6 sentences: an ideal spoken answer to this exact question with a real example),\n"
        "missed (array of 2-3 strings: specific things absent from their answer vs the ideal)\n\n"
        "JSON only – start with { and end with }"
    )

    try:
        resp = gemini_model.generate_content(prompt)
        raw  = resp.text.strip()
        print(f"\n[GEMINI RAW] Q={question[:40]}...\n{raw[:300]}\n")

        # Extract JSON even if surrounded by extra text
        m = re.search(r'\{.*\}', raw, re.DOTALL)
        if not m:
            print("⚠️  No JSON braces found in Gemini response")
            return None
        data = json.loads(m.group())
        return data
    except json.JSONDecodeError as e:
        print(f"⚠️  JSON parse error: {e}\nRaw snippet: {raw[:200]}")
        return None
    except Exception as e:
        print(f"⚠️  Gemini call error: {e}")
        return None


def evaluate_with_gemini(question, answer, category):
    data = call_gemini(question, answer, category)
    if data is None:
        print("↩️  Falling back to local evaluator")
        result = evaluate_locally(question, answer)
        result["fallback"] = True
        return result

    # Normalise keys so frontend always gets consistent fields
    return {
        "score":          int(data.get("score", 5)),
        "max_score":      10,
        "ai_powered":     True,
        "category":       category,
        "feedback":       data.get("feedback", ""),
        "strengths":      [data.get("strength", "")] if data.get("strength") else [],
        "improvements":   [data.get("improvement", "")] if data.get("improvement") else [],
        "sample_line":    data.get("sample_line", ""),
        "follow_up":      data.get("follow_up", ""),
        "tone":           data.get("tone", ""),
        "correct_answer": data.get("correct_answer", ""),
        "what_you_missed":data.get("missed", []),
    }

# ─────────────────────────────────────────────
# 🧩  Local fallback (question-aware)
# ─────────────────────────────────────────────
def evaluate_locally(question, answer):
    words     = answer.split()
    word_count = len(words)
    lower     = answer.lower()
    q_lower   = question.lower()
    score = 0
    strengths, improvements = [], []

    # Length
    if word_count >= 50: score += 3; strengths.append("Well-detailed answer with good length")
    elif word_count >= 25: score += 2; strengths.append("Reasonable length")
    elif word_count >= 10: score += 1; improvements.append(f'For "{question[:50]}..." aim for at least 40 words')
    else: improvements.append("Too short — give a fuller response")

    # Question-specific keywords
    q_keywords = {
        "yourself":    ["background", "experience", "skills", "worked", "currently"],
        "strength":    ["strength", "good at", "excel", "ability", "example"],
        "weakness":    ["weakness", "working on", "improving", "learning", "challenge"],
        "challenge":   ["situation", "problem", "solved", "result", "overcome"],
        "team":        ["team", "collaborated", "together", "role", "contributed"],
        "project":     ["built", "developed", "technology", "stack", "outcome"],
        "debug":       ["reproduce", "isolate", "log", "trace", "fix"],
        "language":    ["python", "javascript", "java", "built", "used for"],
        "api":         ["endpoint", "rest", "http", "request", "json", "integration"],
        "quality":     ["test", "review", "lint", "ci", "documentation"],
        "disagree":    ["listen", "communicate", "data", "respect", "approach"],
        "deadline":    ["prioritize", "communic", "scope", "deliver", "milestone"],
        "teammate":    ["empathy", "talk", "support", "understand", "escalate"],
        "prioritize":  ["urgent", "important", "framework", "impact", "first"],
        "onboard":     ["read", "run", "ask", "understand", "explore"],
        "hire":        ["skills", "value", "contribute", "experience", "fit"],
        "five years":  ["grow", "lead", "learn", "career", "goal"],
        "leaving":     ["growth", "opportunity", "new", "learn", "forward"],
        "motivat":     ["passion", "impact", "challenge", "achieve", "driven"],
        "feedback":    ["listen", "improved", "example", "action", "changed"],
        "lead":        ["team", "decision", "outcome", "responsible", "result"],
        "conflict":    ["listen", "both sides", "resolve", "common", "solution"],
        "failed":      ["learned", "mistake", "improved", "changed", "lesson"],
        "updated":     ["blog", "course", "community", "practice", "read"],
        "innovative":  ["problem", "creative", "solution", "impact", "unique"],
    }
    matched_kw = []
    for kw, signals in q_keywords.items():
        if kw in q_lower:
            hits = [s for s in signals if s in lower]
            matched_kw = hits
            if len(hits) >= 3: score += 3; strengths.append(f"Strong answer covering key elements: {', '.join(hits[:2])}")
            elif len(hits) >= 1: score += 1; improvements.append(f'For this question, also mention: {", ".join([s for s in signals if s not in lower][:2])}')
            else: improvements.append(f'This question needs words like: {", ".join(signals[:3])}')
            break

    # Specificity
    if any(w in lower for w in ["%", "percent", "3 months", "team of", "reduced", "increased", "10x"]):
        score += 2; strengths.append("Good use of numbers/metrics")

    # Filler penalty
    fillers = lower.count("um") + lower.count("uh") + lower.count("like,")
    if fillers >= 3: score = max(0, score-1); improvements.append("Reduce filler words (um, uh, like)")

    score = min(10, score)
    if not strengths: strengths = ["You attempted the question"]
    if not improvements: improvements = ["Good structure — keep practicing specifics"]

    feedback = f'For "{question[:60]}...": {strengths[0]}. {improvements[0] if improvements else ""}'

    return {
        "score": score, "max_score": 10, "ai_powered": False,
        "feedback": feedback,
        "strengths": strengths, "improvements": improvements,
        "sample_line": "", "follow_up": "", "tone": "", "correct_answer": "", "what_you_missed": [],
    }

# ─────────────────────────────────────────────
# 🔌  Routes
# ─────────────────────────────────────────────
@app.route("/evaluate", methods=["POST"])
def evaluate():
    data     = request.json
    question = data.get("question", "")
    answer   = data.get("answer", "").strip()
    category = data.get("category", "General")

    if not answer or len(answer.split()) < 2:
        return jsonify({"score": 0, "max_score": 10,
                        "feedback": "No answer detected. Please speak clearly and try again.",
                        "strengths": [], "improvements": ["Provide a spoken answer"],
                        "correct_answer": "", "what_you_missed": []})

    result = evaluate_with_gemini(question, answer, category) if gemini_model \
             else evaluate_locally(question, answer)

    # Save to session
    scores  = session.get("scores", [])
    answers = session.get("answers", [])
    scores.append(result.get("score", 0))
    answers.append({
        "question": question, "category": category, "answer": answer,
        "score":    result.get("score", 0),
        "feedback": result.get("feedback", ""),
        "strength": result.get("strengths", [""])[0] if result.get("strengths") else "",
        "improvement": result.get("improvements", [""])[0] if result.get("improvements") else "",
        "sample_line":   result.get("sample_line", ""),
        "follow_up":     result.get("follow_up", ""),
        "tone":          result.get("tone", ""),
        "correct_answer":result.get("correct_answer", ""),
        "what_you_missed":result.get("what_you_missed", []),
    })
    session["scores"]  = scores
    session["answers"] = answers
    return jsonify(result)


@app.route("/summary")
def summary():
    scores  = session.get("scores", [])
    answers = session.get("answers", [])
    if not scores:
        return jsonify({"avg_score": 0, "total": 0, "answers": []})
    avg = round(sum(scores) / len(scores), 1)
    verdict = (
        "🌟 Outstanding — you are interview-ready!" if avg >= 8 else
        "👍 Good performance. Polish a few answers." if avg >= 6 else
        "📝 Average. Practice using the STAR method." if avg >= 4 else
        "💪 Needs work. Focus on specific examples."
    )
    return jsonify({"avg_score": avg, "max_score": 10,
                    "total_questions": len(scores), "verdict": verdict,
                    "scores": scores, "answers": answers})


if __name__ == "__main__":
    app.run(debug=True)