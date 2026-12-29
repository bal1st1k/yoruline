---
title: Inspect the car before issuing it at the Tolyatti warehouse
author: Bal1st1k
date: 2026-11-07
branch: main
id: l-9a509abe
scope: repo
status: active
src: agent
touches:
  - app.js
  - catalog.js
  - engine.js
  - garage.js
  - index.html
  - progress.js
  - renderer.js
  - shop.js
  - tests/smoke.cjs
  - tests/sprites.cjs
---

## Decided
Keep the Tolyatti shop centered on warehouse acceptance. The player checks the body, engine and running gear before direct purchase. The supply crate costs 500 credits, grants exactly one reward and keeps the usual showcase guarantee.

## Tried and ruled out
A catalog or another photo configurator would repeat the other shop tabs. The initial one-to-three reward suggestion was superseded by the user’s explicit correction to one reward.

## Watch out
Keep the inspection separate from the crate and preserve the six user-provided paint codes for each model. Restricted swaps use the shared compatibility check in the garage, build and save import.

In the code: tlt.js and garage.js handle inspection; shop.js sets tlt.maxRewards to 1; catalog.js owns paint and swap data.
