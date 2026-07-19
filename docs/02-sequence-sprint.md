# Game Spec — Sequence Sprint (Phase 2)

> Implements the Module Interface defined in `00-platform-contract.md`. Read that document first — this spec only covers what's specific to Sequence Sprint.

## Concept
Fast, replayable pattern-recognition game. Player is shown a sequence with one item missing (or "what comes next") and must pick the correct continuation. Light timer for replay/arcade value, but kept gentle for the early tier (see UI notes).

## Difficulty Content

**`content/early.json` (age 5)** — shape/color sequences:
```json
[
  { "id": "e001", "type": "pattern", "sequence": ["red","blue","red","blue"], "answerOptions": ["red","green","blue"], "correct": "red" },
  { "id": "e002", "type": "pattern", "sequence": ["circle","circle","square","circle","circle"], "answerOptions": ["square","circle","triangle"], "correct": "square" }
]
```
Minimum 40 items. Patterns of length 3-5, simple AB/AAB repeating structures.

**`content/mid.json` (age 7)** — numeric and logic sequences:
```json
[
  { "id": "m001", "type": "pattern", "sequence": [2,4,6,8], "answerOptions": [9,10,11], "correct": 10 },
  { "id": "m002", "type": "odd_even", "sequence": [1,3,5], "answerOptions": [6,7,8], "correct": 7 }
]
```
Minimum 40 items. Includes simple arithmetic sequences (skip counting by 2/5/10), odd/even patterns, basic increasing/decreasing sequences.

Schema fields: `id`, `type`, `sequence` (array), `answerOptions`, `correct`. Tier-agnostic rendering — same component shows a sequence of items (text, number, or icon) and 3 answer choices regardless of tier.

## Core Loop
1. Player sees a sequence rendered as a horizontal row of tiles, with the last slot showing a "?".
2. 3 answer options shown below.
3. Player selects an answer.
4. Correct: positive feedback, score/streak increments, next sequence loads immediately (this is the "sprint" — fast pacing, not slow tile-by-tile movement like Number Quest).
5. Incorrect: gentle feedback, correct answer briefly shown, next sequence loads (don't force retry-until-correct here — unlike Number Quest, this game's value is pattern exposure across many examples, not mastery-gating progress).
6. Session ends after a fixed count (e.g., 10 sequences) or a timer (e.g., 60 seconds) — pick whichever is simpler to build for v1; recommend fixed count of 10 for v1 since timers add UI complexity (countdown display, pause handling) for marginal benefit at this age.

## Difference from Number Quest (why this isn't redundant)
Number Quest gates *progress* on correctness (mastery-oriented, slower pace, narrative wrapper). Sequence Sprint has no gating — it's volume/repetition-oriented, faster pace, score-based, no narrative wrapper. Confirm this distinction is preserved in implementation; if Claude Code starts building this as "Number Quest but with patterns," that's a sign the spec wasn't followed.

## UI/Interaction Notes
- Large tap targets, same as Number Quest.
- "Timer" if used should be visual and unthreatening (e.g., a filling bar, not a ticking countdown number) — avoid anxiety-inducing pressure for a 5-year-old. Recommend: no timer for early tier, optional light timer for mid tier only.
- End-of-session screen: simple score summary ("You got 8 out of 10!") with a "play again" / "back to hub" choice.

## Acceptance Criteria
- [ ] Both difficulty tiers playable end-to-end
- [ ] Content loaded via `/api/games/sequence-sprint/content/:tier`
- [ ] Progress (attempts/correct/incorrect) written after every answer, matching the shared schema
- [ ] Game pacing is noticeably faster/lighter than Number Quest (no movement animation gating, immediate next-question flow)
- [ ] Played end-to-end by both kids at least once

## Open Decisions
- Fixed-count session (recommended: 40 questions) vs. timer-based — pick fixed-count for v1 simplicity.
- Streak bonus / visual flourish for consecutive correct answers — nice-to-have, not required for v1 acceptance.
