# Arcade

A quiet, iPad-first launcher for Roblox experiences. Browse live games and open them in Roblox's own clients.

## How launching works

- **Play in browser** opens `https://play.roblox.com/games/start?placeId=<id>` — Roblox's real in-browser client (beta, WebAssembly). It runs on Roblox's own domain because that page refuses to be embedded in a frame (`frame-ancestors 'none'`), and it needs a Roblox sign-in.
- **Open in Roblox app** fires the `roblox://experiences/start?placeId=<id>` deep link, which hands off to the installed Roblox app on iPad.

No game code is reimplemented here. The site is a shell around Roblox's official clients.

## Refreshing the catalog

```bash
node tools/refresh-catalog.mjs          # rebuild data/games.json
KEYWORDS=obby,horror node tools/refresh-catalog.mjs
```

## Data

`data/games.json` is generated from Roblox's public endpoints (`apis.roblox.com/search-api/omni-search`, `games.roblox.com/v1/games`, `thumbnails.roblox.com/v1/games/multiget/thumbnails`). Artwork is served from `tr.rbxcdn.com`.

Not affiliated with Roblox Corporation.
