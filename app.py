import json
import os
import sqlite3
from datetime import datetime

from flask import Flask, jsonify, render_template, request, session

app = Flask(__name__)
app.secret_key = "kids-learning-hub-local-secret-2024"

DB_PATH = os.path.join(os.path.dirname(__file__), "data", "app.db")
GAMES_DIR = os.path.join(os.path.dirname(__file__), "games")


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = get_db()
    cursor = conn.cursor()

    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS profiles (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            age INTEGER NOT NULL,
            difficulty_tier TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS progress (
            id INTEGER PRIMARY KEY,
            profile_id INTEGER NOT NULL,
            game_id TEXT NOT NULL,
            attempts INTEGER DEFAULT 0,
            correct INTEGER DEFAULT 0,
            incorrect INTEGER DEFAULT 0,
            level_reached INTEGER DEFAULT 0,
            last_played TIMESTAMP,
            UNIQUE(profile_id, game_id)
        );
    """)

    conn.commit()
    conn.close()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/profiles", methods=["GET", "POST"])
def profiles_endpoint():
    if request.method == "POST":
        return create_profile()
    return get_profiles()


def create_profile():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No JSON body"}), 400
    name = (data.get("name") or "").strip()
    age = data.get("age")
    difficulty_tier = data.get("difficulty_tier")
    if not name:
        return jsonify({"error": "name is required"}), 400
    if age is None or not isinstance(age, int) or age < 1 or age > 18:
        return jsonify({"error": "age must be an integer 1–18"}), 400
    if difficulty_tier not in ("early", "mid"):
        return jsonify({"error": "difficulty_tier must be 'early' or 'mid'"}), 400
    conn = get_db()
    cursor = conn.execute(
        "INSERT INTO profiles (name, age, difficulty_tier) VALUES (?, ?, ?)",
        (name, age, difficulty_tier),
    )
    new_id = cursor.lastrowid
    conn.commit()
    row = conn.execute("SELECT * FROM profiles WHERE id = ?", (new_id,)).fetchone()
    conn.close()
    return jsonify(dict(row)), 201


def get_profiles():
    conn = get_db()
    rows = conn.execute("SELECT * FROM profiles ORDER BY id").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route("/api/profiles/<int:profile_id>/select", methods=["POST"])
def select_profile(profile_id):
    conn = get_db()
    row = conn.execute("SELECT * FROM profiles WHERE id = ?", (profile_id,)).fetchone()
    conn.close()
    if row is None:
        return jsonify({"error": "Profile not found"}), 404
    session["active_profile_id"] = profile_id
    return jsonify(dict(row))


@app.route("/api/profiles/<int:profile_id>", methods=["DELETE"])
def delete_profile(profile_id):
    conn = get_db()
    row = conn.execute("SELECT * FROM profiles WHERE id = ?", (profile_id,)).fetchone()
    if row is None:
        conn.close()
        return jsonify({"error": "Profile not found"}), 404
    conn.execute("DELETE FROM progress WHERE profile_id = ?", (profile_id,))
    conn.execute("DELETE FROM profiles WHERE id = ?", (profile_id,))
    conn.commit()
    conn.close()
    if session.get("active_profile_id") == profile_id:
        session.pop("active_profile_id", None)
    return jsonify({"ok": True})


@app.route("/api/profiles/<int:profile_id>/progress", methods=["GET"])
def get_profile_progress(profile_id):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM progress WHERE profile_id = ?", (profile_id,)
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route("/api/progress", methods=["POST"])
def post_progress():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No JSON body"}), 400

    profile_id = data.get("profile_id")
    game_id = data.get("game_id")
    correct = data.get("correct", False)
    level_reached = data.get("level_reached")

    if profile_id is None or game_id is None:
        return jsonify({"error": "profile_id and game_id are required"}), 400

    now = datetime.utcnow().isoformat()
    conn = get_db()

    conn.execute(
        """
        INSERT INTO progress (profile_id, game_id, attempts, correct, incorrect, level_reached, last_played)
        VALUES (?, ?, 1, ?, ?, ?, ?)
        ON CONFLICT(profile_id, game_id) DO UPDATE SET
            attempts = attempts + 1,
            correct = correct + excluded.correct,
            incorrect = incorrect + excluded.incorrect,
            level_reached = MAX(level_reached, excluded.level_reached),
            last_played = excluded.last_played
        """,
        (
            profile_id,
            game_id,
            1 if correct else 0,
            0 if correct else 1,
            level_reached if level_reached is not None else 0,
            now,
        ),
    )
    conn.commit()

    row = conn.execute(
        "SELECT * FROM progress WHERE profile_id = ? AND game_id = ?",
        (profile_id, game_id),
    ).fetchone()
    conn.close()
    return jsonify(dict(row))


@app.route("/api/progress/session", methods=["POST"])
def post_progress_session():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No JSON body"}), 400

    profile_id = data.get("profile_id")
    game_id = data.get("game_id")
    correct = data.get("correct")
    total = data.get("total")
    level_reached = data.get("level_reached", 0)

    if profile_id is None or game_id is None or correct is None or total is None:
        return jsonify({"error": "profile_id, game_id, correct and total are required"}), 400

    now = datetime.utcnow().isoformat()
    conn = get_db()
    conn.execute(
        """
        INSERT INTO progress (profile_id, game_id, attempts, correct, incorrect, level_reached, last_played)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(profile_id, game_id) DO UPDATE SET
            attempts = excluded.attempts,
            correct = excluded.correct,
            incorrect = excluded.incorrect,
            level_reached = excluded.level_reached,
            last_played = excluded.last_played
        """,
        (profile_id, game_id, total, correct, total - correct, level_reached, now),
    )
    conn.commit()

    row = conn.execute(
        "SELECT * FROM progress WHERE profile_id = ? AND game_id = ?",
        (profile_id, game_id),
    ).fetchone()
    conn.close()
    return jsonify(dict(row))


@app.route("/api/progress/reset", methods=["POST"])
def reset_progress():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No JSON body"}), 400
    profile_id = data.get("profile_id")
    game_id = data.get("game_id")
    if profile_id is None or game_id is None:
        return jsonify({"error": "profile_id and game_id are required"}), 400
    now = datetime.utcnow().isoformat()
    conn = get_db()
    conn.execute(
        """
        INSERT INTO progress (profile_id, game_id, attempts, correct, incorrect, level_reached, last_played)
        VALUES (?, ?, 0, 0, 0, 0, ?)
        ON CONFLICT(profile_id, game_id) DO UPDATE SET
            attempts = 0, correct = 0, incorrect = 0, level_reached = 0, last_played = excluded.last_played
        """,
        (profile_id, game_id, now),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/games/<game_id>/content/<tier>", methods=["GET"])
def get_game_content(game_id, tier):
    content_path = os.path.join(GAMES_DIR, game_id, "content", f"{tier}.json")
    if not os.path.isfile(content_path):
        return jsonify({"error": "Content not found"}), 404
    with open(content_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return jsonify(data)


if __name__ == "__main__":
    init_db()
    app.run(debug=True, host="0.0.0.0", port=5000)
