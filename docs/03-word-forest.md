# Game Spec — Word Forest (Phase 3)

> Implements the Module Interface defined in `00-platform-contract.md`. Read that document first — this spec only covers what's specific to Word Forest.

## Concept
A tile/path adventure (same family of mechanic as Number Quest) themed as a forest. The player collects letters/words to clear a path forward. Reuses the Number Quest tile-movement pattern with language content instead of math content — confirm with Claude Code that it should reference Number Quest's movement/tile-rendering code as a base rather than reimplementing from scratch, since the platform contract's content-pool pattern is designed exactly for this kind of reuse.

## Difficulty Content

**`content/early.json` (age 5)** — letter recognition, letter-to-picture matching:
```json
[
  { "id": "e001", "type": "letter_match", "prompt": "Which letter does this start with?", "asset": "apple.png", "answerOptions": ["A","B","C"], "correct": "A" },
  { "id": "e002", "type": "letter_id", "prompt": "Find the letter B", "answerOptions": ["D","B","P"], "correct": "B" }
]
```
Minimum 20 items. Types: letter-to-picture matching (first letter of a shown object), uppercase/lowercase matching, simple letter identification.

**`content/mid.json` (age 7)** — spelling, vocabulary/synonyms:
```json
[
  { "id": "m001", "type": "spelling", "prompt": "Spell: a furry pet that barks", "answerOptions": ["DOG","DGO","GOD"], "correct": "DOG" },
  { "id": "m002", "type": "synonym", "prompt": "Which word means 'happy'?", "answerOptions": ["sad","glad","mad"], "correct": "glad" }
]
```
Minimum 20 items. Types: simple spelling (3-5 letter words), synonym matching, basic vocabulary ("which word means...").

Schema fields: `id`, `type`, `prompt`, `answerOptions`, `correct`, optional `asset`. Same shape as Number Quest's content schema deliberately, to maximize code reuse on the rendering/answer-checking side.

## Core Loop
Identical structure to Number Quest:
1. Path of tiles through a forest-themed map.
2. Each tile forward requires answering a letter/word question correctly.
3. Correct = move forward + brief positive feedback; incorrect = stay, retry (or skip after N attempts, same as Number Quest's open decision).
4. Reaching the end = "cleared the forest" celebration screen.

## What's different from Number Quest
Only the theme (forest vs. castle path) and content domain (language vs. math). If build time is tight, this is the cheapest phase to build well, since the mechanic is proven from phase 1 — flag to Claude Code that it should explicitly reuse/extend the Number Quest movement and tile-rendering logic rather than duplicating it, ideally factoring the shared tile-path mechanic into a reusable component if it isn't already.

## UI/Interaction Notes
- Same large-tap-target, low-stress-failure approach as Number Quest.
- Early tier: rely on visuals (pictures for letter-matching) over text, since pre/early readers can't parse instructions.
- Mid tier: can include short text prompts.

## Acceptance Criteria
- [ ] Both difficulty tiers playable end-to-end
- [ ] Content loaded via `/api/games/word-forest/content/:tier`
- [ ] Progress written per the shared schema
- [ ] Confirm code reuse from Number Quest's tile/path mechanic (not a parallel reimplementation) — this is a review point, not just a functionality check
- [ ] Played end-to-end by both kids at least once

## Open Decisions
- Same resume/skip-after-N-failures decisions as Number Quest — keep consistent with whatever was decided in phase 1 unless there's a specific reason to diverge.
- Visual theme assets (forest/trees) — placeholder shapes acceptable for v1.
