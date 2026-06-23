# Review Checklist — Use After Each Phase

Use this after Claude Code finishes each phase, before starting the next. The goal isn't just "does it run" — it's "does this phase make the next phase easier, not harder." A phase that passes functionally but fails the extensibility checks below is a phase you'll regret by phase 3 or 4.

## 1. Functional — Does It Work
- [ ] App launches via `python app.py` with no manual setup steps beyond `pip install flask`, no internet calls, no missing dependencies
- [ ] Profile picker works, both profiles selectable
- [ ] Hub shows the game(s) built so far as tiles; other games (not yet built) either absent or clearly marked "coming soon" — not broken links
- [ ] Game is playable start to finish on both difficulty tiers
- [ ] "Back to hub" works and doesn't leave the game in a broken state if re-entered
- [ ] No console errors during normal play

## 1b. Python/Flask Specific
- [ ] No third-party Python packages used beyond `flask` — if Claude Code added SQLAlchemy, Pydantic, or any other package, question why and confirm it was necessary
- [ ] SQLite access is via Python's built-in `sqlite3` only — no ORM
- [ ] Content JSON files are read server-side in Flask routes, not fetched directly by the browser from the filesystem
- [ ] Flask `session` is used for active-profile tracking — no custom session table in SQLite

## 2. Architecture — Does It Generalize (the part most likely to be skipped)
- [ ] Difficulty content is loaded from the JSON content-pool files via the shared API endpoint — **not** hardcoded as JS objects/arrays inside game logic. Open the game's JS and confirm there's no embedded question/content data.
- [ ] Game logic branches on `difficulty_tier` string from the profile — **not** on raw age, and **not** by checking `if (profileId === 1)` or similar profile-specific hacks.
- [ ] Progress is written via the shared `POST /api/progress` endpoint — **not** via a game-specific table or direct SQLite write from a different code path.
- [ ] The game module follows the `init(profileId, difficultyTier, container)` / `onExit(callback)` interface — confirm by checking the hub's game-loading code, not just the game's own code.
- [ ] If this phase reused another game's mechanic (Word Forest reusing Number Quest's tile path; Mystery Solver reusing Sequence Sprint's Q&A pattern) — confirm it's actually reused/shared, not copy-pasted and forked. Copy-paste now means double the bugs to fix later.

## 3. Content Quality
- [ ] At least 20 content items per tier (or per the spec's minimum) — not a placeholder set of 3-4 that'll feel repetitive in real play
- [ ] Early-tier content is genuinely visual/low-text; mid-tier content is appropriately more text/reasoning-based — not the same content with cosmetic difficulty labels
- [ ] No content that assumes reading ability inappropriate for the tier (check early-tier prompts specifically — a 5-year-old can't read instructions)

## 4. Data Integrity
- [ ] Open the SQLite file directly (or via a quick query) mid-session and confirm `progress` rows update in real time, not just at game-end — this matters because kids will close the browser mid-game
- [ ] Confirm `profiles` and `progress` tables match the schema in the platform contract — no silent schema drift

## 5. Kid Playtest (the real test)
- [ ] Actually played by your 5-year-old, unassisted or lightly assisted — note where they got stuck or lost interest
- [ ] Actually played by your 7-year-old — same note
- [ ] Session length feels right (not so short it's unsatisfying, not so long it loses attention — use your judgment per game type)
- [ ] No moment where a wrong answer caused frustration/distress rather than a shrug-and-retry

## 6. Before Starting the Next Phase
- [ ] Any deviations from this phase's spec are written down (even briefly) so the next phase's spec can be adjusted if needed — don't let undocumented architecture decisions accumulate silently
- [ ] If anything in the platform contract turned out to be wrong or awkward (e.g., the content schema didn't fit cleanly), update `00-platform-contract.md` itself before continuing — don't let later phases inherit a known problem unaddressed
