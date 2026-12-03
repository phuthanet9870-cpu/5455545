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


## ROKA Online layer (concept-board systems)

Implemented from the "ROKA Online" concept board. Everything is offline/single-player: other players,
market sellers and rival guilds are simulated.

| System | Where | Notes |
|---|---|---|
| 4 realms / 44 maps | `js/roka.js` (`REALMS`, `RK_MAPS`) | 14 + 10 + 10 + 10 maps, gate chain, realm tint, World Map window (`Y`). The board's map labels and its table disagree on level bands; the table (1-14 / 11-20 / 21-30 / 31-44) is used. |
| 4 starting classes + 1 locked | title screen | Swordsman, Archer, Mage, Cleric start directly in their job; Demon is "Coming Soon". |
| Awakening x3 | Awakening Master | Base → Awaken I/II/III: keep the class, +HP/ATK/stats, +3 Tree points, one new skill each, aura + title. |
| Passive skill tree | `U` | 17 nodes per class family, awakening-gated keystones, respec for zeny. |
| Runes | `N` | 6 rune types in Attack/Defense/Support slots, tiers 1-5, combine 3→1, dismantle, forge. |
| Trade market | `B` | Browse/filter/buy, list your own items (2% fee, 5% tax); simulated buyers purchase over time (also while you are away). |
| Random dungeon | Dungeon Gatekeeper | 5 floors, random maps + affixes, 3 difficulties, final boss. |
| World bosses | World Boss Board | 3 starters; slaying all 3 unlocks 3 more. 4-minute respawn. |
| PvP / GvG | Arena Master, Guild Registrar | Duel, Free PvP, 5-wave Arena, Honor shop; guild + castle siege (Emperium). Opponents are AI "players". |
| Hunt (RO-style farm) | all maps | Base/Job EXP, drops, cards, auto-farm. |
| Web / responsive | automatic | Zoom (wheel, +/−, pinch), touch stick and buttons, narrow-screen windows. |

`docs/spritesheet.png` shows the character atlas: per job 4 directions x 10 frames (idle, 4 walk, 3 attack, 2 cast), 24x32 cells.
