# Game Spec — Story Quiz Adventure (Phase 4)

> Implements the Module Interface defined in `00-platform-contract.md`. Read that document first — this spec only covers what's specific to Story Quiz Adventure.

## Concept
A branching narrative. The player reads (or has read aloud via on-screen text) a short story segment, then answers a question to choose the next branch. Unlike the tile-path games, progress is driven by narrative choice, not a single "correct answer to advance" gate — both correct and incorrect responses can lead somewhere, though correct answers should lead toward better/more rewarding branches.

## Difficulty Content

This game's content is structurally different from the others — it's a branching tree, not a flat list. Recommend modeling each story as its own JSON file (not a single "tier" pool), with multiple stories available per tier.

**`content/early.json` (age 5)** — picture-based simple choices, very short text:
```json
{
  "stories": [
    {
      "id": "story_e001",
      "title": "The Lost Puppy",
      "nodes": {
        "start": {
          "text": "A puppy is lost in the park. What should we do?",
          "asset": "puppy_park.png",
          "choices": [
            { "label": "Look near the trees", "icon": "trees.png", "next": "trees_node", "isGoodChoice": true },
            { "label": "Look near the pond", "icon": "pond.png", "next": "pond_node", "isGoodChoice": false }
          ]
        },
        "trees_node": { "text": "You found the puppy! It was hiding behind a tree.", "asset": "puppy_found.png", "choices": [], "ending": true },
        "pond_node": { "text": "No puppy here. Let's check the trees instead!", "asset": "pond_empty.png", "choices": [ { "label": "Check the trees", "icon": "trees.png", "next": "trees_node", "isGoodChoice": true } ] }
      }
    }
  ]
}
```

**`content/mid.json` (age 7)** — more text, comprehension/vocabulary-based choices:
Same `nodes`/`choices` structure, but `text` fields are longer (2-4 sentences), and choices may require basic reading comprehension or vocabulary recall rather than purely visual/picture cues.

Minimum 3-5 distinct stories per tier for replay variety; each story should have at least one branch point with a "better" and "worse" (not necessarily "fail") path, converging or ending appropriately.

## Core Loop
1. Player picks a story from a simple story-select screen (or starts the next unplayed one automatically — pick whichever is simpler for v1).
2. Story node text/image displayed.
3. Player selects a choice.
4. App navigates to the `next` node referenced by that choice.
5. Reaching a node with `"ending": true` (or empty `choices`) ends the story with a small recap/celebration screen.
6. Each choice made is reported via `POST /api/progress` (treat each choice as an "attempt," with `correct` mapped from `isGoodChoice` — confirm this mapping is reasonable for the shared schema, since "good choice" isn't strictly right/wrong the way arithmetic is; flag this nuance to Claude Code explicitly).

## UI/Interaction Notes
- This game is the most reading-dependent of the five — early tier must lean almost entirely on pictures/icons for choices, with text read aloud conceptually (no audio required per platform contract's out-of-scope list, but large readable text matters since you or the 5-year-old will likely read it together).
- Keep story segments short — a handful of sentences per node, not paragraphs. Attention span at this age is short.
- No "wrong answer = stuck" — every choice should lead somewhere, even if it's a slightly longer path back to a good ending. This game is about narrative engagement, not strict gating.

## Acceptance Criteria
- [ ] Both difficulty tiers playable end-to-end, at least one full story per tier
- [ ] Content loaded via `/api/games/story-quiz-adventure/content/:tier`
- [ ] Branching logic correctly navigates between nodes based on choice
- [ ] Progress reporting handles the "good choice vs correct answer" nuance sensibly (reviewed, not just functional)
- [ ] Played end-to-end by both kids at least once

## Open Decisions
- Story selection: manual picker vs. auto-sequence — recommend manual picker once there are 3+ stories, but a single default story is fine to start with for v1 if time-constrained.
- Whether "bad" choices should be able to lead to genuine narrative dead-ends (requiring restart) or always loop back toward an ending — recommend always-recoverable for this age group, no dead-ends.
