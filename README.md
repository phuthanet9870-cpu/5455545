# Rune-Midgarts Online — 2D pixel-art top-down tribute to Ragnarok Online

Single-player browser game. No build step, no dependencies, all art is generated in code (procedural pixel art).

## Run

Open `index.html` in a modern browser, or serve the folder:

```bash
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Controls

| Input | Action |
|---|---|
| Left-click | walk / attack / talk to NPC / pick up item |
| Right-click | cancel |
| WASD / arrows | walk |
| 1–9 | hotbar (skills, items). Ground skills: press, then click target tile |
| Z / X | best HP potion / Blue Potion |
| C / I / K / Q | stats / inventory / skills / quests |
| R | sit & rest · Space target nearest · F loot · L auto-loot · M sound · H help |

## Layout

- `js/data.js` – jobs, 110 skills, items, cards, monsters, maps, quests, rates
- `js/sprites.js` – procedural pixel-art (characters, monsters, tiles, icons)
- `js/world.js` – map generation, A* pathing, rendering, effects
- `js/combat.js` – stats, damage formulas, skills, monster AI, pets
- `js/ui.js` – HUD, windows, NPC dialogs, input, save/load, main loop
- `docs/RO_REFERENCE.md` – what was researched, which systems are in/out, formulas (**read the honesty note**)
