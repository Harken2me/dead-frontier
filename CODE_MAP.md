# The Dead Frontier: code map

The game used to live in one 300 KB js/main.js. It is now split by system. Behaviour is unchanged.

Load order matters: every file's first import is the file before it in this list, so top-level code runs
in the same order as the old single file. Keep that first import when editing; add new files to the chain.

Values that several files change (clock, day, selected slot, paused, ...) live on `state` in js/core/state.js.

| File | What it does |
|---|---|
| js/core/util.js | Small shared helpers: $ lookup, touch detection, clamp/lerp, seeded random |
| js/core/render.js | Renderer, sky dome, lights, post effects, world material (incl. the wear layer shader WEAR_GLSL) and chunk meshes |
| js/core/water.js | Water surface material (Phase B4): colour by depth and kind, ripples that drift with the flow, bank foam, scum, sky reflection. Water blocks are meshed into a third mesh per chunk (world.js addWater) |
| js/world/scenery.js | Signs, cars, poles and other static voxel scenery |
| js/world/doors.js | Doors: 1 x 2 openings with a voxel leaf that swings on its hinge |
| js/game/tasks.js | Timed actions with tools (progress bar, tool animation, cancel rules) |
| js/world/furniture.js | Furniture: visuals, conditions, the action menu (search, clean, repair, move, dismantle), sitting, carrying |
| js/world/decor.js | Decals (floor, wall, ceiling; DECAL_KINDS; gore setting hides blood), street signs, utility poles and the motel note |
| js/data/items.js | Item, weapon, ammo, wearable and recipe tables |
| js/game/inventory.js | Inventory slots: give, take, count, equip and unequip |
| js/ui/icons.js | Item icons, hotbar, attack button icons and prompt icons |
| js/game/player.js | Player body, collision and movement state |
| js/game/zombies.js | Infected: spawning, body parts, dismemberment, looting bodies |
| js/core/viewmodel.js | First-person hands and held item |
| js/game/survival.js | Clock, sun and sky colours, quests, XP and passing rain |
| js/ui/hud.js | HUD bars, toasts, portrait, attributes and minimap |
| js/ui/creator.js | Character creator |
| js/core/audio.js | Synthesized sound effects |
| js/game/interact.js | Aiming, breaking and placing blocks, the USE action and its prompt |
| js/game/containers.js | Crates, furniture storage, car trunks, loot window, letters, using items |
| js/game/worlditems.js | Items in the world: dropped, placed on furniture and display pieces |
| js/game/creatures.js | Animals: dogs, cats, wildlife, companion, harvesting |
| js/game/combat.js | Particles, guns, melee, fire, flares, rockets and explosions |
| js/ui/input.js | Keyboard, mouse and touch controls |
| js/ui/overlays.js | Overlay open/close, pause menu |
| js/ui/bag.js | Backpack screen: tool belt, bag, item details, drag and drop |
| js/ui/craft.js | Crafting screen |
| js/ui/settings.js | Settings page and HUD layout editor |
| js/game/loop.js | Main loop: per-frame update and render |
| js/game/save.js | Saving, loading and the worlds list |
| js/main.js | Entry point: loads the world, title screen and starts the game |
| js/core/state.js | Shared state object |
| js/world/template.js | Location template format: transforms (rotate, mirror), nesting, checks. Pure data, no world access |
| js/world/tplworld.js | Capture a box of the world as a template, clear a box, stamp a template into the world |
| js/data/registry.js | Stable names for blocks, furniture, decor and items; name palettes for saves |
| js/studio/studio.js | Developer Studio: project list, flat build plots, library, flight, world controls, project save/export |
| js/world/fhplan.js | Large foothills world plan (Phase B5): macro plan (river, roads, farms, creeks) and 256 m tiles of detail; pure code shared with the terrain worker |
| js/world/farland.js | Far view of the foothills map (B5, B7): 4 terrain rings past the blocks with canopy, crown texture, field rows; far roads, bridges and piers; the river strip. Hidden under built chunks by a chunk mask |
| js/world/fhroads.js | Road network of the foothills world (Phase B6): graded highway, county roads, farm lanes, bridges, junctions, and the wrecks, signs and barricades placed on them; pure code |
| js/world/fhcol.js | One 16 x 16 m column of the foothills world from its tile: ground, water, fields, plants, trees, objects |
| js/world/fhroadcol.js | Roads inside a column (Phase B6): asphalt with overgrowth and paint in the block state, shoulders, lanes, bridges, culverts, ditches, guardrails and road objects |
| js/world/roadprops.js | Voxel guardrails, sandbag walls and sawhorse barricades (road signs and wrecks are drawn in decor.js) |
| js/world/hospital.js | Riverside General Hospital: generates the whole campus (site, seven wings, two basements, roof, fire escape, stairs, lifts, rooms, doors, signs, the dressed Room 214 ward and its neighbours' stories, grounds) as one location template. Used by the studio's "Riverside General" project type |
| js/world/hosptex.js | Hospital facade textures: old red brick, white precast panel, cast stone trim |

Models and world generation (unchanged): world.js, textures.js, props.js, items.js, guns.js, animals.js, character.js, infected.js.
Template format: TEMPLATE_FORMAT.md. World size comes from `Wd.BOOT` (Developer Studio plots) and is fixed per page load.
Tests: test/tpl-unit.mjs (node), test/tpl.js and test/studio.js (in game), df/test/smoke.js (full playthrough) and df/test/extra.js (night, infected, explosions, doors, trunks).
