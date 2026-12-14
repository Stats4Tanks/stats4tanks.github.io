# TierStats

TierStats is an independent Tank Trouble 1v1 leaderboard. Every recorded duel
gets one transparent rating, and every rating can be checked against the match
archive.

**Live site:** https://stats4tanks.github.io/<br>
**How ratings work:** https://stats4tanks.github.io/method/<br>
**Rules:** https://stats4tanks.github.io/rules/<br>
**Find a 1v1:** https://stats4tanks.github.io/find/

## What you can do

- See the ranked 1v1 leaderboard and current form
- Open a player profile with full rating history and head-to-head records
- Compare players, browse cards and explore the match archive
- Find an available opponent and post your own play times
- Check exactly how every rating and rank was produced

## How the ranking works

TierStats uses dynamic Glicko ratings. Every recorded match moves both players.
Beating a stronger opponent gains more. Losing to a weaker opponent costs more.

The leaderboard shows a player's visible rating:

`visible rating = Glicko rating - 0.5 x RD`

RD is the rating deviation. It measures how uncertain a rating is. It falls as
a player plays and grows after a full 30-day break. The method page explains the
full calculation, the qualification rules and the inactivity adjustment.

## For players

1. Open **Find a 1v1** to see who is available.
2. Verify your player name in-game to show the verified badge.
3. Record each duel. The result enters the archive and both ratings update.
4. Use the public profile and match pages to check every change.

The public rules page covers fair play, disputes and the match record.

## Technical summary

TierStats is a static site served by GitHub Pages. The published rating data is
in `data.js`. A Cloudflare Worker handles optional profile verification, 1v1
availability and challenge data.

The published JS and CSS are a minified build. The editable source is kept
private, so the public tree is not the source of truth.

## Ownership and licence

TierStats is owned and operated by **Stats4Tanks**.

Copyright (c) 2026 Stats4Tanks. All rights reserved.

The TierStats name, website, source code, visual design, graphics, tank
artwork, match data and ratings are proprietary. No permission is granted to
copy, reproduce, modify, distribute, publish or reuse them without prior
written permission. See [LICENSE](LICENSE).

Tank Trouble and its related assets belong to their respective owners.
TierStats is an independent community project.
