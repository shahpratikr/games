# Game Spec — Number Quest (Phase 1)

> Implements the Module Interface defined in `00-platform-contract.md`. Read that document first — this spec only covers what's specific to Number Quest.

## Concept
A tile-based grid adventure. The player character moves across a map toward a goal (e.g., a castle). Each step forward requires solving a math problem. Correct answer = move to next tile. Incorrect = stay on current tile, retry (or optionally skip after N failed attempts — see Open Decisions).

## Difficulty Content

**`content/early.json` (age 5 / "early" tier)** — counting and shape recognition:
```json
[
  { "id": "e001", "type": "count", "prompt": "How many apples?", "asset": "apples_3.png", "answerOptions": [2,3,4], "correct": 3 },
  { "id": "e002", "type": "shape", "prompt": "Which shape is a triangle?", "answerOptions": ["circle.png","triangle.png","square.png"], "correct": "triangle.png" }
]
```
Minimum 40 items. Types: counting objects (1-10), shape identification, simple "which group has more" comparisons.

**`content/mid.json` (age 7 / "mid" tier)** — addition, subtraction, simple word problems:
```json
[
  { "id": "m001", "type": "arithmetic", "prompt": "5 + 3 = ?", "answerOptions": [6,7,8], "correct": 8 },
  { "id": "m002", "type": "word_problem", "prompt": "Sam has 4 apples and finds 2 more. How many now?", "answerOptions": [5,6,7], "correct": 6 }
]
```
Minimum 40 items. Types: addition/subtraction within 20, simple word problems, basic comparisons (>, <, =).

Content schema is consistent across tiers (`id`, `type`, `prompt`, `answerOptions`, `correct`, optional `asset`) so the rendering/answer-checking code is tier-agnostic — only the JSON differs.

## Core Loop
1. Player sees the map (a simple grid path, not open world — a linear or lightly branching path is enough for v1).
2. Current tile shows a "locked" path forward with a question overlay.
3. Player selects an answer (tap/click one of the `answerOptions`).
4. Correct: brief positive feedback (visual + the character animates/moves forward one tile), progress reported via `POST /api/progress`.
5. Incorrect: brief gentle feedback ("try again!"), same question or a new question from the pool, character stays put. No harsh failure state — this is for a 5-year-old, errors should feel low-stakes.
6. Reaching the final tile = "Quest complete" screen with a simple celebration (confetti/stars), then a "play again" or "back to hub" option.

## Map / Level Structure
- v1: single linear path of ~10-15 tiles. Not procedurally generated — a fixed sequence is fine.
- `level_reached` in progress = furthest tile index reached this profile has achieved across sessions (persists, so a kid resuming doesn't restart from tile 1 — confirm with the open decision below whether resume-from-last-tile or restart-each-session is wanted).

## UI/Interaction Notes (age-appropriate)
- Large tap targets (this is for a 5- and 7-year-old, not adult fine motor skill — buttons should be big, well-spaced).
- No text-heavy instructions for the early tier — rely on visuals/icons; mid tier can have short text prompts since age 7 is reading.
- No countdown timers, no penalty beyond "try again" — keep stress low.
- Optional: simple sound effects for correct/incorrect (out of scope per platform contract unless you want to pull it in for this phase specifically — flag this to Claude Code explicitly if so).

## Acceptance Criteria (what "done" means for review)
- [ ] Both difficulty tiers playable end-to-end (select profile -> hub -> Number Quest -> complete the path -> back to hub)
- [ ] Content pool loaded via the shared `/api/games/number-quest/content/:tier` endpoint, not hardcoded in game JS
- [ ] Progress correctly written after every answer attempt (verify by checking the SQLite `progress` table mid-session, not just at game end)
- [ ] Tier is read from the active profile, not selectable inside the game itself
- [ ] Game cleans up properly on "back to hub" (no lingering timers/listeners — test by going back and forth between hub and game a few times)
- [ ] Played end-to-end by both kids at least once before marking phase 1 complete

## Open Decisions (resolve before/during build, not architecturally significant enough to block starting)
- Resume from last reached tile vs. restart path each session — recommend resume, but confirm it doesn't overcomplicate v1.
- Skip-after-N-failures — recommend yes (e.g., after 3 wrong attempts, allow skip) to avoid a frustrated 5-year-old getting stuck.
- Visual theme (fantasy/castle vs. space vs. jungle) — purely cosmetic, pick whatever's fastest to source simple assets for, or use basic geometric/colored placeholders for v1 and reskin later.
