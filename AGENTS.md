---
description: Mandatory 8/10+ Apple Arcade visual, 3D, audio, and iOS WebKit quality rules for all games in Мир Санти.
---

# Мир Санти — Mandatory 8/10+ Production Standard

Every agent working in this repository MUST enforce this bar before presenting work to the user:

## 1. Never Ship Placeholders or DOS-Era Graphics
- **One game per build cycle.** Never rush 3 games in one pass.
- **No 1980s DOS stripes or crude primitives** for 3D genres (racers, 3D builders, 3D puzzles). Use **Three.js WebGL2 PBR** (sculpted/extruded 3D meshes, lighting, shadows, particles, camera feel) plus **generated painted artwork/textures** (`generate_image`) instead of flat `fillRect()` roads or 6-line hand-coded SVG vehicles/characters.
- **Visual target first:** Before rebuilding or creating a game, establish a clear visual benchmark (mockup or approved art direction) and inspect screenshots against it.

## 2. Modern 5-Star iOS UI & Typography
- Always use self-hosted offline **Fredoka + Rubik** (Cyrillic & Latin, 400/600/700) and **JetBrains Mono** (`tabular-nums`) for all dynamic numbers.
- Zero raw OS emojis in UI chrome—use unified bespoke vector SVGs, floating frosted-glass pills, tactile 3D-press buttons, and native iOS segmented controls.
- Respect iPhone safe areas (`env(safe-area-inset-*)`) and keep body text >= 14px, secondary labels >= 12px.

## 3. Audio, Russian Immersion & iOS Safari Reliability
- **Russian-first immersion** with a Hold-to-Open Parent Gate (`🔒 Родителям`) for reading level (`1: Pre-reader Letters+Art` → `2: Syllables` → `3: Words`) and optional EN/ES parent helper subtitles.
- Every game must have **real composed/looping music + layered SFX + native Russian neural voiceovers** (`shared/audio/*.mp3`).
- **iOS Safari Audio Unlock:** Always unlock `AudioContext` and trigger `<audio>.play()` **synchronously inside `click` or `touchend`** (never solely `pointerdown` or after an `await`).
- **Service Worker (`sw.js`):** Always use **network-first** for HTML/JS/CSS and bump `CACHE_NAME` on every deploy so iPhone PWAs never stall on stale code.
- **SVG Canvas Safety:** Any SVG loaded via `data:image/svg+xml` for `drawImage()` MUST include `xmlns="http://www.w3.org/2000/svg"` and guard `img.complete && img.naturalWidth > 0`.

## 4. Automated Verification & Stop-Ship Gate
Before pushing or handing off to the user:
1. Run `python3 scripts/verify_game.py` — must exit `0` with **zero WebKit/Chromium errors, zero 404s, zero broken images, and zero horizontal overflow** at both Desktop (`1440x860`) and iPhone (`390x844`).
2. Inspect the generated screenshots and grade honestly on a 1–10 rubric (Environment, Entities/Materials, UI/Typography, Juice/Animations, Audio/iOS, Core Fun). **If any category is below 8/10, iterate before reporting completion.**
