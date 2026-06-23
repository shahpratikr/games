# Game Spec — Mystery Solver (Phase 5)

> Implements the Module Interface defined in `00-platform-contract.md`. Read that document first — this spec only covers what's specific to Mystery Solver.

## Concept
A short detective-style puzzle narrative. The player collects "clues" by solving puzzles, progressing through a brief mystery toward a final "who/what/where" reveal. Structurally a hybrid: branching-narrative wrapper (like Story Quiz Adventure) around discrete puzzle-solving steps (like Sequence Sprint/Number Quest), so this should be built last — it benefits from patterns proven in earlier phases.

## Difficulty Content

**`content/early.json` (age 5)** — pattern/shape matching framed as clue-finding:
```json
{
  "mysteries": [
    {
      "id": "mystery_e001",
      "title": "Who Took the Cookies?",
      "clues": [
        { "id": "clue1", "type": "shape_match", "prompt": "This footprint matches which shape?", "answerOptions": ["paw.png","boot.png","paw.png"], "correct": "paw.png" },
        { "id": "clue2", "type": "pattern", "prompt": "Find the pattern that matches the crumb trail", "answerOptions": ["dots.png","stripes.png","dots.png"], "correct": "dots.png" }
      ],
      "reveal": { "text": "It was the dog! Case solved.", "asset": "dog_reveal.png" }
    }
  ]
}
```

**`content/mid.json` (age 7)** — logic riddles, simple deduction:
```json
{
  "mysteries": [
    {
      "id": "mystery_m001",
      "title": "The Missing Library Book",
      "clues": [
        { "id": "clue1", "type": "riddle", "prompt": "I have pages but cannot read. What am I?", "answerOptions": ["a book","a clock","a door"], "correct": "a book" },
        { "id": "clue2", "type": "deduction", "prompt": "Three kids were in the library. Only one wore a red hat. The clue says 'red hat.' Who is it?", "answerOptions": ["Mia","Sam","Leo"], "correct": "Mia" }
      ],
      "reveal": { "text": "Mia borrowed the book and forgot to return it!", "asset": "reveal.png" }
    }
  ]
}
```

Minimum 3-5 mysteries per tier, each with 3-5 clues, for replay variety.

## Core Loop
1. Player selects (or auto-starts) a mystery; sees a short setup ("Someone took the cookies! Let's find clues.").
2. Player solves each clue puzzle in sequence (similar interaction pattern to Sequence Sprint's question/answer, but framed narratively as clue-finding rather than scored sprint).
3. Each solved clue is "collected" (visual inventory of found clues, simple and satisfying — e.g., clue icons filling up a small panel).
4. After all clues solved, reveal screen shows the answer/resolution.
5. Incorrect clue attempts: gentle retry, same as other games — no hard fail state, consistent with the rest of the platform's low-stress-error philosophy.

## Why this is last
This game reuses patterns from three other games: branching/narrative structure (Story Quiz Adventure), discrete puzzle-answering (Sequence Sprint), and a clear linear progression with a reveal (similar shape to Number Quest's "reach the goal"). Building it last means Claude Code can reuse proven components rather than inventing new patterns — flag this explicitly when starting phase 5 so existing code gets reused, not duplicated.

## UI/Interaction Notes
- "Clue collected" panel/inventory should feel rewarding — small icon additions, maybe a short animation — since the payoff here is more about the investigative feeling than the puzzle itself.
- Early tier clues lean fully visual; mid tier can include short text riddles.
- Reveal screen is the emotional payoff — make sure it's clear and satisfying (simple illustration + 1-2 sentence resolution), not anticlimactic.

## Acceptance Criteria
- [ ] Both difficulty tiers playable end-to-end, at least one full mystery per tier
- [ ] Content loaded via `/api/games/mystery-solver/content/:tier`
- [ ] Clue-solving reuses existing answer/feedback components from earlier phases where reasonable (review point)
- [ ] Reveal screen displays correctly after all clues solved
- [ ] Progress written per the shared schema (clue attempts = attempts, consistent with how other games report)
- [ ] Played end-to-end by both kids at least once

## Open Decisions
- Mystery selection: manual picker vs. sequential — same recommendation as Story Quiz Adventure (manual once 3+ exist).
- Whether clue order is fixed or player can attempt them in any order — recommend fixed order for v1 (simpler to build, and matches a "follow the trail" narrative feel for this age group).
