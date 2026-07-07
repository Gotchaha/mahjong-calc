# mahjong-calc

A riichi mahjong (Japanese mahjong) score calculator for offline play, built as a static web app.

Lay out the winning hand with tile graphics, set the game context (winds, riichi, dora, honba, ...),
and get the yaku list, itemized fu breakdown, and final points — including what each player pays —
with the relevant cells highlighted in the han/fu/point tables.

- **Stack**: TypeScript + Vite + React, no backend. Installable as a PWA for offline use.
- **Rules**: Tenhou/MahjongSoul-style competitive defaults with configurable rule switches.
- **Languages**: 中文 / English / 日本語.

## Development

```sh
npm install
npm run dev      # start dev server
npm test         # run unit tests
npm run build    # production build
```

Status: work in progress.
