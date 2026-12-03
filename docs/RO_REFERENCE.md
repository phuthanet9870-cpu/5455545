# Ragnarok Online → Rune-Midgarts Online: reference & mapping

> **Honesty note on sources.** I ran 3 web searches. They returned mostly fan wikis and *spin-off* titles
> (Ragnarok Origin / X / M) with no exact classic formulas, so **none of the numbers below are verified
> against iRO Classic / rAthena data**. The mechanics are written from general knowledge of pre-renewal RO
> and then adapted for a real-time single-player game. Where I invented or tuned a value for playability
> it is marked **(tuned)**. If you want exact parity, the best next source is the iRO Wiki *Classic* pages
> (irowiki.org/classic) or rAthena's `db/pre-re` YAML/TXT files.

Sources that were actually consulted (all secondary, mostly unusable for exact numbers):
[Stats (RO) – Fandom](https://ragnarok.fandom.com/wiki/Stats_(RO)) ·
[iRO Wiki Classic – ATK](https://irowiki.org/classic/Atk) ·
[iRO Wiki – Introduction](https://www.irowiki.org/wiki/Introduction_to_Ragnarok_Online) ·
[RateMyServer stat sim](https://ratemyserver.net/stat_sim.php)

## 1. System checklist

| RO system | Status | Notes |
|---|---|---|
| 6 base stats (STR/AGI/VIT/INT/DEX/LUK), cost curve `floor((v-1)/10)+2` | ✅ | 48 points at start, `floor(lv/5)+3` per level-up |
| Base level (99) / Job level (10 / 50 / 50) | ✅ | separate EXP bars, EXP rate ×5 **(tuned)** |
| Novice → 6 first jobs → 12 second jobs | ✅ | Job-change NPC; 2nd job needs Job 40 + Base 40 |
| Skills & skill points | ✅ | **110 skills** across all 19 jobs, data-driven in `js/data.js` |
| HP/SP, regen, sit-to-rest, weight limit | ✅ | >50% weight stops regen, >90% blocks attack/skills |
| ATK / MATK / DEF / MDEF / HIT / FLEE / CRIT / Perfect Dodge / ASPD | ✅ | see §2 |
| Elements (10) & element table | ✅ | simplified (lv1 table), approximated |
| Races & sizes, weapon size penalties | ✅ | e.g. dagger 100/75/50 vs small/medium/large |
| Status ailments | ✅ | poison, stun, freeze, curse, blind, silence, bleed, slow, snare |
| Buffs / debuffs (Blessing, Inc AGI, Kyrie, Provoke, Lex Aeterna …) | ✅ | |
| Cast time & interruption, Endure / Free Cast | ✅ | damage interrupts casts unless Endure/Free Cast |
| Ground-target AoE (Thunderstorm, Storm Gust, Sanctuary, Magnus …) | ✅ | aim with mouse |
| Traps (Ankle Snare, Land Mine, Claymore) | ✅ | |
| Equipment slots (weapon, shield, head, armor, garment, shoes, 2× accessory) | ✅ | two-hand ↔ shield rule |
| Refining +0…+10 with safe limits and **destruction on failure** | ✅ | Phracon / Emveretarcon / Oridecon / Elunium |
| Card slots & card compounding | ✅ | 22 cards incl. 3 MVP cards (drop rates boosted **(tuned)**) |
| Monster drops, MVPs, MVP rewards | ✅ | 3 MVPs: Eddga, Orc Hero, Baphomet; Baphomet Jr. mini-boss |
| Shops (buy/sell, Discount/Overcharge) | ✅ | Tool / Weapon / Armor dealers |
| Kafra: save point, storage, teleport service | ✅ | |
| Butterfly Wing / Fly Wing / Teleport | ✅ | |
| Quests (hunting contracts) | ✅ | 12 repeatable quests |
| Pets (tame, hunger, intimacy, bonus) | ✅ | Poring / Lunatic / Fabre / Drops |
| Steal / Mug-style skills | ✅ | Steal, Steal Coin |
| Hiding / Cloaking | ✅ | |
| Pharmacy (potion crafting) | ✅ | Alchemist skill + Pharmacist NPC |
| Day/night cycle, rain, dark dungeons | ✅ | |
| Save / load | ✅ | localStorage |
| Party, Guild, War of Emperium, PvP/BG, chat/trade, Vending, Homunculus, Mercenaries, Cart UI, Riding beyond +speed, Rebirth/3rd jobs, Cooking, Forging weapons, Mail/Auction | ❌ | online / multiplayer or very large; out of scope for a single-player build |

## 2. Formulas used (pre-renewal inspired)

```
Stat cost to raise a stat from v          = floor((v-1)/10) + 2
Stat points on reaching level L           = floor(L/5) + 3
MaxHP  = (35 + L*jobHP*3 + L²*jobHP*0.05) * (1 + VIT/100) * (1 + %mods) + flat     (tuned)
MaxSP  = (10 + L*jobSP*1.4) * (1 + INT/100) * ...                                     (tuned)
Status ATK (melee) = STR + (STR/10)² + DEX/5 + LUK/3          (bow: DEX main, STR/5)
Weapon ATK         = base ± (5% × weapon level), size modifier, refine bonus
MATK               = INT + (INT/7)² … INT + (INT/5)²   (+ rod MATK)
HIT  = BaseLv + DEX ;  FLEE = BaseLv + AGI ;  hit chance = clamp(80 + HIT − FLEE, 5, 95..100)
CRIT = 1 + LUK*0.3 (crits ignore FLEE and DEF, ×1.4)
Perfect Dodge = 1 + LUK/10 %
Physical DEF: dmg × (4000+hardDEF)/(4000+10*hardDEF) − softDEF   (soft = VIT/2 + AGI/5)
Magic DEF:    dmg × (1000+MDEF)/(1000+10*MDEF) − softMDEF
Attack delay = weaponDelay / (1 + (AGI + DEX/4)/150) × (1 − haste%)
Heal         = floor((BaseLv + INT)/8) × (4 + 8*skillLv)
Refine safe limit: weapon Lv1..4 → +7/+6/+5/+4 ; armor → +4 ; then 60/40/40/20/10/10 %
Steal chance = 6 + 3*lv + 0.4*(DEX − monsterLv) %
```

## 3. Content map

| Area | Level | Monsters |
|---|---|---|
| Prontera (town) | – | NPCs: Tool/Weapon/Armor dealers, Refiner, Kafra ×2, Pharmacist, Job Master, Guild Clerk, Healer, Pet Breeder, Guide |
| Prontera Field | 1-10 | Poring, Lunatic, Fabre, Pupa, Drops, Chonchon, Willow |
| Payon Forest (rain) | 10-25 | Condor, Roda Frog, Thief Bug, Spore, Poison Spore, Wolf, Poporing, Hydra, Peco Peco, Andre, **Tiger Lord Eddga (MVP)** |
| Orc Dungeon | 24-45 | Skeleton, Zombie, Orc Warrior, Orc Skeleton, Munak, Bongun, Mummy, **Orc Hero (MVP)** |
| Glast Heim Abbey | 40-80 | Whisper, Ghoul, Evil Druid, Raydric, Wraith, Baphomet Jr., **Baphomet (MVP)** |

Monster stats, drop rates and MVP HP are **approximate / tuned**, not copied from the official database.
MVP HP in particular is scaled far below the original so a solo player can finish the fight.

## 4. Rates

`RATE = { exp: 5, job: 5, drop: 3, card: 0.002 }` in `js/data.js` — change freely.
