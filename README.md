# TierStats

The Tank Trouble 1v1 leaderboard. Every recorded duel, one transparent rating.

**Live site:** https://stats4tanks.github.io/

## What is TierStats?

TierStats is a competitive leaderboard for Tank Trouble 1v1 players. Each match
is recorded, rated and published in one place.

- Dynamic Glicko ratings, recalculated after every recorded match
- Complete match archive with head-to-head records
- Player profiles, rating history and rank movement
- Cards, player comparison and analytics
- 1v1 availability, challenges and tournament tools
- Public method and rules pages that explain every ranking decision

## Ratings

The visible rating is the Glicko rating minus an uncertainty adjustment:

`visible rating = Glicko - 0.5 x RD`

RD is the rating deviation, a measure of how uncertain a rating is. A player's
RD falls as they play and grows after a full 30-day break. The leaderboard uses
the visible rating. Read the full explanation at
https://stats4tanks.github.io/method/.

## Project

TierStats is a static site served by GitHub Pages. The published rating data is
in `data.js`. A Cloudflare Worker handles profile verification, 1v1
availability and challenge data.

The source in this repository is maintained for the official TierStats site.
It is not a template or a starter project.

## Ownership and licence

TierStats is owned and operated by **Stats4Tanks**.

Copyright (c) 2026 Stats4Tanks. All rights reserved.

The TierStats name, website, source code, visual design, graphics, tank
artwork, match data and ratings are proprietary. No permission is granted to
copy, reproduce, modify, distribute, publish or reuse them without prior
written permission. See [LICENSE](LICENSE).

Tank Trouble and its related assets belong to their respective owners.
TierStats is an independent community project.
