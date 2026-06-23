# Platform Contract — Kids Learning Hub

This document defines the shared architecture all 5 games must conform to. Every game spec references this document instead of redefining these structures. Claude Code should treat this as non-negotiable shared infrastructure — game-specific code lives in `/games/<game-name>/`, shared code lives in `/shared/` or `/server/`, and nothing in a game module should redefine what's specified here.

## Tech Stack
- **Backend**: Python 3.14 + Flask. Serves static frontend files and a local REST API.
- **Storage**: SQLite via Python's built-in `sqlite3` module (single local `.db` file, e.g. `data/app.db`). No external DB server, no ORM, no cloud service.
- **Frontend**: Vanilla JS + HTML5 Canvas, or Phaser.js for tile/sprite-based games (Number Quest, Word Forest). No heavy frontend framework (no React/Vue) required — single-page app with client-side view switching, no full page reloads between hub and games.
- **Dependencies**: `pip install flask` is the only required install. No other third-party Python packages.
- **Run command**: `python app.py` must launch the full app with zero external service dependencies (no API keys, no internet calls).
- **Project structure**:
```
app.py                  # Flask entry point, all routes
data/app.db             # SQLite file (auto-created on first run)
games/
  number-quest/
    content/
      early.json
      mid.json
  sequence-sprint/
    content/
      early.json
      mid.json
  ...
static/                 # All frontend JS/CSS/assets served by Flask
templates/
  index.html            # Single HTML shell, Flask serves this on /
```

## Profile System

**Schema** (`profiles` table):
```
id            INTEGER PRIMARY KEY
name          TEXT NOT NULL
age           INTEGER NOT NULL
difficulty_tier TEXT NOT NULL   -- "early" | "mid"  (age 5 -> early, age 7 -> mid, but stored explicitly, not derived from age at runtime)
created_at    TIMESTAMP
```

- Exactly 2 profiles configured at setup (your two kids), but the system must not hardcode a "2 profiles" limit — schema and API should support N profiles even though the UI currently only seeds 2.
- Profile picker is the app's entry screen. No PIN, no auth — single click/tap to select a profile and enter the hub.
- `difficulty_tier` is a flat string enum (`"early" | "mid"`, with room to add `"advanced"` later). Every game must read this field to select content — never branch game logic on raw `age`.

## Difficulty Tiering & Content Pools

This is the most important shared pattern. **Content must be data, not code.**

- Each game stores its content in a JSON file per tier: `/games/<game-name>/content/early.json`, `/games/<game-name>/content/mid.json`.
- Game logic is tier-agnostic: it loads whichever JSON file matches the active profile's `difficulty_tier` and runs the same code path regardless of tier.
- Content JSON schema is defined per-game (in each game's spec) but must always include enough items for the game to never feel repetitive in a single session (minimum ~20 question/puzzle items per tier, game-dependent).
- Adding a new difficulty tier later (e.g., `"advanced"` for a future older kid or school use) must require only a new JSON file — zero code changes to game logic.

## Progress Tracking

**Schema** (`progress` table):
```
id            INTEGER PRIMARY KEY
profile_id    INTEGER NOT NULL  (FK -> profiles.id)
game_id       TEXT NOT NULL     -- e.g. "number-quest", "word-forest"
attempts      INTEGER DEFAULT 0
correct       INTEGER DEFAULT 0
incorrect     INTEGER DEFAULT 0
level_reached INTEGER DEFAULT 0
last_played   TIMESTAMP
```

- One row per (profile_id, game_id) pair — updated, not appended, on each play session. (If you want full session history later, that's an additive `sessions` table, not a change to this one.)
- Every game must call the same shared progress API after each question/puzzle attempt and at session end — games do not write to SQLite directly; they call shared API endpoints.

## Shared REST API (Flask routes)

```
GET  /api/profiles                      -> list all profiles
POST /api/profiles/<int:id>/select      -> mark profile active in Flask session
GET  /api/profiles/<int:id>/progress    -> all progress rows for a profile
POST /api/progress                      -> body: { profile_id, game_id, correct: bool, level_reached? } -> upserts progress row
GET  /api/games/<game_id>/content/<tier>   -> reads and returns the JSON content file for that game+tier
```

Flask implementation notes:
- Use Flask's built-in `session` (server-side, cookie-backed) to track the active profile — no separate session table needed.
- All SQLite access via Python's built-in `sqlite3` — no SQLAlchemy, no third-party ORM.
- Content files read with `open()` + `json.load()` server-side; never expose raw filesystem paths to the client.
- Use `flask.jsonify()` for all API responses.
- Game frontend modules call these endpoints; they never read SQLite or content JSON files directly from the client in a way that bypasses this API.
- Keep the API surface this small. Do not add endpoints speculatively for features in "out of scope" below.

## Game Hub / Shell

- After profile selection, show a menu of game tiles (one per game, label + icon/illustration placeholder).
- Selecting a tile loads that game's module into the same shell (no full page reload) and passes the active profile's id + difficulty_tier into the game on init.
- A "back to hub" control must be present inside every game.
- Hub also displays a simple per-game progress indicator per profile (e.g., level reached, accuracy %) pulled from `/api/profiles/:id/progress`.

## Module Interface (every game must implement this shape)

Each game module, regardless of internal mechanics, must expose:
```
init(profileId, difficultyTier, container)   -- mounts the game into the DOM container
onExit(callback)                              -- called when player hits "back to hub"; game cleans up its own state/listeners
```

Internally each game is free to structure its own rendering/logic, but must:
1. Load its content pool via `GET /api/games/:gameId/content/:tier` on init.
2. Report each answer attempt via `POST /api/progress` immediately (not batched at game end) — if power is cut or browser closed mid-session, progress to that point should be saved.
3. Never read another game's content pool or progress rows.

## Out of Scope (all phases, unless explicitly revisited)
- Multi-user concurrent sessions (one active profile at a time is fine)
- Cloud sync / remote backup
- Authentication / PINs
- School/classroom multi-student dashboards (architecture should *not block* this later, per the profile schema note above, but do not build it now)
- Analytics beyond the `progress` table
- Sound/voice narration (can be a later enhancement; not a phase 1-5 requirement unless added explicitly)

## Build Order Across Phases
1. **Phase 1**: This shared contract (profile system, hub, SQLite schema, progress API, module interface) + Number Quest fully implemented and playable.
2. **Phase 2**: Sequence Sprint
3. **Phase 3**: Word Forest
4. **Phase 4**: Story Quiz Adventure
5. **Phase 5**: Mystery Solver

Each phase should be a separate Claude Code session/prompt, reviewed and played with actual kids before the next phase starts. Do not pre-build later phases' game modules during an earlier phase, even as stubs, unless explicitly asked.

## Setup Instructions (for Claude Code to include in the README)
```bash
# Install dependencies (one-time)
pip install flask

# Run the app
python app.py

# App opens at http://localhost:5000
```
SQLite database file is auto-created at `data/app.db` on first run — no migration step needed.
