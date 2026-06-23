# Kids Learning Hub

A local kids learning game app with a jungle theme. Phase 1 ships **Number Quest**, a tile-based math adventure for ages 5–7.

## Setup

```bash
# Install dependencies (one-time)
pip install flask

# Run the app
python app.py

# App opens at http://localhost:5000
```

The SQLite database is auto-created at `data/app.db` on first run — no migration step needed.

## Profiles

Two profiles are seeded automatically on first run:

| Name | Age | Tier  | Content focus              |
|------|-----|-------|----------------------------|
| Ayla |  5  | early | Counting, shapes, more/less |
| Mila |  7  | mid   | Arithmetic, word problems   |

## Project Structure

```
app.py                        Flask entry point — all routes + DB init
data/app.db                   SQLite (auto-created)
games/
  number-quest/
    content/
      early.json              25 questions for age 5 tier
      mid.json                25 questions for age 7 tier
static/
  style.css                   Jungle-themed CSS
  hub.js                      Profile picker + game hub logic
  games/
    number-quest.js           Number Quest game module
templates/
  index.html                  Single HTML shell
```

## REST API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/profiles` | List all profiles |
| POST | `/api/profiles/<id>/select` | Activate a profile in session |
| GET | `/api/profiles/<id>/progress` | All progress rows for a profile |
| POST | `/api/progress` | Upsert a progress record |
| GET | `/api/games/<game_id>/content/<tier>` | Return content JSON for a game tier |

## Adding More Games (future phases)

1. Add `games/<game-name>/content/early.json` and `mid.json`
2. Add `static/games/<game-name>.js` implementing `init(profileId, difficultyTier, container)` and `onExit(callback)`
3. Add a game tile entry in `hub.js` `games` array
4. Add the `<script>` tag in `templates/index.html`
