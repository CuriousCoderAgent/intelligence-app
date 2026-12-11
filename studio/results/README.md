# Card studio results

Raw output of the Claude API runs, kept here so it does not expire with the GitHub download. Nothing in this folder is live.

- `pilot-1/`: the 24-card pilot of 6 December 2026 (text only; the drawings were not kept).
- `deck-1/`: the whole-deck run of 10 December 2026. 556 cards edited, each with a quiz question. 362 cards were not reached before the spending limit.

Each `cards/<id>.json` holds the card before and after, the verdict, the editor's reasons, the evidence for every new fact and the quiz. Apply approved cards with `node scripts/studio/apply.mjs studio/results/deck-1 <id> ...`.
