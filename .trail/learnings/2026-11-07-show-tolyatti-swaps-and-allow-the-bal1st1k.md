---
title: Show Tolyatti swaps and allow the 415 rotary on the Niva
author: Bal1st1k
date: 2026-11-07
branch: main
id: l-43e8adfc
scope: repo
status: active
src: agent
touches:
  - app.js
  - audio.js
  - catalog.js
  - engine.js
  - garage.js
  - index.html
  - progress.js
  - renderer.js
  - shop.js
  - tests/smoke.cjs
---

## Decided
Show the three Tolyatti swaps in both the shop and the swap tab because the compatible-only filter previously left the Niva owner with just a stock card and no explanation. The user explicitly approved the 415 rotary as a game-only Niva swap. Show the exact game credit price because the user wants the prices tied to what is charged.

## Tried and ruled out
Listing the swaps only in the compatible engine grid made them invisible on the Niva. Showing a dollar range for the stock engine also produced a meaningless zero price.

## Watch out
The Niva exception is for the 415 on VAZ-2121. The 21126 and 21124-T still require front-wheel drive. Each model now has three credited photographs because the single image per history was insufficient.

In the code: catalog.js owns canUseEngine and fixed swap prices. tlt.js shares the compatibility summary with garage.js. shop.js owns photo paths and attributions.
