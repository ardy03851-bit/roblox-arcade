/**
 * Rebuilds data/games.json from Roblox's public endpoints.
 * Usage: node tools/refresh-catalog.mjs   (Node 18+)
 * Optional: KEYWORDS=obby,tycoon node tools/refresh-catalog.mjs
 */
import { writeFile } from "node:fs/promises";

const KEYWORDS = (process.env.KEYWORDS ||
  "obby,tycoon,simulator,horror,rpg,shooter,racing,tower defense,clicker,roleplay,adventure,pets,battle,escape,parkour,anime,fighting,farming,survival,minigames,speed run,brainrot,grow a garden,doors"
).split(",").map(s => s.trim()).filter(Boolean);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJSON = async url => {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};

const seen = new Map();
for (const kw of KEYWORDS) {
  try {
    const data = await getJSON(
      `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(kw)}&pageToken=&sessionId=refresh${Date.now()}`
    );
    for (const group of data.searchResults || []) {
      if (group.contentGroupType !== "Game") continue;
      for (const c of group.contents || []) {
        if (!c.rootPlaceId || !c.name || seen.has(c.universeId)) continue;
        seen.set(c.universeId, {
          placeId: c.rootPlaceId, universeId: c.universeId, name: c.name,
          players: c.playerCount || 0, up: c.totalUpVotes || 0, down: c.totalDownVotes || 0, creator: c.creatorName || ""
        });
      }
    }
    console.error(`search "${kw}" -> ${seen.size} games`);
  } catch (e) { console.error(`search "${kw}" failed: ${e.message}`); }
  await sleep(1100);
}

const ids = [...seen.keys()];
const details = new Map(), thumbs = new Map();
for (let i = 0; i < ids.length; i += 50) {
  const chunk = ids.slice(i, i + 50);
  try {
    const d = await getJSON(`https://games.roblox.com/v1/games?universeIds=${chunk.join(",")}`);
    for (const g of d.data || []) details.set(g.id, g);
  } catch (e) { console.error(`details ${i}: ${e.message}`); }
  try {
    const t = await getJSON(`https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${chunk.join(",")}&size=768x432&format=Png&isCircular=false`);
    for (const u of t.data || []) {
      const img = (u.thumbnails || []).find(x => x.state === "Completed");
      if (img) thumbs.set(u.universeId, img.imageUrl);
    }
  } catch (e) { console.error(`thumbs ${i}: ${e.message}`); }
  await sleep(900);
}

const out = [...seen.values()].map(g => {
  const d = details.get(g.universeId) || {};
  return {
    id: g.placeId, u: g.universeId, n: g.name, p: g.players,
    v: d.visits || 0, f: d.favoritedCount || 0,
    c: (d.creator?.name || g.creator || "").slice(0, 40), cv: !!d.creator?.hasVerifiedBadge,
    up: g.up, dn: g.down, g: d.genre_l1 || "",
    t: thumbs.get(g.universeId) || "",
    d: (d.description || "").replace(/\s+/g, " ").slice(0, 120)
  };
}).sort((a, b) => b.p - a.p);

await writeFile(new URL("../data/games.json", import.meta.url), JSON.stringify(out));
console.error(`wrote ${out.length} games`);
