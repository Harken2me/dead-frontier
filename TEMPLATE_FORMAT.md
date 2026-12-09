# Dead Frontier location template format (`dft`, format version 1)

A template is one JSON file describing a handcrafted place: a room, a floor, a building, a group of buildings or a whole region.
Templates are independent of where they were built. They can be placed at any position, turned in 90 degree steps and mirrored,
and they can contain other templates. Code: `js/world/template.js` (pure data), `js/world/tplworld.js` (capture from and stamp into the world),
`js/data/registry.js` (stable names). Tests: `df/test/tpl-unit.mjs` (node) and `df/test/tpl.js` (in the game).

## Rules that keep templates valid forever

- Everything is stored by **name**: block names (`"brick"`), furniture types (`"wardrobe"`), decor types, item keys. Never by block number.
  Blocks held as items are written `"block:<name>"`.
- Renamed content gets an entry in `ALIAS` in `js/data/registry.js`. Names are never reused for something else.
- Each template has a permanent `id` and a `version`. Worlds record which version they used, so editing a template never changes an existing world.
- The format version `fv` only goes up. A game that is older than a template refuses to load it rather than guessing.

## Coordinates

- Local space: (0,0,0) is the template's minimum corner. Blocks are cells `[x, x+1)`. Objects use floats in the same space.
- `size` is `[SX, SY, SZ]` in blocks. `ground` is the local y of the ground surface layer, or `null` if the template has no ground (for example a floor or a room).
- One rotation step maps `(x, z) -> (SZ - z, x)` and an object's `ry -> ry - PI/2` (compass n -> e -> s -> w). Mirror maps `x -> SX - x` and `ry -> PI - ry`.
  A placement is "mirror first, then rotate".

## Fields

| Field | Meaning |
| --- | --- |
| `format`, `fv` | Always `"dft"`, format version (1) |
| `id`, `version`, `name`, `category`, `tags` | Identity. `id` is lowercase letters, digits, `_ - .` |
| `size`, `ground` | Box size and ground layer (see above) |
| `palette` | Block names used. Index 0 is usually `"air"`. `"void"` means "leave whatever is there" |
| `blocks` | Run-length list `[count, paletteIndex, count, paletteIndex, ...]` over cells in order y, then z, then x |
| `groundLayers` | `[x, z, crack, overlay, paint]` per ground column with road cracks, overgrowth or paint (raw layer numbers, v1) |
| `doors` | `{x, y, z, axis: "x"|"z", b: 0|1 (hinge on the high side), sIn: +1|-1 (inside direction), style, state, num, locked, pair (index), seed, id?}` |
| `furniture` | `{type, cells: [[x,y,z]...], x, y, z (centre), ry, cond 0-4, locked, tilt, clean, paint, sd (look seed), id?, loot?, contents?}` |
| `decor` | Small props, decals, beds, rugs, frames, signs on posts: `{type, x, y, z, ry, sd, ...type fields}` |
| `signs` | Shop and wall signs `{text: [...], x, y, z, w, h, ry, style}` |
| `cars` | `{kind, x, y, z, ry, sd, flip?, ...}` |
| `items` | Loose items `{k, n, x, y, z, ry}` (k is an item key or `"block:<name>"`) |
| `letters` | Readable notes `{x, y, z, title, text, id?}` |
| `crates` | Supply crate cells `[x, y, z]` that roll loot when first opened |
| `wear` | Optional. Painted wear per block `[x, y, z, value]`; value = level (0 clean/repaired to 4 ruined) + kinds mask × 8 (1 mold, 2 water, 4 soot, 8 cracks, 16 peeling; 0 = all kinds). Blocks not listed use their block's default. Moves with rotate, mirror and merge. |
| `states` | Optional. Block states for shaped blocks (stairs, slabs, panes, panels, rails) `[x, y, z, state]`; state bits 0-1 = facing turn (0 north, 1 west, 2 south, 3 east), bit 2 = upside down. Rotating a template turns facing o to (o + 3) % 4 per quarter turn; mirroring maps o to (4 - o) % 4 and keeps upside down. |
| `markers` | Named points `{id, kind, x, y, z, ry, ...}`: `player_spawn`, `npc`, `infected` (`n`, `zt`), `quest` (id `start_note` = the opening note), `light`, `camera`, `pole` (telephone pole top: crossarm and wires) |
| `connections` | Entrances and road hook-ups `{id, kind: "entrance"|"road"|"path", x, y, z, dir: "n"|"e"|"s"|"w"}` |
| `children` | Nested templates `{template, version, at: [x,y,z], size: [placed size], rot, mirror, id?, air?}` |
| `rules` | Placement rules for the world generator (filled in during phase D) |

## Object IDs

Objects that matter to quests carry an `id` (for example `"player_bed"`). When a template is placed, the instance prefix is put in front
(`"hosp_01/player_bed"`), and children add their own (`"hosp_01/ward_2/player_bed"`), so every important object has a world-unique ID.
