---
title: Show real photos on Tolyatti cards and explain the inspection
author: Bal1st1k
date: 2026-11-07
branch: main
id: l-017efc71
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
Give each Tolyatti car a real, credited photograph in its history and collectible card because a top-down paint preview does not show the real body. Label each inspection with an action verb and show the completed count because players could not see why the release button was locked.

## Tried and ruled out
The initial delivery only showed the supplied top-down sprites and a generic photo link. The user asked for individual histories, photos on the cards, and a visible instruction to press the three inspection buttons.

## Watch out
The VAZ swap rule is two-sided because checking only the new motors let unrestricted legacy engines onto VAZ bodies. Limit VAZ bodies to stock and layout-approved VAZ swaps, and keep those swaps off other brands. A normal purchase, build and save import all use the same compatibility check.

In the code: tlt.js contains history and acceptance. shop.js contains the photo source and license metadata. garage.js shares card art between previews, inventory and case rewards. catalog.js applies canUseEngine.
