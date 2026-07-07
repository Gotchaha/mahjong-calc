# mahjong-calc

A riichi mahjong (Japanese mahjong / 立直麻雀) score calculator for offline play, built as a
static web app. Lay out the winning hand with tile graphics, set the game context, and get
the yaku list, itemized fu breakdown, and final points — including what each player pays —
with the relevant cells highlighted in the han/fu/point reference tables.

**Live app**: https://gotchaha.github.io/mahjong-calc/ (installable as a PWA, works offline)

## Features

- **Tile input**: tap tiles on a palette to build the hand; chi/pon/kan modes render melds
  with rotated call tiles and face-down closed kans; explicit winning-tile slot with
  tsumo/ron toggle; red fives (aka dora) supported everywhere.
- **Full context**: round/seat wind (East seat = dealer), riichi / double riichi / ippatsu,
  dora & ura indicators, honba, riichi sticks, rinshan / chankan / haitei / houtei /
  tenhou / chihou — with impossible combinations disabled automatically.
- **Complete scoring**: every standard yaku and yakuman, multiple-interpretation hands
  scored by the highest reading (takame), itemized fu, limit tiers, and per-player
  payments including honba and riichi sticks.
- **Reference tables**: full yaku, fu, and score tables with the earned rows/cells
  highlighted for the current hand.
- **Languages**: 中文 / English / 日本語, switchable in settings.
- **Rules**: Tenhou/MahjongSoul-style competitive defaults with switches for open tanyao,
  kiriage mangan, counted yakuman, multiple/double yakuman, and double-wind pair fu.

## Correctness

The scoring engine is a dependency-free TypeScript module (`src/engine/`) with 60+ unit
tests covering rulebook edge cases, and is cross-validated against the Python
[`mahjong`](https://pypi.org/project/mahjong/) library over 18,000 randomly generated
hands with matched rule configs — zero mismatches (see `validation/`).

```sh
npm test                                  # engine unit tests
uv run validation/crosscheck.py -n 6000   # cross-validation (needs uv + Node)
```

## Development

```sh
npm install
npm run dev      # start dev server
npm test         # run unit tests
npm run build    # production build (deployed to GitHub Pages via Actions)
```

## Credits

- Tile artwork: [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles) (CC0)
- Cross-validation reference: [MahjongRepository/mahjong](https://github.com/MahjongRepository/mahjong)
