// Block world: 1 m blocks, Riverside generation, chunk meshing with per-vertex ambient occlusion.
import * as THREE from 'three';
// World size is fixed for one page load. Developer Studio projects pick their own plot size, passed in through
// sessionStorage before the page (re)loads, so every module sees the right size from the start.
export const BOOT = (() => { try { const b = JSON.parse(sessionStorage.getItem('df_boot') || 'null'); return b && b.mode === 'studio' ? b : null; } catch (_) { return null; } })();
// Phase B: generators with their own footprint (the 512 m foothills test region) also set the size before the page loads.
// Phase B5: the large foothills world (2 or 4 km a side) is built column by column as the player gets near (LAZY), never all at once.
const GSIZE = (() => { try { const g = sessionStorage.getItem('df_boot_gen'); if (g === 'foothills_test') return { W: 512, H: 96, D: 512, GY: 36 };
  if (g === 'foothills') { const n = +sessionStorage.getItem('df_boot_size'); const s = n === 2048 || n === 4096 ? n : 4096; return { W: s, H: 96, D: s, GY: 36, lazy: true }; } return null; } catch (_) { return null; } })();
const SZ = BOOT || GSIZE;
export const LAZY = !!(SZ && SZ.lazy);
export const CS = 16, W = SZ ? SZ.W : 96, H = SZ ? SZ.H : 40, D = SZ ? SZ.D : 160, GY = SZ ? SZ.GY : 10;
// ---- block types ----
export const B = {}; export const DEF = [];
function def(name, o) { const id = DEF.length; B[name] = id; DEF.push({ name, solid: true, opaque: true, cutout: false, plant: false, hard: 1, emit: 0, ...o }); }
def('air', { solid: false, opaque: false, hard: 0 });
def('bedrock', { all: 'bedrock', hard: 999 });
def('stone', { all: 'stone', hard: 3 });
def('dirt', { all: 'dirt', hard: .6 });
def('grass', { top: 'grass*', side: 'grassSide', bottom: 'dirt', hard: .7, label: 'Grass block' });
def('dead', { top: 'dead*', side: 'deadSide', bottom: 'dirt', hard: .7, label: 'Dry grass block' });
def('asphalt', { top: 'asphalt*', side: 'asphaltSide', bottom: 'gravel', hard: 2.2 });
def('sidewalk', { top: 'sidewalk', side: 'concrete', bottom: 'concrete', hard: 2 });
def('brick', { all: 'brick', hard: 2.5 });
def('brickBrown', { all: 'brickBrown', hard: 2.5, label: 'Brown brick' });
def('planks', { all: 'planks', hard: 1.2 });
def('boards', { all: 'boards', hard: 1, label: 'Boarded window' });
def('log', { top: 'logTop', side: 'logSide', bottom: 'logTop', hard: 1.6 });
def('leaves', { all: 'leaves', opaque: false, cutout: true, hard: .25 });
def('glass', { all: 'glass', opaque: false, cutout: true, hard: .3, label: 'Broken window' });
def('window', { all: 'window', hard: .4, label: 'Dark window' });
def('windowLit', { all: 'windowLit', hard: .4, emit: 1.6, label: 'Lit window' });
def('roof', { all: 'roof', hard: 1.4, label: 'Roofing' });
def('concrete', { all: 'concrete', hard: 3 });
def('siding', { all: 'siding', hard: 1.2, label: 'White siding' });
def('sidingBlue', { all: 'sidingBlue', hard: 1.2, label: 'Blue siding' });
def('trim', { all: 'trim', hard: 1.2, label: 'Red trim' });
def('rust', { all: 'rust', hard: 2.5, label: 'Rusted metal' });
def('crate', { all: 'crate', hard: 1, label: 'Supply crate' });
def('gravel', { all: 'gravel', hard: .6 });
def('hazard', { all: 'hazard', hard: 3, label: 'Barrier' });
def('tile', { top: 'tile', side: 'concrete', bottom: 'concrete', hard: 2, label: 'Floor tile' });
def('carpet', { top: 'carpet', side: 'concrete', bottom: 'concrete', hard: 1.5, label: 'Carpet floor' });
def('shelf', { side: 'shelf', top: 'planks', bottom: 'planks', hard: 1, label: 'Store shelf' });
def('counter', { side: 'counter', top: 'concrete', bottom: 'concrete', hard: 2 });
def('door', { all: 'door', hard: 1.2 });
def('doorC', { all: 'door', opaque: false, hidden: true, hard: 1.4, label: 'Door' });
def('doorO', { all: 'door', opaque: false, solid: false, hidden: true, hard: 1.4, label: 'Open door' });
def('bed', { all: 'planks', opaque: false, hidden: true, hard: 1.2, label: 'Bed' });
def('furn', { all: 'planks', opaque: false, hidden: true, hard: 1.2, label: 'Furniture' });
def('plant', { solid: false, opaque: false, cutout: true, plant: true, hard: 0, label: 'Grass' });
def('collide', { opaque: false, hidden: true, hard: 999 }); // invisible collider for cars and props
def('wallpaper', { all: 'wallpaper', side: 'wallpaper', top: 'plaster', bottom: 'plaster', hard: 1.2, label: 'Interior wall' });
def('plaster', { all: 'plaster', hard: 1.2, label: 'Plaster wall' });
def('bars', { all: 'bars', opaque: false, cutout: true, hard: 4, label: 'Cell bars' });
// shaped blocks (stairs, slabs, thin panels, railings, ceiling tiles): not full cubes, so never opaque; turned by the block state
const shaped = (name, shape, tex, o = {}) => def(name, { opaque: false, shape, ...(typeof tex === 'string' ? { all: tex } : tex), ...o });
shaped('concreteStair', 'stair', 'concrete', { hard: 3, label: 'Concrete stairs' }); shaped('concreteSlab', 'slab', 'concrete', { hard: 3, label: 'Concrete slab' });
shaped('plankStair', 'stair', 'planks', { hard: 1.2, label: 'Wood stairs' }); shaped('plankSlab', 'slab', 'planks', { hard: 1.2, label: 'Wood slab' });
shaped('tileSlab', 'slab', { top: 'tile', side: 'concrete', bottom: 'concrete' }, { hard: 2, label: 'Tile slab' });
shaped('plasterPanel', 'pane', 'plaster', { hard: 1, label: 'Plaster partition' }); shaped('plasterFacing', 'panel', 'plaster', { hard: 1, label: 'Plaster wall facing' });
shaped('steelRail', 'rail', 'steel', { hard: 2.5, label: 'Steel railing' }); shaped('steelStair', 'stair', 'steel', { hard: 3, label: 'Steel stairs' });
shaped('ceilTile', 'ceil', 'ceilTile', { hard: .3, label: 'Ceiling tile' });
// ---- hospital pack blocks: spawn "abandoned" (wl 2) unless painted otherwise; wear 0 is the repaired look ----
const HB = (name, tex, label, o = {}) => def(name, { ...(typeof tex === 'string' ? { all: tex } : tex), label, wl: 2, hosp: true, ...o });
const floorTex = t => ({ top: t, side: 'concrete', bottom: 'concrete' });
HB('vinylWhite', floorTex('vinylWhite'), 'Hospital vinyl tile', { hard: 2 }); HB('vinylFleck', floorTex('vinylFleck'), 'Green fleck vinyl tile', { hard: 2 });
HB('terrazzo', floorTex('terrazzo'), 'Terrazzo floor', { hard: 3 }); HB('sealedConcrete', floorTex('sealed'), 'Sealed concrete floor', { hard: 3 });
HB('rubberFloor', floorTex('rubber'), 'ER rubber floor', { hard: 2 }); HB('morgueTile', floorTex('smallTile'), 'Morgue floor tile', { hard: 2 }); HB('floorDrain', floorTex('drainTile'), 'Floor drain', { hard: 2 });
HB('drywallGreen', { all: 'dryGreen', top: 'plaster', bottom: 'plaster' }, 'Drywall, pale green', { hard: 1.2 }); HB('drywallCream', { all: 'dryCream', top: 'plaster', bottom: 'plaster' }, 'Drywall, cream', { hard: 1.2 });
HB('drywallWhite', { all: 'dryWhite', top: 'plaster', bottom: 'plaster' }, 'Drywall, white', { hard: 1.2 }); HB('wallTile', 'wallTile', 'Ceramic wall tile', { hard: 2 });
HB('wainscot', { all: 'wainscot', top: 'dryGreen', bottom: 'dryGreen' }, 'Corridor wall with handrail', { hard: 1.4 }); HB('extPanel', 'extPanel', 'Exterior concrete panel', { hard: 3 });
HB('glassBlock', 'glassBlock', 'Glass block', { hard: 1.5 }); HB('column', { all: 'column', top: 'concrete', bottom: 'concrete' }, 'Concrete column', { hard: 4 });
HB('roofGravel', { top: 'roofGravel', side: 'concrete', bottom: 'concrete' }, 'Gravel roof', { hard: 1.5 }); HB('metalWindow', 'metalWindow', 'Hospital window', { hard: .5 });
HB('elevator', { all: 'elevLow' }, 'Lift doors (lower)', { hard: 4 }); HB('elevatorTop', { all: 'elevHigh' }, 'Lift doors (upper)', { hard: 4 });
HB('elevatorJam', { all: 'elevOpenLow' }, 'Lift doors jammed open (lower)', { hard: 4 }); HB('elevatorJamTop', { all: 'elevOpenHigh' }, 'Lift doors jammed open (upper)', { hard: 4 });
shaped('steelBeam', 'beam', 'primer', { hard: 4, label: 'Steel beam', wl: 2, hosp: true }); shaped('duct', 'duct', 'duct', { hard: 1.5, label: 'Exposed duct', wl: 2, hosp: true });
shaped('ceilGrid', 'grid', 'tbar', { hard: .3, label: 'Ceiling gap (missing tile)', wl: 2, hosp: true }); shaped('ceilBroken', 'ceil', 'ceilBroken', { hard: .2, label: 'Broken ceiling tile', cutout: true, wl: 2, hosp: true });
shaped('wiredGlass', 'pane', 'wiredGlass', { hard: .6, label: 'Wired glass', cutout: true, wl: 1, hosp: true }); shaped('wiredGlassBroken', 'pane', 'wiredBroken', { hard: .4, label: 'Wired glass, smashed', cutout: true, wl: 2, hosp: true });
shaped('curtainGlass', 'pane', 'curtain', { hard: .6, label: 'Curtain wall glass', cutout: true, wl: 1, hosp: true }); shaped('curtainGlassBroken', 'pane', 'curtainBroken', { hard: .4, label: 'Curtain wall glass, smashed', cutout: true, wl: 2, hosp: true });
shaped('safetyRail', 'prail', 'ladder', { hard: 2, label: 'Yellow safety railing', wl: 2, hosp: true }); shaped('rustRail', 'prail', 'oldRail', { hard: 2, label: 'Rusty pipe railing', wl: 2, hosp: true });
shaped('grateSlab', 'slab', 'grate', { hard: 2, label: 'Steel grating (half block)', cutout: true, wl: 2, hosp: true }); shaped('grateStair', 'stair', 'grate', { hard: 2, label: 'Steel grating stairs', cutout: true, wl: 2, hosp: true });
HB('trenchDrain', { top: 'trenchX', side: 'concrete', bottom: 'concrete' }, 'Trench drain (runs east-west)', { hard: 2 }); HB('trenchDrainZ', { top: 'trenchZ', side: 'concrete', bottom: 'concrete' }, 'Trench drain (runs north-south)', { hard: 2 });
shaped('boardedWindow', 'pane', 'boarded', { hard: 1.2, label: 'Boarded-up window', cutout: true, wl: 1, hosp: true }); shaped('hazardSlab', 'slab', 'hazardYB', { hard: 3, label: 'Hazard stripe edge (half block)', wl: 2, hosp: true }); HB('hazardEdge', 'hazardYB', 'Hazard stripe edge', { hard: 3 });
shaped('ladder', 'ladder', 'ladder', { solid: false, hard: 1.5, label: 'Steel ladder', wl: 1, hosp: true, climb: true });
shaped('spandrel', 'pane', 'spandrel', { hard: 1, label: 'Curtain wall panel', wl: 1, hosp: true }); shaped('glassRail', 'grail', 'glassRail', { hard: 1.5, label: 'Glass balcony railing', cutout: true, wl: 1, hosp: true });
shaped('obsWindow', 'pane', 'obsWindow', { hard: .6, label: 'Observation window', cutout: true, wl: 1, hosp: true }); shaped('obsWindowBroken', 'pane', 'obsBroken', { hard: .4, label: 'Observation window, smashed', cutout: true, wl: 2, hosp: true });
shaped('vinylSlab', 'slab', floorTex('vinylWhite'), { hard: 2, label: 'Vinyl tile slab', wl: 2, hosp: true }); shaped('terrazzoStair', 'stair', floorTex('terrazzo'), { hard: 3, label: 'Terrazzo stairs', wl: 2, hosp: true });
// polished floors: top faces carry a sheen level 1..4 (packed into the wear attribute as shine * 8); wear and patchy grime dull it in the shader
for (const [n, sh] of [['vinylWhite', 3], ['vinylFleck', 3], ['terrazzo', 4], ['sealedConcrete', 2], ['rubberFloor', 1], ['morgueTile', 3], ['floorDrain', 3], ['vinylSlab', 3], ['terrazzoStair', 4]]) if (B[n]) DEF[B[n]].shine = sh;
shaped('drywallPanel', 'part', { all: 'dryGreen' }, { hard: 1, label: 'Partition, pale green', wl: 2, hosp: true, conn: 'part' });
// thin partitions that join up at corners, with cove base and end caps (see partBoxes); joined windows with mullions and sills (winBoxes)
shaped('partCream', 'part', { all: 'dryCream' }, { hard: 1, label: 'Partition, cream', wl: 2, hosp: true, conn: 'part' });
shaped('partRail', 'part', { all: 'partRail', top: 'dryCream' }, { hard: 1, label: 'Partition, green with bumper rail (lower row)', wl: 2, hosp: true, conn: 'part' });
shaped('partWhite', 'part', { all: 'dryWhite' }, { hard: 1, label: 'Partition, white', wl: 2, hosp: true, conn: 'part' });
shaped('partTile', 'part', { all: 'wallTile' }, { hard: 1.2, label: 'Partition, tiled', wl: 2, hosp: true, conn: 'part' });
shaped('winJoin', 'win', { all: 'winGlass' }, { hard: .6, label: 'Window, joins into one (grimy)', cutout: true, wl: 2, hosp: true, conn: 'win' });
shaped('winJoinCracked', 'win', { all: 'winCracked' }, { hard: .5, label: 'Window, joins into one (cracked)', cutout: true, wl: 2, hosp: true, conn: 'win' });
shaped('winJoinTaped', 'win', { all: 'winTaped' }, { hard: .6, label: 'Window, joins into one (taped X)', cutout: true, wl: 2, hosp: true, conn: 'win' });
shaped('winJoinSmashed', 'win', { all: 'winSmashed' }, { hard: .3, label: 'Window, joins into one (smashed)', cutout: true, wl: 3, hosp: true, conn: 'win' }); shaped('tilePanel', 'panel', 'wallTile', { hard: 1, label: 'Wall tile facing', wl: 2, hosp: true });
// plant room (batch C): pipes and ducts that join up on their own (see runMask / pipeBoxes / ductBoxes below). pr = pipe radius, pfam = which pipes join each other
shaped('pipeSteel', 'pipe', 'pipeSteel', { hard: 3, label: 'Pipe, painted steel (joins up)', wl: 2, hosp: true, conn: 'pipe', pr: .1 }); shaped('pipeFire', 'pipe', 'pipeRed', { hard: 3, label: 'Pipe, red fire main (joins up)', wl: 2, hosp: true, conn: 'pipe', pr: .12 });
shaped('pipeLagged', 'pipe', 'pipeLag', { hard: 1.5, label: 'Pipe, lagged hot water (joins up)', wl: 2, hosp: true, conn: 'pipe', pr: .15 }); shaped('pipeCopper', 'pipe', 'pipeCopper', { hard: 2, label: 'Pipe, copper medical gas (joins up)', wl: 2, hosp: true, conn: 'pipe', pr: .035, pfam: 'cu' });
shaped('pipeValve', 'pipe', 'pipeSteel', { hard: 3, label: 'Pipe with gate valve', wl: 2, hosp: true, conn: 'pipe', pr: .1, pfit: 'valve' }); shaped('pipeGauge', 'pipe', 'pipeSteel', { hard: 3, label: 'Pipe with pressure gauge', wl: 2, hosp: true, conn: 'pipe', pr: .1, pfit: 'gauge' });
shaped('ductRun', 'ductj', 'duct', { hard: 1.5, label: 'Duct, galvanized (joins up)', wl: 2, hosp: true, conn: 'duct' }); shaped('ductLagged', 'ductj', 'ductFoil', { hard: 1.2, label: 'Duct, foil insulated (joins up)', wl: 2, hosp: true, conn: 'duct', lag: true });
shaped('ductGrille', 'ductj', 'duct', { hard: 1.5, label: 'Duct with supply grille', wl: 2, hosp: true, conn: 'duct', grille: true });
// ---- Phase B1: biome blocks (Appalachian foothills, 1-3 years after the collapse). Appended so older block ids never move. ----
// Grass-type tops use '*' variants so big fields don't tile; side faces fade the top colour into soil like the v2 grass block.
def('soilDark', { top: 'soilDark*', side: 'soilDark*', bottom: 'soilDark*', hard: .6, label: 'Dark forest soil', nat: 'soil' });
def('dryDirt', { all: 'dryDirt*', hard: .6, label: 'Dry cracked dirt', nat: 'soil' });
def('mud', { all: 'mud*', hard: .5, label: 'Mud', nat: 'soil' });
def('riverMud', { all: 'riverMud*', hard: .5, label: 'River silt', nat: 'soil' });
def('clay', { top: 'clay*', side: 'claySide', bottom: 'claySide', hard: .9, label: 'Red clay bank', nat: 'soil' });
def('tilled', { top: 'tilled', side: 'soilDark1', bottom: 'soilDark1', hard: .6, label: 'Abandoned furrowed field', nat: 'soil' });
def('meadow', { top: 'meadow*', side: 'meadowSide', bottom: 'dirt', hard: .7, label: 'Meadow grass block', nat: 'grass' });
def('patchy', { top: 'patchy*', side: 'patchySide', bottom: 'dirt', hard: .7, label: 'Patchy worn grass', nat: 'grass' });
def('litter', { top: 'litter*', side: 'soilDark2', bottom: 'soilDark2', hard: .6, label: 'Forest floor, leaf litter', nat: 'grass' });
def('needles', { top: 'needles*', side: 'soilDark3', bottom: 'soilDark3', hard: .6, label: 'Forest floor, pine needles', nat: 'grass' });
def('moss', { top: 'moss*', side: 'mossSide', bottom: 'dirt', hard: .6, label: 'Mossy ground (damp shade)', nat: 'grass' });
def('limestone', { top: 'limestoneTop*', side: 'limestone*', bottom: 'limestone*', hard: 3, label: 'Limestone (layered)', nat: 'rock' });
def('rock', { all: 'rock*', hard: 3.2, label: 'Grey fieldstone', nat: 'rock' });
def('mossRock', { top: 'moss*', side: 'mossRockSide*', bottom: 'rock*', hard: 3, label: 'Mossy rock', nat: 'rock' });
def('sand', { all: 'sand*', hard: .5, label: 'River sand', nat: 'soil' });
def('wetSand', { all: 'wetSand*', hard: .5, label: 'Wet sand (waterline)', nat: 'soil' });
def('pebbles', { all: 'pebbles*', hard: .7, label: 'River pebbles', nat: 'soil' });
def('ash', { top: 'ash*', side: 'scorched1', bottom: 'dirt', hard: .5, label: 'Ash (burned ground)', nat: 'burn' });
def('scorched', { top: 'scorched*', side: 'scorched2', bottom: 'dirt', hard: .6, label: 'Scorched earth', nat: 'burn' });
// trunks and canopies
def('oakLog', { top: 'oakTop', side: 'oakBark', bottom: 'oakTop', hard: 1.6, label: 'Oak trunk', nat: 'tree' });
def('mapleLog', { top: 'oakTop', side: 'mapleBark', bottom: 'oakTop', hard: 1.6, label: 'Maple trunk', nat: 'tree' });
def('birchLog', { top: 'birchTop', side: 'birchBark', bottom: 'birchTop', hard: 1.3, label: 'Birch trunk', nat: 'tree' });
def('pineLog', { top: 'pineTop', side: 'pineBark', bottom: 'pineTop', hard: 1.4, label: 'Pine trunk', nat: 'tree' });
def('deadLog', { top: 'deadTop', side: 'deadBark', bottom: 'deadTop', hard: 1.2, label: 'Dead grey trunk', nat: 'tree' });
def('charredLog', { all: 'charred', hard: 1, label: 'Burned trunk', nat: 'burn' });
def('willowLog', { top: 'oakTop', side: 'willowBark', bottom: 'oakTop', hard: 1.3, label: 'Willow trunk', nat: 'tree' });
def('hickoryLog', { top: 'oakTop', side: 'hickoryBark', bottom: 'oakTop', hard: 1.8, label: 'Shagbark hickory trunk', nat: 'tree' });
for (const [n, t, lab] of [['oakLeaves', 'oakLeaves', 'Oak leaves'], ['mapleLeaves', 'mapleLeaves', 'Maple leaves (turning)'], ['birchLeaves', 'birchLeaves', 'Birch leaves'],
  ['pineLeaves', 'pineLeaves', 'Pine needles'], ['willowLeaves', 'willowLeaves', 'Willow leaves'], ['deadLeaves', 'deadLeaves', 'Dying brown leaves'], ['hickoryLeaves', 'hickoryLeaves', 'Hickory leaves'],
  ['oakThin', 'oakThin', 'Oak leaves, thin'], ['mapleThin', 'mapleThin', 'Maple leaves, thin'], ['birchThin', 'birchThin', 'Birch leaves, thin'], ['hickoryThin', 'hickoryThin', 'Hickory leaves, thin']])
  def(n, { all: t, opaque: false, cutout: true, hard: .25, label: lab, nat: 'leaf' });
// ground plants: cross sprites (pl = texture, ph = [min, max] height in blocks). Not solid, one block each, removable like grass.
for (const [n, pl, ph, lab, o] of [['tallGrass', 'pTallGrass*', [.8, 1.2], 'Tall grass'], ['tallGrass2', 'pSeedGrass*', [.9, 1.3], 'Tall grass, seeding'], ['fern', 'pFern*', [.6, .95], 'Fern'],
  ['reeds', 'pReeds*', [1.4, 1.8], 'Cattails and reeds'], ['deadWheat', 'pDeadWheat*', [.8, 1.1], 'Dead wheat (unharvested)'], ['deadCorn', 'pDeadCorn*', [1.7, 2.1], 'Dead corn stalks (unharvested)', { pw: .5 }],
  ['weeds', 'pWeeds*', [.6, 1], 'Weeds (thistle, dock)'], ['thorns', 'pThorns*', [.7, 1.1], 'Blackberry brambles'], ['wildflowers', 'pFlowers*', [.5, .8], 'Wildflowers'],
  ['mushrooms', 'pMushrooms*', [.3, .45], 'Mushrooms'], ['sapling', 'pSapling*', [1, 1.6], 'Sapling'], ['deadBush', 'pDeadBush*', [.7, 1.1], 'Dead bush'],
  ['shrub', 'pShrub*', [.9, 1.3], 'Leafy shrub', { pg: 'bush', pw: .62 }], ['berryBush', 'pBerryBush*', [.9, 1.2], 'Blackberry bush', { pg: 'bush', pw: .6 }], ['dryShrub', 'pDryShrub*', [.8, 1.2], 'Dry shrub', { pg: 'bush', pw: .58 }],
  ['undergrowth', 'pUnder*', [1, 1.5], 'Thick forest undergrowth', { pg: 'bush', pw: .66 }], ['dryGrass', 'pDryGrass*', [.6, 1], 'Dry grass tufts'], ['cropWeeds', 'pCropWeeds*', [.7, 1.2], 'Abandoned field (dead crop and weeds)']])
  def(n, { solid: false, opaque: false, cutout: true, plant: true, hard: 0, pl, ph, label: lab, nat: 'plant', ...(o || {}) });
// overgrowth layer: ivy hangs on the face it is put against (block state turns it), climbable like a ladder
shaped('ivy', 'vine', 'ivy*', { solid: false, cutout: true, hard: .2, label: 'Ivy, thick mature growth', climb: true, nat: 'over' });
for (const [k, lab] of [['sparse', 'Ivy, young and sparse'], ['patch', 'Ivy, small patch'], ['climb', 'Ivy, climbing stems (stack them)'], ['base', 'Ivy, growing up from the ground'], ['top', 'Ivy, top ends of the stems'],
  ['hang', 'Ivy, hanging over an edge'], ['spread', 'Ivy, spreading sideways'], ['dead', 'Ivy, dead and brown']]) shaped('ivy' + k[0].toUpperCase() + k.slice(1), 'vine', 'ivy_' + k + '*', { solid: false, cutout: true, hard: .2, label: lab, climb: k !== 'patch', nat: 'over' });
shaped('ivyCorner', 'vineL', 'ivy*', { solid: false, cutout: true, hard: .2, label: 'Ivy, wrapping round a corner', climb: true, nat: 'over' });
// Phase B3 tree parts: limbs (lying along z, the block state turns them) and upright branches for every bark, leaf tufts that soften crown edges
for (const [sp, bark, lab] of [['oak', 'oakBark', 'Oak'], ['maple', 'mapleBark', 'Maple'], ['hickory', 'hickoryBark', 'Hickory'], ['birch', 'birchBark', 'Birch'], ['pine', 'pineBark', 'Pine'], ['willow', 'willowBark', 'Willow'], ['dead', 'deadBark', 'Dead'], ['charred', 'charred', 'Burned']]) {
  shaped(sp + 'Limb', 'limb', bark, { hard: .9, label: lab + ' limb', nat: sp === 'charred' ? 'burn' : 'tree', conn: 'wood' }); shaped(sp + 'Branch', 'limbUp', bark, { hard: .9, label: lab + ' branch', nat: sp === 'charred' ? 'burn' : 'tree', conn: 'wood' }); }
for (const [n, pl, ph, lab, o] of [['oakTuft', 'pTuftOak*', [1, 1.4], 'Oak leaf tuft'], ['mapleTuft', 'pTuftMaple*', [1, 1.35], 'Maple leaf tuft'], ['hickoryTuft', 'pTuftHickory*', [1, 1.3], 'Hickory leaf tuft'],
  ['birchTuft', 'pTuftBirch*', [.8, 1.15], 'Birch leaf tuft'], ['pineTuft', 'pTuftPine*', [.8, 1.1], 'Pine bough tips', { pw: .8 }], ['deadTuft', 'pTuftDead*', [.8, 1.2], 'Dying leaves on twigs'], ['willowStrand', 'pStrand*', [1, 1.2], 'Hanging willow strands', { pg: null, pw: .55 }]])
  def(n, { solid: false, opaque: false, cutout: true, plant: true, hard: 0, pl, ph, label: lab, nat: 'leaf', pg: 'bush', pw: .72, ...(o || {}) });
// Phase B3.1: surface roots, low and half buried (lying along z, the block state turns them)
for (const [sp, bark, lab] of [['oak', 'oakBark', 'Oak'], ['maple', 'mapleBark', 'Maple'], ['hickory', 'hickoryBark', 'Hickory'], ['birch', 'birchBark', 'Birch'], ['pine', 'pineBark', 'Pine'], ['willow', 'willowBark', 'Willow'], ['dead', 'deadBark', 'Dead'], ['charred', 'charred', 'Burned']])
  shaped(sp + 'Root', 'root', bark, { hard: .8, label: lab + ' surface root', nat: sp === 'charred' ? 'burn' : 'tree', solid: false, conn: 'root' });
// Phase B3.2: maples are not all turning at once: some still fully green, some in full autumn colour
for (const [n, lab] of [['mapleGreen', 'Maple leaves, summer green'], ['mapleGreenThin', 'Maple leaves, summer green, thin'], ['mapleAutumn', 'Maple leaves, autumn red and orange'], ['mapleAutumnThin', 'Maple leaves, autumn, thin']])
  def(n, { all: n, opaque: false, cutout: true, hard: .25, label: lab, nat: 'leaf' });
// Phase B4: water. Three kinds of still-or-flowing water block, each one cell, never solid. They are meshed into their own
// see-through surface (buildChunk's third mesh, water material in render.js), not drawn as cubes. liquid: 1 river/creek
// (flowing, brown-green silt), 2 pond/ditch (still, murky), 3 swamp (still, dark tea-coloured with scum). The flow direction of a
// cell comes from flowAt (set by the generator) so saves never store it.
def('water', { all: 'waterIcon', solid: false, opaque: false, hard: 0, liquid: 1, label: 'River water', nat: 'water' });
def('waterStill', { all: 'waterIcon', solid: false, opaque: false, hard: 0, liquid: 2, label: 'Pond water (still)', nat: 'water' });
def('waterSwamp', { all: 'waterIcon', solid: false, opaque: false, hard: 0, liquid: 3, label: 'Swamp water', nat: 'water' });
// B4.1 water plants. pg 'flat' = one sheet lying on the water (lily pads, duckweed, scum); plants above water stand in it (addPlant drops them to the surface)
for (const [n, pl, ph, lab, o] of [['lilyPads', 'pLily*', [0, 0], 'Lily pads (floating)', { pg: 'flat', pw: .5 }], ['duckweed', 'pDuckweed*', [0, 0], 'Duckweed mat (floating)', { pg: 'flat', pw: .5 }],
  ['pondScum', 'pScum*', [0, 0], 'Algae scum (floating)', { pg: 'flat', pw: .5 }], ['cattails', 'pCattail*', [1.6, 2.2], 'Cattails'], ['cattailsDead', 'pCattailDead*', [1.3, 1.9], 'Cattails, dead and gone to fluff'],
  ['rushes', 'pRush*', [.8, 1.2], 'Soft rush'], ['sedge', 'pSedge*', [.55, .85], 'Sedge tussock', { pw: .55 }], ['buttonbush', 'pButtonbush*', [1.2, 1.7], 'Buttonbush (swamp shrub)', { pg: 'bush', pw: .7 }]])
  def(n, { solid: false, opaque: false, cutout: true, plant: true, hard: 0, pl, ph, label: lab, nat: 'plant', ...(o || {}) });
export const isPlant = id => id > 0 && DEF[id] !== undefined && DEF[id].plant;
export const isLiquid = id => id > 0 && DEF[id] !== undefined && DEF[id].liquid > 0;
// flowing water: (x, z) -> [dx, dz, speed m/s] or null for still water. The world generator sets it; edits never change it.
export let flowAt = null; export const setFlowAt = f => { flowAt = f; };
// Phase B6 roads: cracked asphalt (his DF_ROAD_003 crack tiles as the top). Road blocks (asphalt, cracked asphalt) carry their
// ground extras in the block state on the big lazy maps: bits 0-3 overgrowth overlay + 1 (his DF_ROAD_005), bits 4-5 paint
// (1 yellow, 2 white), bit 7 paint runs along x; bit 6 is the half-height flag every terrain block uses.
def('asphaltCracked', { top: 'crack*', side: 'asphaltSide', bottom: 'gravel', hard: 2.2, label: 'Cracked asphalt' });
// Phase B8: farm buildings, 1-3 years abandoned (farmtex.js). wl = the wear they start with (grime, peeling, damp); 0 is the repaired look.
def('barnRed', { all: 'barnRed', hard: 1.1, label: 'Barn boards, faded red', wl: 1 }); def('barnGrey', { all: 'barnGrey', hard: 1, label: 'Barn boards, weathered grey', wl: 2 });
def('barnWhite', { all: 'barnWhite', hard: 1.1, label: 'Barn boards, flaking white', wl: 1 });
def('clapboard', { all: 'clapboard', hard: 1.2, label: 'Clapboard, peeling white', wl: 1 }); def('clapYellow', { all: 'clapYellow', hard: 1.2, label: 'Clapboard, faded yellow', wl: 1 });
def('clapGreen', { all: 'clapGreen', hard: 1.2, label: 'Clapboard, faded green', wl: 1 });
def('tinRoof', { all: 'tinRoof', hard: 1.6, label: 'Corrugated tin roof', wl: 1 }); shaped('tinStair', 'stair', 'tinRoof', { hard: 1.6, label: 'Corrugated tin roof (slope)', wl: 1 });
shaped('tinSlab', 'slab', 'tinRoof', { hard: 1.6, label: 'Corrugated tin roof (half)', wl: 1 }); shaped('rustStair', 'stair', 'tinRust', { hard: 1.4, label: 'Rusted tin roof (slope)', wl: 2 });
shaped('roofStair', 'stair', 'roof', { hard: 1.4, label: 'Shingle roof (slope)', wl: 2 }); shaped('roofSlab', 'slab', 'roof', { hard: 1.4, label: 'Shingle roof (half)', wl: 2 });
def('galvanized', { all: 'galv', hard: 2.2, label: 'Galvanized steel (grain bin)', wl: 1 }); def('siloStave', { all: 'siloStave', top: 'concrete', bottom: 'concrete', hard: 3, label: 'Concrete silo staves', wl: 1 });
def('hayBale', { top: 'hayTop', side: 'haySide', bottom: 'hayTop', hard: .5, label: 'Hay bale, square (old)' }); def('strawFloor', { top: 'straw', side: 'dirt', bottom: 'dirt', hard: .6, label: 'Barn floor, old straw' });
shaped('fencePost', 'post', 'fenceWood', { hard: 1, label: 'Fence post' }); shaped('fenceRail', 'rail', 'fenceWood', { hard: .8, label: 'Wood fence rails' });
// Riverside General Hospital facades (hosptex.js): old brick wing, white precast tower, cast stone trim. wl = starting wear.
HB('oldBrick', 'oldBrick', 'Old red brick (hospital wing)', { hard: 2.6, wl: 2 }); HB('precastWhite', 'precastWhite', 'Precast panel, white (hospital tower)', { hard: 3, wl: 1 });
HB('castStone', 'castStone', 'Cast stone trim (sills, bands, cornice)', { hard: 3, wl: 1 });
shaped('rustRailStair', 'prailS', 'oldRail', { hard: 2, label: 'Rusty pipe railing, stair slope', wl: 2, hosp: true });
// Interior wall finishes (fintex.js). A wall or partition block carries one finish per side in its state: bits 2-4 for the faces looking
// toward -x/-z, bits 5-7 for the faces looking toward +x/+z (0 = the block's own texture). The bottom row of a finished run (no same finish
// below) gets the 'Lo' layer with the skirting, dado or wainscot; rows above get 'Hi'. Bits 0-1 stay free for rotation.
export const FINISHES = [null, ['green', 'Two-tone green paint'], ['wood', 'Oak wainscot'], ['tile', 'White glazed tile'], ['paper', 'Nursery wallpaper'], ['vinyl', 'Vinyl with crash rail'], ['lead', 'Lead-lined (radiology)'], ['block', 'Painted block']];
export const finOf = (st, neg) => (st >> (neg ? 2 : 5)) & 7, withFin = (st, neg, f) => (st & ~(7 << (neg ? 2 : 5))) | (f << (neg ? 2 : 5));
for (const n of ['drywallPanel', 'partCream', 'partRail', 'partWhite', 'partTile', 'drywallWhite', 'wallTile', 'oldBrick', 'precastWhite', 'concrete', 'galvanized', 'column', 'castStone']) if (B[n] !== undefined && !DEF[B[n]].road) DEF[B[n]].fin = true; // sits beside a stair block; the rail falls toward local +x, so a flight's pieces join up
const LAB = n => n.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
DEF.forEach(d => { if (!d.label) d.label = LAB(d.name); d.terr = !d.shape && !d.conn && (d.nat === 'soil' || d.nat === 'grass' || d.nat === 'rock'); });
for (const n of ['asphalt', 'asphaltCracked', 'gravel']) DEF[B[n]].terr = true; /* graded roads step in half blocks */ DEF[B.asphalt].road = DEF[B.asphaltCracked].road = true;
export const ROAD_OV = 15, ROAD_PAINT = 48, ROAD_X = 128;
for (const n of ['extPanel', 'drywallGreen', 'drywallCream', 'drywallWhite', 'wainscot', 'column', 'wallpaper', 'plaster', 'brick', 'brickBrown', 'siding', 'sidingBlue', 'concrete', 'planks', 'trim', 'boards', 'window', 'windowLit', 'rust', 'barnRed', 'barnGrey', 'barnWhite', 'clapboard', 'clapYellow', 'clapGreen', 'siloStave', 'galvanized', 'oldBrick', 'precastWhite', 'castStone']) DEF[B[n]].grime = true; // wall streaks in the shader

// ---- storage ----
// Blocks live in sparse 16 x 16 x 16 sections (Phase A2): a section exists only once something non-air is put in it, so open sky and
// empty plot space cost nothing. Sections are found by their integer section coordinates, which may be negative, so storage has no
// edge of its own; the world box (W, H, D) is only enforced by inb() until worlds stop having one. get/set keep their names.
export const SEC = 16; const SEC3 = 4096;
export const sections = new Map(); // key secKey(sx, sy, sz) -> Uint8Array(4096), index ((y & 15) * 16 + (z & 15)) * 16 + (x & 15)
export const secKey = (sx, sy, sz) => ((sy + 512) * 8192 + (sz + 4096)) * 8192 + (sx + 4096); // +-65 km across, +-8 km up and down
let lastK = -1, lastS = null; // one-entry cache: neighbouring lookups nearly always hit the same section
const secAt = k => { if (k === lastK) return lastS; lastK = k; return (lastS = sections.get(k) || null); };
const ix = (x, y, z) => (y * D + z) * W + x; // flat cell number: still what saves and wear/state maps use for a cell
export const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
export const get = (x, y, z) => { if (!inb(x, y, z)) return y < 0 ? B.bedrock : 0; const s = secAt(secKey(x >> 4, y >> 4, z >> 4)); if (s) return s[((y & 15) * 16 + (z & 15)) * 16 + (x & 15)];
  return (unloaded.size || lazy) && loadColumn(x >> 4, z >> 4) ? get(x, y, z) : 0; }; // an unloaded column comes back the moment anything looks at it (A6)
export const set = (x, y, z, v) => { if (!inb(x, y, z)) return; if (trackCols) dirtyCols.add(colN(x >> 4, z >> 4)); const k = secKey(x >> 4, y >> 4, z >> 4); let s = secAt(k); if (!s && (unloaded.size || lazy) && loadColumn(x >> 4, z >> 4)) s = secAt(k); if (!s) { if (!v) return; s = new Uint8Array(SEC3); sections.set(k, s); lastK = k; lastS = s; } s[((y & 15) * 16 + (z & 15)) * 16 + (x & 15)] = v; };
// Phase A4: every lasting thing (door, furniture) has a permanent id. Generated things get one from what and where they were made,
// which comes out the same on every load; things placed later keep the one they were given (templates and project saves carry it).
// Saves, containers and multiplayer messages refer to these ids, never to positions in a list.
export const byId = new Map();
export function idOf(o, kind) { if (o.id && byId.get(o.id) === o) return o.id;
  if (o.id && !byId.has(o.id)) { byId.set(o.id, o); return o.id; }
  const base = kind + '_' + Math.floor(o.x) + '_' + Math.floor(o.y) + '_' + Math.floor(o.z); let id = base, n = 1; while (byId.has(id) && byId.get(id) !== o) id = base + '_' + (++n); o.id = id; byId.set(id, o); return id; }
export function ensureIds() { byId.clear(); for (const d of doors) idOf(d, 'door'); for (const f of furniture) idOf(f, 'furn'); }
export const findId = id => { const o = byId.get(id); if (o) return o; ensureIds(); return byId.get(id) || null; };
export function clearBlocks() { sections.clear(); unloaded.clear(); dirtyCols.clear(); lastK = -1; lastS = null; if (lzBits) { lzBits.fill(0); lzSrc.clear(); colSt.clear(); } }
// saves: a copy of every section, and the changed cells between two sets of sections as [flat cell, block] pairs (same format as before A2)
export function copyBlocks() { const m = new Map(); for (const [k, s] of sections) m.set(k, s.slice()); return m; }
const unKey = k => { const sx = k % 8192 - 4096, r = Math.floor(k / 8192), sz = r % 8192 - 4096, sy = Math.floor(r / 8192) - 512; return [sx, sy, sz]; };
export function diffBlocks(base) { const out = [], seen = new Set();
  const cmp = (k, a, b) => { const [sx, sy, sz] = unKey(k); for (let i = 0; i < SEC3; i++) { const va = a ? a[i] : 0, vb = b ? b[i] : 0; if (va === vb) continue; const x = sx * 16 + (i & 15), z = sz * 16 + ((i >> 4) & 15), y = sy * 16 + (i >> 8); if (inb(x, y, z)) out.push(ix(x, y, z), va); } };
  for (const [k, s] of sections) { seen.add(k); cmp(k, s, base.get(k)); } for (const [k, b] of base) if (!seen.has(k)) cmp(k, null, b); return out; }
export const setCell = (i, v) => { const x = i % W, r = (i - x) / W, z = r % D, y = (r - z) / D; set(x, y, z, v); };
// Phase A6: columns (16 x 16 cells, every height) can be unloaded. Their edits are kept as a short diff against the column
// source (what the generator made, never edited) and the blocks are freed; loadColumn rebuilds them on first touch.
// dirtyCols lists columns changed since the last save, so a save writes only those.
const SY0 = -8, SY1 = 31; // section rows a column can have (-128 m .. +512 m)
export const colN = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
export const colXZ = n => [Math.floor(n / 65536) - 32768, n % 65536 - 32768];
export const unloaded = new Map(); // colN -> [local cell, block, ...] against the column source
export const dirtyCols = new Set(); let trackCols = false;
export const trackColumns = on => { trackCols = !!on; dirtyCols.clear(); };
let colSource = null; export const setColSource = f => { colSource = f; }; // (cx, cz) -> Map(sy -> Uint8Array) or null
const cellLi = (sy, i) => (sy - SY0) * SEC3 + i;
export function columnPairs(cx, cz) { const n = colN(cx, cz); if (unloaded.has(n)) return unloaded.get(n).slice(); if (lazy && !lazyIn(cx, cz)) return [];
  const src = lazy ? lzSrc.get(n).secs : colSource ? colSource(cx, cz) : null, out = [];
  for (let sy = SY0; sy <= SY1; sy++) { const a = sections.get(secKey(cx, sy, cz)), b = src && src.get(sy); if (!a && !b) continue; for (let i = 0; i < SEC3; i++) { const va = a ? a[i] : 0, vb = b ? b[i] : 0; if (va !== vb) out.push(cellLi(sy, i), va); } }
  if (lazy) { const g = new Map(), st = lzSrc.get(n).st, cur = colSt.get(n); for (let j = 0; j < st.length; j += 2) g.set(st[j], st[j + 1]);
    if (cur) for (const k of cur) { const li = keyLi(k), v = bst.get(k) || 0; if (g.get(li) !== v) out.push(li + STATE_OFS, v); g.delete(li); }
    for (const [li] of g) out.push(li + STATE_OFS, 0); } /* lazy worlds keep block states (half blocks, rails) with the column */
  return out; }
export function unloadColumn(cx, cz) { const n = colN(cx, cz); if (lazy) { if (!lazyIn(cx, cz)) return false; const d = columnPairs(cx, cz);
    for (let sy = SY0; sy <= SY1; sy++) sections.delete(secKey(cx, sy, cz)); lastK = -1; lastS = null; const cs = colSt.get(n); if (cs) { for (const k of cs) bst.delete(k); colSt.delete(n); }
    lzSrc.delete(n); lzBits[cz * NXC + cx] = 0; if (d.length) unloaded.set(n, d); else unloaded.delete(n); lazy.onUnload(cx, cz); return true; }
  if (unloaded.has(n) || !colSource) return false; const d = columnPairs(cx, cz);
  for (let sy = SY0; sy <= SY1; sy++) sections.delete(secKey(cx, sy, cz)); lastK = -1; lastS = null; unloaded.set(n, d); return true; }
export function loadColumn(cx, cz) { const n = colN(cx, cz);
  if (lazy) { if (cx < 0 || cz < 0 || cx >= NXC || cz >= NZC || lzBits[cz * NXC + cx]) return false; const d = unloaded.get(n); unloaded.delete(n); const src = lazy.take(cx, cz);
    lzBits[cz * NXC + cx] = 1; lzSrc.set(n, src); for (const [sy, a] of src.secs) sections.set(secKey(cx, sy, cz), a.slice()); lastK = -1; lastS = null;
    for (let j = 0; j < src.st.length; j += 2) stPut(liKey(cx, cz, src.st[j]), src.st[j + 1]); if (d) rawPairs(cx, cz, d); lazy.onLoad(cx, cz, src); return true; }
  const d = unloaded.get(n); if (!d) return false; unloaded.delete(n); const src = colSource ? colSource(cx, cz) : null;
  if (src) for (const [sy, a] of src) sections.set(secKey(cx, sy, cz), a.slice());
  rawPairs(cx, cz, d); lastK = -1; lastS = null; return true; }
function rawPairs(cx, cz, d) { for (let j = 0; j < d.length; j += 2) { if (d[j] >= STATE_OFS) { stPut(liKey(cx, cz, d[j] - STATE_OFS), d[j + 1]); continue; } const sy = Math.floor(d[j] / SEC3) + SY0, i = d[j] % SEC3, k = secKey(cx, sy, cz); let s = sections.get(k); if (!s) { s = new Uint8Array(SEC3); sections.set(k, s); } s[i] = d[j + 1]; } lastK = -1; lastS = null; }
// a saved column's pairs back into the world (on top of what is there, like the old flat diff). Lazy worlds keep a column that is
// not built yet as a diff, so loading a save never builds the whole map.
export function applyColumn(cx, cz, d, map) { const m = (j) => d[j] >= STATE_OFS ? d[j + 1] : map ? map[d[j + 1]] ?? 0 : d[j + 1];
  if (lazy && !lazyIn(cx, cz)) { const n = colN(cx, cz), o = unloaded.get(n) || [], add = []; for (let j = 0; j < d.length; j += 2) add.push(d[j], m(j)); unloaded.set(n, o.concat(add)); return; }
  for (let j = 0; j < d.length; j += 2) { const v = m(j); if (d[j] >= STATE_OFS) { const k = liKey(cx, cz, d[j] - STATE_OFS), x = k % W, z = Math.floor(k / W) % D, y = Math.floor(k / (W * D)); setState(x, y, z, v); continue; }
    const sy = Math.floor(d[j] / SEC3) + SY0, i = d[j] % SEC3; set(cx * 16 + (i & 15), sy * 16 + (i >> 8), cz * 16 + ((i >> 4) & 15), v); } }
// Phase B5 lazy columns: the generator hands over a column (block sections + block states) the first time anything touches it
export const STATE_OFS = 1 << 22; // state entries in a column diff sit above every block cell number
let lazy = null; export const setLazy = o => { lazy = o; };
const NXC = Math.ceil(W / 16), NZC = Math.ceil(D / 16), lzBits = LAZY ? new Uint8Array(NXC * NZC) : null, lzSrc = new Map(), colSt = new Map();
export const lazyIn = (cx, cz) => !!lzBits && cx >= 0 && cz >= 0 && cx < NXC && cz < NZC && lzBits[cz * NXC + cx] === 1;
export const lazyCount = () => lzSrc.size;
const liKey = (cx, cz, li) => { const sy = Math.floor(li / SEC3) + SY0, i = li % SEC3, x = cx * 16 + (i & 15), z = cz * 16 + ((i >> 4) & 15), y = sy * 16 + (i >> 8); return (y * D + z) * W + x; };
const keyLi = k => { const x = k % W, z = Math.floor(k / W) % D, y = Math.floor(k / (W * D)); return ((y >> 4) - SY0) * SEC3 + ((y & 15) * 16 + (z & 15)) * 16 + (x & 15); };
function stPut(k, v) { if (!LAZY) { if (v) bst.set(k, v); else bst.delete(k); return; } const x = k % W, z = Math.floor(k / W) % D, n = colN(x >> 4, z >> 4); let c = colSt.get(n);
  if (v) { bst.set(k, v & 255); if (!c) colSt.set(n, c = new Set()); c.add(k); } else { bst.delete(k); if (c) c.delete(k); } }
// every column that has blocks now or had them when generated (for a full save)
export function knownColumns(extra) { const c = new Set(unloaded.keys()); for (const k of sections.keys()) { const [sx, , sz] = unKey(k); c.add(colN(sx, sz)); } if (extra) for (const n of extra) c.add(n); return c; }
// drop columns far from every point (in chunks, square distance); returns how many went
export function unloadFar(points, keep) { const near = (cx, cz) => points.some(([x, z]) => Math.max(Math.abs((x >> 4) - cx), Math.abs((z >> 4) - cz)) <= keep); let n = 0;
  const loaded = new Set(); for (const k of sections.keys()) { const [sx, , sz] = unKey(k); loaded.add(colN(sx, sz)); }
  for (const c of loaded) { const [cx, cz] = colXZ(c); if (!near(cx, cz) && unloadColumn(cx, cz)) n++; } return n; }
// the world's seed from its manifest (Phase A5). Classic Riverside ignores it; seeded generators read it through manifest.rng
export let worldSeed = 0; export const setSeed = v => { worldSeed = v >>> 0; };
export const blockStats = () => { let n = 0; for (const s of sections.values()) n++; return { unloaded: unloaded.size, sections: n, kb: Math.round(n * SEC3 / 1024), flatKb: Math.round(W * H * D / 1024) }; };
export const solid = (x, y, z) => { const v = get(x, y, z); return v !== 0 && DEF[v].solid; };
// per-column ground extras on the surface block at y = GY: crack layer, overgrowth overlay, paint decal
const N2 = LAZY ? 1 : W * D; // road overlays are Classic Riverside only: big lazy maps don't carry a per-metre copy of them
export const crack = new Int8Array(N2).fill(-1), ovl = new Int8Array(N2).fill(-1), dec = new Int8Array(N2).fill(-1);
// wear layer: how decayed each block looks (dirt, peeling paint, water stains, mold, soot, cracks), drawn in the world shader.
// Sparse: only blocks someone painted are stored. Value = level (0 clean/repaired .. 4 ruined) + kinds mask * 8
// (mask bits 1 mold, 2 water, 4 soot, 8 cracks, 16 peeling; mask 0 = every kind, placed by noise). Unpainted blocks use DEF.wl.
export const wear = new Map();
export const WEAR_LEVELS = ['Clean', 'Worn', 'Abandoned', 'Severe', 'Ruined'], WEAR_KINDS = [['mold', 'Mold'], ['water', 'Water stains'], ['soot', 'Soot'], ['crack', 'Cracks'], ['peel', 'Peeling paint']];
export const cellKey = (x, y, z) => (y * D + z) * W + x;
export const getWear = (x, y, z) => wear.get(cellKey(x, y, z));
export const setWear = (x, y, z, v) => { if (!inb(x, y, z)) return; if (v === undefined || v === null || v < 0) wear.delete(cellKey(x, y, z)); else wear.set(cellKey(x, y, z), v & 255); };
// what the shader gets for a block: -1 none, else the packed value (explicit, or the block's default level with every kind)
export const wearOf = (x, y, z, id) => { const v = wear.get(cellKey(x, y, z)); return v !== undefined ? v : (DEF[id].wl || 0); };
// block states and shapes. A state byte per cell (sparse): bits 0-1 = turn (0 high side / panel to the north -z, 1 west -x, 2 south, 3 east;
// one turn maps (x, z) -> (z, 1 - x) inside the cell), bit 2 = upside down (top slab, ceiling stairs).
export const bst = new Map();
export const getState = (x, y, z) => bst.get(cellKey(x, y, z)) || 0;
export const setState = (x, y, z, v) => { if (!inb(x, y, z)) return; if (LAZY) { stPut(cellKey(x, y, z), v & 255); return; } if (!v) bst.delete(cellKey(x, y, z)); else bst.set(cellKey(x, y, z), v & 255); };
// boxes in cell units [x0, y0, z0, x1, y1, z1] for state 0. vis = what is drawn when it differs from what you bump into.
export const SHAPES = { limb: [[.32, .32, 0, .68, .68, 1]], limbUp: [[.32, 0, .32, .68, 1, .68]], root: [[.28, 0, 0, .72, .34, 1]], pipe: [[.4, .4, 0, .6, .6, 1]], ductj: [[.1, .2, 0, .9, .8, 1]], slab: [[0, 0, 0, 1, .5, 1]], post: [[.38, 0, .38, .62, 1, .62]], stair: [[0, 0, 0, 1, .5, 1], [0, .5, 0, 1, 1, .5]], pane: [[0, 0, .4375, 1, 1, .5625]], panel: [[0, 0, 0, 1, 1, .125]],
  ceil: [[0, .875, 0, 1, 1, 1]], rail: [[0, 0, 0, 1, 1.1, .12]], grail: [[0, 0, 0, 1, 1.1, .14]], ladder: [[.08, 0, 0, .92, 1, .1]], vine: [[0, 0, 0, 1, 1, .06]], vineL: [[0, 0, 0, 1, 1, .06], [0, 0, 0, .06, 1, 1]], prail: [[0, 0, 0, 1, 1.1, .12]], prailS: [[0, 0, 0, 1, 1.9, .12]], part: [[0, 0, .4375, 1, 1, .5625]], win: [[0, 0, .4, 1, 1, .6]],
  beam: [[0, .84, .22, 1, 1, .78], [0, .16, .45, 1, .84, .55], [0, 0, .22, 1, .16, .78]], duct: [[0, .18, .1, 1, .82, .9]],
  grid: [[0, .9, 0, 1, .95, .05], [0, .9, .95, 1, .95, 1], [0, .9, 0, .05, .95, 1], [.95, .9, 0, 1, .95, 1], [0, .9, .475, 1, .95, .525]] };
export const SHAPE_VIS = { prailS: [[0.0, 1.815, .03, 0.1, 1.885, .11], [0.0, 1.375, .045, 0.1, 1.425, .095], [0.1, 1.715, .03, 0.2, 1.785, .11], [0.1, 1.275, .045, 0.2, 1.325, .095], [0.2, 1.615, .03, 0.3, 1.685, .11], [0.2, 1.175, .045, 0.3, 1.225, .095], [0.3, 1.515, .03, 0.4, 1.585, .11], [0.3, 1.075, .045, 0.4, 1.125, .095], [0.4, 1.415, .03, 0.5, 1.485, .11], [0.4, 0.975, .045, 0.5, 1.025, .095], [0.5, 1.315, .03, 0.6, 1.385, .11], [0.5, 0.875, .045, 0.6, 0.925, .095], [0.6, 1.215, .03, 0.7, 1.285, .11], [0.6, 0.775, .045, 0.7, 0.825, .095], [0.7, 1.115, .03, 0.8, 1.185, .11], [0.7, 0.675, .045, 0.8, 0.725, .095], [0.8, 1.015, .03, 0.9, 1.085, .11], [0.8, 0.575, .045, 0.9, 0.625, .095], [0.9, 0.915, .03, 1.0, 0.985, .11], [0.9, 0.475, .045, 1.0, 0.525, .095], [.02, 1, .04, .09, 1.9, .1], [.91, .5, .04, .98, .95, .1]], /* stair handrail: falls 1 m across the block, so pieces on a flight join into one line */ vine: [[0, 0, .015, 1, 1, .015]], vineL: [[0, 0, .015, 1, 1, .015], [.015, 0, 0, .015, 1, 1]], prail: [[.02, 0, .04, .09, 1.06, .1], [0, 1, .03, 1, 1.07, .11], [0, .52, .045, 1, .57, .095], [0, 0, .02, .11, .03, .12]], ladder: [[.12, 0, .01, .2, 1, .09], [.8, 0, .01, .88, 1, .09], [.2, .1, .03, .8, .15, .08], [.2, .35, .03, .8, .4, .08], [.2, .6, .03, .8, .65, .08], [.2, .85, .03, .8, .9, .08], [.1, .45, 0, .22, .5, .02], [.78, .45, 0, .9, .5, .02]], grail: [[.04, 0, .04, .1, 1.02, .13], [.9, 0, .04, .96, 1.02, .13], [0, .06, .075, 1, .94, .095], [0, .94, .03, 1, 1.03, .14], [0, 0, .05, 1, .06, .12]], rail: [[.06, 0, .03, .14, 1.02, .11], [.86, 0, .03, .94, 1.02, .11], [0, .98, .02, 1, 1.06, .12], [0, .5, .05, 1, .55, .09], [.46, 0, .05, .54, .5, .09]] };
const FULL = [[0, 0, 0, 1, 1, 1]];
function turnBox(b, o, flip) { let [x0, y0, z0, x1, y1, z1] = b; if (flip) [y0, y1] = [1 - y1, 1 - y0];
  for (let i = 0; i < o; i++) [x0, z0, x1, z1] = [z0, 1 - x1, z1, 1 - x0]; return [x0, y0, z0, x1, y1, z1]; }
const boxCache = new Map();
export function shapeBoxes(id, st, vis) { const sh = DEF[id].shape; if (!sh) return FULL; const k = (id * 16 + (st & 7)) * 2 + (vis ? 1 : 0); let r = boxCache.get(k);
  if (!r) { r = ((vis && SHAPE_VIS[sh]) || SHAPES[sh]).map(b => turnBox(b, st & 3, st & 4)); boxCache.set(k, r); } return r; }
// joining pieces (DEF.conn): drawn from their neighbours, so a run of them reads as one installed piece.
// 'part' = thin partition wall: arms reach every partition, wall, door or glass pane next to it (L, T and cross corners),
//   rubber cove base on both faces, aluminium end cap where a run stops in open air.
// 'win' = joined window: grimy glass in the middle of the wall, mullions between window blocks side by side, transom bars
//   between stacked ones, frame and reveal where the run ends, a sill across the wall depth (sticking out both faces) under the bottom row.
// Box element 6 (optional) = texture layer name for that box. State bit 0 = the axis the piece was placed along.
const isPart = nb => nb && (DEF[nb].conn === 'part' || DEF[nb].conn === 'win' || nb === B.doorC || nb === B.doorO || DEF[nb].shape === 'pane' || (DEF[nb].solid && DEF[nb].opaque && !DEF[nb].shape));
const swapXZ = b => [b[2], b[1], b[0], b[5], b[4], b[3], b[6]];
const connCache = new Map();
function partBoxes(id, mask, vis) { // mask bits: 1 west (-x), 2 east (+x), 4 north (-z), 8 south (+z); 16/32/64/128 = that side ends in open air (cap)
  const T0 = .4375, T1 = .5625, cb = DEF[id].base || 'coveBase', out = [[T0, 0, T0, T1, 1, T1]];
  if (mask & 1) out.push([0, 0, T0, T0, 1, T1]); if (mask & 2) out.push([T1, 0, T0, 1, 1, T1]); if (mask & 4) out.push([T0, 0, 0, T1, 1, T0]); if (mask & 8) out.push([T0, 0, T1, T1, 1, 1]);
  if (!vis) return out; const g = .028, h = .1;
  if (!(mask & 512)) { out.push([T0 - g, 0, T0 - g, T1 + g, h, T1 + g, cb]);
  if (mask & 1) out.push([0, 0, T0 - g, T0, h, T1 + g, cb]); if (mask & 2) out.push([T1, 0, T0 - g, 1, h, T1 + g, cb]); if (mask & 4) out.push([T0 - g, 0, 0, T1 + g, h, T0, cb]); if (mask & 8) out.push([T0 - g, 0, T1, T1 + g, h, 1, cb]); }
  const c = .018, cap = 'endCap'; if (mask & 16) out.push([-c, 0, T0 - c, .012, 1, T1 + c, cap]); if (mask & 32) out.push([.988, 0, T0 - c, 1 + c, 1, T1 + c, cap]);
  if (mask & 64) out.push([T0 - c, 0, -c, T1 + c, 1, .012, cap]); if (mask & 128) out.push([T0 - c, 0, .988, T1 + c, 1, 1 + c, cap]); return out; }
function winBoxes(id, mask, axisZ, vis) { // local: glass runs along x, wall depth along z. mask bits: 1 window left, 2 window right, 4 window below, 8 window above
  const fr = DEF[id].frame || 'winFrame', sill = 'winSill', out = [];
  if (!vis) out.push([0, 0, .4, 1, 1, .6]); else {
    out.push([0, 0, .485, 1, 1, .515]); // glass (cutout layer of the block)
    const L = mask & 1, R = mask & 2, Dn = mask & 4, Up = mask & 8;
    out.push(L ? [0, 0, .44, .03, 1, .56, fr] : [0, 0, .36, .075, 1, .64, fr]); out.push(R ? [.97, 0, .44, 1, 1, .56, fr] : [.925, 0, .36, 1, 1, .64, fr]);
    out.push(Dn ? [0, 0, .45, 1, .025, .55, fr] : [0, .05, .36, 1, .12, .64, fr]); out.push(Up ? [0, .975, .45, 1, 1, .55, fr] : [0, .93, .36, 1, 1, .64, fr]);
    if (!Dn) { out.push([-.02, 0, -.06, 1.02, .05, 1.06, sill]); out.push([0, .05, .36, 1, .07, .64, sill]); } // sill board through the wall, nosing on both faces
    }
  return axisZ ? out.map(swapXZ) : out; }
// 'pipe' and 'duct' runs: arms reach every pipe (same family) or duct in the six cells around. A lone piece runs along the axis it was placed on,
// a piece with one neighbour carries straight on (into the wall or slab). Fittings come by themselves: a cast fitting where a run turns or tees,
// a flange every third metre of straight pipe, joint flanges on ducts, a hanger to the slab when a horizontal run sits right under it.
// mask bits: 1 -x, 2 +x, 4 -z, 8 +z, 16 -y, 32 +y, 64 hanger, 128 flange
const D6 = [[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0]], AX6 = [0, 0, 2, 2, 1, 1];
function runMask(id, x, y, z) { const d = DEF[id], fam = d.pfam || 'st', same = d.conn === 'pipe' ? nb => nb && DEF[nb].conn === 'pipe' && (DEF[nb].pfam || 'st') === fam : nb => nb && DEF[nb].conn === 'duct'; let m = 0, n = 0;
  D6.forEach(([dx, dy, dz], i) => { if (same(get(x + dx, y + dy, z + dz))) { m |= 1 << i; n++; } });
  if (n === 0) m = getState(x, y, z) & 1 ? 12 : 3; else if (n === 1) m |= 1 << (Math.log2(m) ^ 1);
  const ab = get(x, y + 1, z), str = m === 3 || m === 12; if (!(m & 48) && ab && DEF[ab].solid && !DEF[ab].conn && (!str || (m === 3 ? x : z) % 2 === 0)) m |= 64; // hangers every 2 m, and at every bend
  if (d.conn === 'pipe' && (m === 3 || m === 12 || m === 48) && (m === 3 ? x : m === 12 ? z : y) % 3 === 0) m |= 128; return m; }
// a box along axis ax from lo to hi, with the two cross-section ranges given for the other axes (in x, y, z order)
const axBox = (ax, lo, hi, c, layer) => { const b = [0, 0, 0, 0, 0, 0], o = [0, 1, 2].filter(t => t !== ax); b[ax] = lo; b[ax + 3] = hi; b[o[0]] = c[0]; b[o[0] + 3] = c[1]; b[o[1]] = c[2]; b[o[1] + 3] = c[3]; if (layer) b.push(layer); return b; };
function pipeBoxes(id, mask, vis) { const d = DEF[id], R = d.pr || .1, k = R * .62, c = .5, out = [], arms = mask & 63, straight = arms === 3 || arms === 12 || arms === 48;
  const oct = (ax, lo, hi, g = 0, layer) => { out.push(axBox(ax, lo, hi, [c - R - g, c + R + g, c - k - g, c + k + g], layer)); if (vis) out.push(axBox(ax, lo, hi, [c - k - g, c + k + g, c - R - g, c + R + g], layer)); };
  if (straight) oct(AX6[Math.log2(arms & -arms)], 0, 1); else for (let i = 0; i < 6; i++) if (arms & (1 << i)) oct(AX6[i], i & 1 ? c : 0, i & 1 ? 1 : c);
  if (!vis) return out; const ax = straight ? AX6[Math.log2(arms & -arms)] : -1, fit = 'pipeFit';
  if (!straight) { const g = R + Math.max(.025, R * .3); out.push([c - g, c - g, c - g, c + g, c + g, c + g, fit]); }
  if (straight && (mask & 128) && !d.pfit) { oct(ax, c - .025, c + .025, Math.max(.03, R * .5), fit); }
  if (straight && d.pfit) { const up = ax === 1 ? 2 : 1, side = ax === 0 ? 2 : 0; oct(ax, c - .15, c + .15, .04, fit); oct(ax, c - .19, c - .15, .07, fit); oct(ax, c + .15, c + .19, .07, fit); // valve body with its end flanges
    const top = c + R + .04, post = (a0, a1, b0, b1, lo, hi, layer) => { const b = [0, 0, 0, 0, 0, 0]; b[up] = lo; b[up + 3] = hi; b[ax] = a0; b[ax + 3] = a1; b[side] = b0; b[side + 3] = b1; b.push(layer); out.push(b); };
    if (d.pfit === 'valve') { post(c - .05, c + .05, c - .05, c + .05, top, top + .1, fit); post(c - .018, c + .018, c - .018, c + .018, top + .1, top + .26, 'hanger'); const w = .15, t = top + .22; // bonnet, stem, handwheel
      post(c - w, c + w, c - w, c - w + .035, t, t + .03, 'valveRed'); post(c - w, c + w, c + w - .035, c + w, t, t + .03, 'valveRed'); post(c - w, c - w + .035, c - w, c + w, t, t + .03, 'valveRed'); post(c + w - .035, c + w, c - w, c + w, t, t + .03, 'valveRed'); post(c - .02, c + .02, c - w, c + w, t, t + .03, 'valveRed'); }
    else { post(c - .015, c + .015, c - .015, c + .015, top, top + .1, 'hanger'); post(c - .1, c + .1, c - .03, c + .03, top + .1, top + .3, fit); const fz = [0, 0, 0, 0, 0, 0]; fz[up] = top + .11; fz[up + 3] = top + .29; fz[ax] = c - .09; fz[ax + 3] = c + .09; fz[side] = c + .03; fz[side + 3] = c + .034; fz.push('gaugeFace'); out.push(fz); } } // gauge dial faces sideways
  if (mask & 64) { const ha = (arms & 3) ? 0 : 2, p = straight ? .22 : .5; out.push([...(ha === 0 ? [p - .02, c + R, c - .015, p + .02, 1, c + .015] : [c - .015, c + R, p - .02, c + .015, 1, p + .02]), 'hanger']); if (straight) oct(ha, p - .025, p + .025, .015, 'hanger'); }
  return out; }
function ductBoxes(id, mask, vis) { const d = DEF[id], arms = mask & 63, straight = arms === 3 || arms === 12 || arms === 48, out = [], W0 = .1, W1 = .9, H0 = .2, H1 = .8;
  const sec = ax => ax === 0 ? [H0, H1, W0, W1] : ax === 2 ? [W0, W1, H0, H1] : [W0, W1, .2, .8], grow = (q, g) => [q[0] - g, q[1] + g, q[2] - g, q[3] + g];
  if (straight) out.push(axBox(AX6[Math.log2(arms & -arms)], 0, 1, sec(AX6[Math.log2(arms & -arms)])));
  else { out.push([W0, H0, W0, W1, H1, W1]); for (let i = 0; i < 6; i++) if (arms & (1 << i)) { const ax = AX6[i]; out.push(axBox(ax, i & 1 ? .5 : 0, i & 1 ? 1 : .5, sec(ax))); } }
  if (!vis) return out;
  for (const i of [1, 3, 5]) if (arms & (1 << i)) { const ax = AX6[i]; out.push(axBox(ax, d.lag ? .9 : .955, 1, grow(sec(ax), d.lag ? .008 : .035), d.lag ? 'foilTape' : 'ductFlange')); } // a joint at each + face, so every joint is drawn once
  if (d.grille && straight) { if (arms & 48) out.push([.25, .25, .8, .75, .75, .815, 'grille']); else out.push([.2, H0 - .015, .2, .8, H0, .8, 'grille']); }
  if (mask & 64) { const alongX = (arms & 3) || !(arms & 12), p = straight ? .5 : .5; // trapeze hanger: an angle under the duct, two rods up to the slab
    if (alongX) out.push([p - .04, H0 - .05, W0 - .07, p + .04, H0, W1 + .07, 'hanger'], [p - .015, H0 - .05, W0 - .055, p + .015, 1, W0 - .025, 'hanger'], [p - .015, H0 - .05, W1 + .025, p + .015, 1, W1 + .055, 'hanger']);
    else out.push([W0 - .07, H0 - .05, p - .04, W1 + .07, H0, p + .04, 'hanger'], [W0 - .055, H0 - .05, p - .015, W0 - .025, 1, p + .015, 'hanger'], [W1 + .025, H0 - .05, p - .015, W1 + .055, 1, p + .015, 'hanger']); }
  return out; }
// Phase B3.2 tree wood ('wood' limbs and branches, 'root' surface roots): a core at the cell centre and an arm to every wood
// neighbour, so forks join up whatever the angle. Thickness level in state bits 3-4 (0 primary .44 m, 1 secondary .26 m,
// 2 small .16 m, 3 twig .09 m); an arm takes the thinner of its two ends, so limbs taper towards the tips without steps.
// mask: 3 bits per direction (0 none, else arm level + 1), own level << 18, fallback axis << 20 for a piece on its own.
export const WOOD_R = [.22, .13, .08, .045], ROOT_R = [.2, .13, .085, .05];
const isWoodId = nb => nb && !DEF[nb].plant && (DEF[nb].nat === 'tree' || DEF[nb].nat === 'burn');
// diagonal (edge) neighbours: a limb running at a slant steps diagonally from cell to cell and is drawn as a fine sub-block line
// between the two centres, not a 1 m staircase. Bits from 2^23, one per edge, only where no face-neighbour already joins the two.
const E12 = []; for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) for (const sa of [-1, 1]) for (const sb of [-1, 1]) { const d = [0, 0, 0]; d[a] = sa; d[b] = sb; E12.push(d); }
const ISO = 2 ** 22, EB = 2 ** 23;
function woodMask(id, x, y, z) { const d = DEF[id], st = getState(x, y, z), own = (st >> 3) & 3, root = d.conn === 'root'; let m = 0, n = 0, e = 0;
  for (let i = 0; i < 6; i++) { if (root && i === 4) continue; const [dx, dy, dz] = D6[i], nb = get(x + dx, y + dy, z + dz); if (!isWoodId(nb)) continue;
    const nc = DEF[nb].conn, lv = nc === 'wood' || nc === 'root' ? (getState(x + dx, y + dy, z + dz) >> 3) & 3 : 0; m |= (Math.max(own, lv) + 1) << (3 * i); n++; }
  const faceN = (a, b, c) => { let f = 0; for (const [dx, dy, dz] of D6) if (isWoodId(get(a + dx, b + dy, c + dz))) f++; return f; };
  if (n <= 1) for (let k = 0; k < 12; k++) { const [dx, dy, dz] = E12[k]; if (root && dy) continue; const nb = get(x + dx, y + dy, z + dz); if (!isWoodId(nb) || !(DEF[nb].conn === 'wood' || DEF[nb].conn === 'root')) continue;
    if (isWoodId(get(x + dx, y, z)) && dx || isWoodId(get(x, y + dy, z)) && dy || isWoodId(get(x, y, z + dz)) && dz || faceN(x + dx, y + dy, z + dz) > 1) continue; e += 2 ** k; } // slants only off the end of a run, never between two trunks side by side
  if (e) n++;
  const fb = d.shape === 'limbUp' ? 2 : (st & 1) ? 1 : 0; return m + own * 2 ** 18 + fb * 2 ** 20 + (n ? 0 : ISO) + e * EB; }
function woodBoxes(id, mask, vis) { const root = DEF[id].conn === 'root', RR = root ? ROOT_R : WOOD_R, lo = mask % 2 ** 18, own = Math.floor(mask / 2 ** 18) % 4, fb = Math.floor(mask / 2 ** 20) % 4, iso = Math.floor(mask / ISO) % 2, edges = Math.floor(mask / EB), R = RR[own], c = .5, out = [], arms = [];
  const yr = r => root ? [-.06, Math.min(.55, r * 1.7)] : null;
  const sec = (ax, r) => root && ax !== 1 ? [c - r, c + r, -.06, Math.min(.55, r * 1.7)] : [c - r, c + r, c - r, c + r]; // roots: low, flattened, sunk into the soil
  const box = (ax, a0, a1, r) => { const q = sec(ax, r); out.push(axBox(ax, a0, a1, ax === 0 ? [q[2], q[3], q[0], q[1]] : [q[0], q[1], q[2], q[3]])); };
  for (let i = 0; i < 6; i++) { const a = (lo >> (3 * i)) & 7; if (a) arms.push([i, RR[a - 1]]); }
  if (iso) { const ax = [2, 0, 1][fb]; box(ax, 0, 1, R); return out; }
  if (!edges && arms.length === 2 && (arms[0][0] ^ 1) === arms[1][0] && arms[0][1] === R && arms[1][1] === R) { box(AX6[arms[0][0]], 0, 1, R); return out; } // a straight run: one piece
  const cr = R * (root ? 1 : 1.02), Y = yr(cr); out.push(root ? [c - cr, Y[0], c - cr, c + cr, Y[1], c + cr] : [c - cr, c - cr, c - cr, c + cr, c + cr, c + cr]);
  for (const [i, r] of arms) box(AX6[i], i & 1 ? c : 0, i & 1 ? 1 : c, r);
  for (let k = 0; k < 12; k++) if (Math.floor(edges / 2 ** k) % 2) { const d = E12[k], n = Math.max(3, Math.ceil(.71 / Math.max(.06, R * 1.4))), h = Math.max(.05, R * .92); // small cubes stepping along the slant to the shared edge
    for (let j = 1; j <= n; j++) { const t = j / n * .5, p = [c + d[0] * t, c + d[1] * t, c + d[2] * t]; out.push(root ? [p[0] - h, Y[0], p[2] - h, p[0] + h, Y[1], p[2] + h] : [p[0] - h, p[1] - h, p[2] - h, p[0] + h, p[1] + h, p[2] + h]); } }
  if (arms.length === 1 && !edges) { const [i, r] = arms[0], ax = AX6[i], t = Math.min(R, r) * .75; box(ax, i & 1 ? .15 : c, i & 1 ? c : .85, t); } // the tip runs on past the centre and thins
  return out.map(b => b.map((v, j) => j < 6 ? Math.max(j === 1 && root ? -.06 : 0, Math.min(1, v)) : v)); }
export function connMask(id, x, y, z) { const d = DEF[id], st = getState(x, y, z), axZ = st & 1;
  if (d.conn === 'wood' || d.conn === 'root') return woodMask(id, x, y, z);
  if (d.conn === 'pipe' || d.conn === 'duct') return runMask(id, x, y, z);
  if (d.conn === 'win') { const sameW = nb => nb && DEF[nb].conn === 'win'; let m = 0;
    if (axZ) { if (sameW(get(x, y, z - 1))) m |= 1; if (sameW(get(x, y, z + 1))) m |= 2; } else { if (sameW(get(x - 1, y, z))) m |= 1; if (sameW(get(x + 1, y, z))) m |= 2; }
    if (sameW(get(x, y - 1, z))) m |= 4; if (sameW(get(x, y + 1, z))) m |= 8; return m | (axZ ? 256 : 0); }
  const W_ = get(x - 1, y, z), E_ = get(x + 1, y, z), N_ = get(x, y, z - 1), S_ = get(x, y, z + 1); let m = 0;
  if (!axZ || isPart(W_)) m |= 1; if (!axZ || isPart(E_)) m |= 2; if (axZ || isPart(N_)) m |= 4; if (axZ || isPart(S_)) m |= 8;
  // an L corner: drop the arm of the piece's own axis that points into open air, so the run turns cleanly instead of poking out
  if (!axZ && (isPart(N_) || isPart(S_))) { if (!W_ && isPart(E_)) m &= ~1; else if (!E_ && isPart(W_)) m &= ~2; }
  if (axZ && (isPart(W_) || isPart(E_))) { if (!N_ && isPart(S_)) m &= ~4; else if (!S_ && isPart(N_)) m &= ~8; }
  if ((m & 1) && !W_) m |= 16; if ((m & 2) && !E_) m |= 32; if ((m & 4) && !N_) m |= 64; if ((m & 8) && !S_) m |= 128; const bl = get(x, y - 1, z); if (bl && DEF[bl].conn === 'part') m |= 512; return m; }
export function connBoxes(id, mask, vis) { const k = (id * 2 ** 36 + mask) * 2 + (vis ? 1 : 0); let r = connCache.get(k);
  if (!r) { const cn = DEF[id].conn; r = cn === 'wood' || cn === 'root' ? woodBoxes(id, mask, vis) : cn === 'win' ? winBoxes(id, mask & 15, mask & 256, vis) : cn === 'pipe' ? pipeBoxes(id, mask, vis) : cn === 'duct' ? ductBoxes(id, mask, vis) : partBoxes(id, mask, vis); connCache.set(k, r); } return r; }
// Phase B3.2 half-height terrain: state bit 64 on a soil, grass or rock block with no shape makes it a half block (slopes in 0.5 m steps)
export const HALF = 64; const HALF_B = [[0, 0, 0, 1, .5, 1]];
export const halfAt = (x, y, z) => { if (!bst.size) return false; const id = get(x, y, z); return !!id && DEF[id].terr === true && (getState(x, y, z) & HALF) > 0; };
const halfNb = (nb, x, y, z) => DEF[nb].terr === true && bst.size > 0 && (getState(x, y, z) & HALF) > 0; // nb already read
const cellBoxes = (id, x, y, z, vis) => DEF[id].conn ? connBoxes(id, connMask(id, x, y, z), vis) : DEF[id].shape ? shapeBoxes(id, getState(x, y, z), vis) : halfAt(x, y, z) ? HALF_B : FULL;
// collision boxes of the block in a cell (null for air and walk-through blocks)
export function boxesAt(x, y, z) { const id = get(x, y, z); if (!id || !DEF[id].solid) return null; return DEF[id].shape || DEF[id].conn ? cellBoxes(id, x, y, z, false) : halfAt(x, y, z) ? HALF_B : FULL; }
// state a newly placed shaped block gets from where the player looks and which face was clicked
export function stateFor(id, yaw, n, hitFrac) { const sh = DEF[id].shape; if (!sh) return 0; const turn = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;
  if ((sh === 'panel' || sh === 'ladder' || sh === 'vine' || sh === 'vineL') && n && !n[1]) return n[2] === 1 ? 0 : n[0] === 1 ? 1 : n[2] === -1 ? 2 : 3;
  if (sh === 'ceil') return 0; const flip = (sh === 'slab' || sh === 'stair') && n && (n[1] === -1 || (!n[1] && hitFrac > .5)) ? 4 : 0; return turn | flip; }
export const loot = new Set(); export const lootKey = (x, y, z) => x + ',' + y + ',' + z;
export const signs = [], cars = [], poles = [], spawns = {}, doors = [], decor = [], furniture = [], witems = [];
// surfaces items can rest on, per furniture model: heights above the floor (m), half width (local x) and half depth (local z)
export const SURF = { table: { h: [.8125], w: .42, d: .42 }, cabinet: { h: [1], w: .45, d: .42 }, sink: { h: [1], w: .45, d: .42 }, stove: { h: [.94], w: .42, d: .34 }, washer: { h: [1], w: .44, d: .4 }, dryer: { h: [1], w: .44, d: .4 },
  dishwasher: { h: [1], w: .45, d: .42 }, dresser: { h: [1], w: .45, d: .33 }, nightstand: { h: [.5625], w: .26, d: .26 }, coffeetable: { h: [.4375], w: .4, d: .27 }, desk: { h: [.8125], w: .45, d: .4 }, workbench: { h: [1], w: .95, d: .4 },
  freezer: { h: [.875], w: .95, d: .42 }, chest: { h: [.75], w: .45, d: .36 }, mcrate: { h: [.75], w: .45, d: .4 }, crate2: { h: [.75], w: .45, d: .4 }, tote: { h: [.5625], w: .42, d: .33 }, safe: { h: [.9375], w: .4, d: .36 },
  shelfunit: { h: [.0625, .625, 1.25, 1.875], w: .42, d: .2 }, bookshelf: { h: [1.9375], w: .45, d: .22 }, filing: { h: [1.375], w: .4, d: .38 } };
// real items set out in homes and shops (pick-up-able, same models as the inventory)
const SHOW = { cabinet: ['beans', 'soda', 'water', 'beans', 'cloth'], sink: ['water', 'cloth'], table: ['beans', 'water', 'bandage', 'soda', 'cloth', 'medkit', 'knife'], coffeetable: ['soda', 'water', 'shades', 'glasses', 'cloth'],
  nightstand: ['bandage', 'glasses', 'water', 'r357'], dresser: ['cap', 'beanie', 'tee', 'flannel', 'bandana', 'scarf', 'glasses', 'sweater'], desk: ['ammo', 'r357', 'water', 'soda', 'knife'],
  workbench: ['hatchet', 'crowbar', 'scrap', 'paint', 'wgloves', 'knife', 'toolbelt', 'scrap'], shelfunit: ['beans', 'water', 'soda', 'paint', 'scrap', 'cloth', 'fuel', 'bandage', 'medkit', 'beans', 'ammo'],
  mcrate: ['r556', 'ammo', 'helmet', 'medkit'], crate2: ['scrap', 'cloth', 'paint'], dryer: ['cloth', 'tee'], washer: ['cloth'], chest: ['cloth', 'scarf'] };
function placeDisplays() { furniture.forEach((f, i) => { const S = SURF[f.type], pool = SHOW[f.type]; if (!S || !pool || f.tilt) return; const tries = f.type === 'shelfunit' ? 4 : f.type === 'workbench' ? 3 : 1;
  for (let t = 0; t < tries; t++) { if (hash(i, t, 91) > (f.type === 'shelfunit' ? .7 : .55)) continue; const lv = f.type === 'shelfunit' ? S.h[Math.floor(hash(i, t, 92) * 3)] : S.h[0];
    const lx = (hash(i, t, 93) - .5) * 1.4 * S.w, lz = (hash(i, t, 94) - .5) * 1.2 * S.d, c = Math.cos(f.ry), s = Math.sin(f.ry), x = f.x + lx * c + lz * s, z = f.z - lx * s + lz * c, y = f.y + lv;
    if (decor.some(d => Math.hypot(d.x - x, d.z - z) < .24 && Math.abs(d.y - y) < .8) || witems.some(w => Math.hypot(w.x - x, w.z - z) < .22 && Math.abs(w.y - y) < .2)) continue;
    const k = pool[Math.floor(hash(i, t, 95) * pool.length)]; witems.push({ k, n: k === 'ammo' ? 6 : k === 'r357' ? 4 : k === 'r556' ? 10 : 1, x, y, z, ry: f.ry + (hash(i, t, 96) - .5) * 1.2 }); } }); }

// ---- deterministic noise ----
export const hash = (x, z, s = 0) => { let h = (x * 374761393 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz; };

// ---- Riverside ----
const fill = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, id); };
const CX = 48, R0 = 43, R1 = 53, HOUSES = [[29, 86, 0], [29, 102, 0], [59, 86, 0], [59, 104, 0]];
export const isRoad = (x, z) => (x >= R0 && x <= R1) || (z >= 74 && z <= 80);
function building(x0, z0, x1, z1, h, wall, o = {}) {
  const y0 = GY + 1, y1 = GY + h;
  fill(x0, GY, z0, x1, GY, z1, o.floor || B.tile);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const edge = x === x0 || x === x1 || z === z0 || z === z1; set(x, y, z, edge ? wall : 0); }
  fill(x0, y1 + 1, z0, x1, y1 + 1, z1, o.roof || B.roof);
  if (o.band) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) set(x, GY + o.bandY, z, o.band);
  // windows every few blocks on every wall, mix of broken, boarded, dark and lit
  const win = (x, y, z, k) => { const r = hash(x * 3 + y, z * 7, k); set(x, y, z, r < .36 ? B.glass : r < .58 ? B.boards : r < .95 ? B.window : B.windowLit); }; // only a few windows still lit (candles, survivors)
  const rows = o.rows || [2, 3];
  for (const ry of rows) for (let z = z0 + 2; z <= z1 - 2; z++) if ((z - z0) % 3 !== 1) { win(x0, GY + ry, z, 1); win(x1, GY + ry, z, 2); }
  for (const ry of rows) for (let x = x0 + 2; x <= x1 - 2; x++) if ((x - x0) % 3 !== 1) { win(x, GY + ry, z0, 3); win(x, GY + ry, z1, 4); }
  // door gap toward the street
  const dz = o.doorZ ?? Math.floor((z0 + z1) / 2), dx = o.doorX ?? (o.face === 'w' ? x0 : x1);
  if (o.face === 'w' || o.face === 'e') { const sIn = o.face === 'e' ? -1 : 1, dr = o.door || {}, st = dr.states || ['closed', 'closed'];
    if (dr.wide === false) addDoor(dx, y0, dz, 0, sIn, dr.style || 'wood', st[0], dr.num);
    else { const a = addDoor(dx, y0, dz, 0, sIn, dr.style || 'glass', st[0]), b = addDoor(dx, y0, dz + 1, Math.PI, sIn, dr.style || 'glass', st[1]); a.pair = b; b.pair = a; } }
  if (o.upper) fill(x0 + 1, GY + o.upper, z0 + 1, x1 - 1, GY + o.upper, z1 - 1, B.planks);
  // weathering: holes in the roof, a few missing top blocks
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { if (hash(x, z, 9) < (o.ruin ?? .06)) set(x, y1 + 1, z, 0); if ((x === x0 || x === x1 || z === z0 || z === z1) && hash(x, z, 5) < (o.ruin ?? .06) * .8) set(x, y1, z, 0); }
}
// door leaf in the 1 x 2 opening at (x, y..y+1, z). b: 0 = hinge on the low-z side, PI = hinge on the high-z side. sIn: interior direction along x.
function addDoor(x, y, z, b, sIn, style, state, num = 0, axis = 'x') { const id = state === 'open' || state === 'hanging' ? B.doorO : state === 'fallen' ? 0 : B.doorC;
  set(x, y, z, id); set(x, y + 1, z, id); const d = { x, y, z, b, sIn, style, state, num, axis, seed: x * 131 + z * 7 + y }; doors.push(d); idOf(d, 'door'); return d; }
const deco = (type, x, y, z, ry = 0, o = {}) => decor.push({ type, x, y, z, ry, ...o });

export const FNAME = { fridge: ['Fridge', 1], stove: ['Stove', 0], cabinet: ['Kitchen cabinet', 1], sink: ['Sink cabinet', 1], table: ['Table', 0], chair: ['Chair', 0], couch: ['Couch', 1], tv: ['Old TV', 0], dresser: ['Dresser', 1], washer: ['Washing machine', 1], shelfunit: ['Shelf', 1],
  wardrobe: ['Wardrobe', 1], nightstand: ['Nightstand', 1], vanity: ['Bathroom vanity', 1], toilet: ['Toilet', 0], tub: ['Bathtub', 0], armchair: ['Armchair', 0], coffeetable: ['Coffee table', 0], pump: ['Fuel pump', 0], dumpster: ['Dumpster', 1],
  desk: ['Office desk', 1], cardbox: ['Cardboard boxes', 1], crate2: ['Wooden crate', 1], shower: ['Shower', 0], dryer: ['Clothes dryer', 1], tote: ['Plastic storage bin', 1], mlocker: ['Metal locker', 1], safe: ['Small safe', 1], chest: ['Storage chest', 1], freezer: ['Chest freezer', 1], dishwasher: ['Dishwasher', 1], bookshelf: ['Bookshelf', 1], waterheater: ['Water heater', 0], mcrate: ['Military supply crate', 1], medcrate: ['Medical supply crate', 1], filing: ['Filing cabinet', 1], locker: ['Gun locker', 1], booth: ['Diner booth', 0], stool: ['Bar stool', 0], workbench: ['Workbench', 1],
  hospbed: ['Hospital bed', 0], bedcab: ['Bedside cabinet', 1], otable: ['Over-bed table', 0], vchair: ['Visitor chair', 0], ivstand: ['IV stand', 0], nstation: ['Nurse station counter', 1], nscorner: ['Nurse station corner', 1],
  ochair: ['Office chair', 0], chartrack: ['Chart rack', 0], medcart: ['Medicine cart', 1], crashcart: ['Crash cart', 1], linencart: ['Linen cart', 1], wheelchair: ['Wheelchair', 0], gurney: ['Gurney', 0], barricade: ['Barricade', 0],
  recdesk: ['Reception desk', 1], waitrow: ['Waiting chairs', 0], vending: ['Vending machine', 1], examtable: ['Exam table', 1], cot: ['Folding cot', 0], optable: ['Operating table', 0],
  pharmcounter: ['Pharmacy counter', 1], medshelf: ['Medicine shelves', 1], drugcab: ['Drug cabinet', 1], supplyshelf: ['Supply shelving', 1], morguefr: ['Morgue fridge', 1], autopsy: ['Autopsy table', 0] };
export const HOSP_FURN = ['hospbed', 'bedcab', 'otable', 'vchair', 'ivstand', 'nstation', 'nscorner', 'ochair', 'chartrack', 'medcart', 'crashcart', 'linencart', 'wheelchair', 'gurney', 'barricade', 'recdesk', 'waitrow', 'vending', 'examtable', 'cot', 'optable', 'pharmcounter', 'medshelf', 'drugcab', 'supplyshelf', 'morguefr', 'autopsy', 'filing', 'medcrate', 'desk', 'mlocker'];
export const TALL = new Set(['vending', 'medshelf', 'drugcab', 'supplyshelf', 'morguefr', 'ivstand', 'fridge', 'shelfunit', 'wardrobe', 'pump', 'locker', 'mlocker', 'bookshelf', 'waterheater', 'shower']);
export const LONG = new Set(['recdesk', 'waitrow', 'examtable', 'cot', 'optable', 'pharmcounter', 'autopsy', 'hospbed', 'gurney', 'barricade', 'couch', 'tub', 'dumpster', 'workbench', 'freezer']), SQUARE = new Set(['booth']);
// condition 0 pristine .. 4 destroyed; most of Riverside sits around abandoned
export const COND_NAMES = ['Pristine', 'Worn', 'Abandoned', 'Severely damaged', 'Destroyed'];
const rollCond = (x, z) => { const r = hash(x, z, 91); return r < .04 ? 0 : r < .22 ? 1 : r < .62 ? 2 : r < .9 ? 3 : 4; };
// a piece of furniture: solid hidden cells + a voxel model; containers can be searched. Long pieces take 2 cells along their model x axis.
function put(type, x, z, ry, o = {}) { const y = GY + 1, cells = [[x, y, z]]; if (TALL.has(type)) cells.push([x, y + 1, z]);
  const alongZ = Math.abs(Math.sin(ry)) > .5; if (LONG.has(type)) cells.push(alongZ ? [x, y, z + 1] : [x + 1, y, z]); if (SQUARE.has(type)) cells.push([x + 1, y, z], [x, y, z + 1], [x + 1, y, z + 1]);
  if (cells.some(([a, b, c]) => get(a, b, c) !== 0 && !isPlant(get(a, b, c)))) return; cells.forEach(([a, b, c]) => set(a, b, c, B.furn));
  const L2 = LONG.has(type), SQ = SQUARE.has(type); furniture.push({ type, cells, ry, x: x + ((L2 && !alongZ) || SQ ? 1 : .5), y, z: z + ((L2 && alongZ) || SQ ? 1 : .5), name: FNAME[type][0], box: !!FNAME[type][1], tilt: !!o.tilt, cond: o.cond ?? rollCond(x, z), locked: !!o.locked }); idOf(furniture[furniture.length - 1], 'furn'); }
// bed: 2 x 2 cells with the min corner (xmin, zmin), head toward ry (0 = +x, PI = -x, -PI/2 = +z, PI/2 = -z)
function bedAt(xm, zm, ry) { const org = { 0: [xm, zm], [Math.PI]: [xm + 2, zm + 2], [-Math.PI / 2]: [xm + 2, zm], [Math.PI / 2]: [xm, zm + 2] }[ry];
  const cells = [[xm, zm], [xm + 1, zm], [xm, zm + 1], [xm + 1, zm + 1]]; cells.forEach(([a, c]) => set(a, GY + 1, c, B.bed)); deco('bed', org[0], GY + 1, org[1], ry, { cells }); }
export const letters = [], markers = []; // markers: named points placed by templates (spawns, quest points, lights)
const letter = (x, y, z, ry, title, text) => { deco('letter', x, y, z, ry); letters.push({ x, y, z, title, text }); };
const decal = (kind, x, y, z, ry, w, h, o = {}) => deco('decal', x, y, z, ry, { kind, w, h, ...o });
const LETTERS = [
  ['Note on the kitchen table', "Mom,\n\nWe went to the shelter at the high school like the radio said. Dad thinks the bridge is closed so we're going the long way round by the river.\n\nIf you read this come find us. I left the porch light switch on for you.\n\nLove, Katie"],
  ['Diary, last page', "Day 41.\n\nThe radio stopped this morning. Not static, just nothing.\n\nTom went to the store for batteries and medicine. That was yesterday.\n\nI keep hearing scratching under the house. I'm telling myself it's the dog from next door."],
  ['Shopping list', "- milk (powdered if no real)\n- batteries D size\n- bleach\n- pain killers, ANY\n- ammo for Dad's .38\n- don't go after dark"],
  ['Letter, never sent', "Dear Ruth,\n\nThey closed the highway north with trucks. The soldiers say it's for our safety. Nobody believes that.\n\nWe're staying. This is our home. Whatever comes, it will have to come through that door.\n\nYour brother, Walt"]];
function furnishHouse(x0, z0, face, hi) { const x1 = x0 + 10, z1 = z0 + 12, e = face === 'e', bx = n => e ? x0 + n : x1 - n, fr = e ? Math.PI / 2 : -Math.PI / 2, bk = -fr, h = k => hash(x0 + k, z0, 70 + k), dir = e ? 1 : -1;
  const wallX = e ? x0 + 1 : x1, cx = n => bx(n) + .5;
  // floors: tile in the kitchen and bathroom, carpet elsewhere
  for (let z = z0 + 1; z <= z0 + 6; z++) for (let n = 1; n <= 3; n++) set(bx(n), GY, z, B.tile);
  for (let z = z0 + 8; z < z1; z++) for (let n = 1; n <= 4; n++) set(bx(n), GY, z, B.tile);
  // interior walls: one across the house, one between bedroom and bathroom, with doors
  for (let y = GY + 1; y <= GY + 4; y++) { for (let n = 1; n <= 9; n++) set(bx(n), y, z0 + 7, B.wallpaper); for (let z = z0 + 8; z < z1; z++) set(bx(5), y, z, B.wallpaper); }
  const ds = k => { const r = h(40 + k); return r < .45 ? 'closed' : r < .8 ? 'open' : 'hanging'; };
  addDoor(bx(7), GY + 1, z0 + 7, e ? 0 : Math.PI, 1, 'wood', ds(1), 0, 'z'); addDoor(bx(2), GY + 1, z0 + 7, e ? Math.PI : 0, 1, 'wood', ds(2), 0, 'z');
  // kitchen along the back wall
  put('fridge', bx(1), z0 + 1, fr); put('stove', bx(1), z0 + 2, fr); put('sink', bx(1), z0 + 3, fr); put('cabinet', bx(1), z0 + 4, fr);
  for (const z of [2, 3, 4]) if (z !== 2) deco('overhead', wallX + dir * .44, GY + 2.45, z0 + z + .5, fr);
  deco('hood', wallX + dir * .31, GY + 2.5, z0 + 2.5, fr); if (h(60) < .55) deco('microwave', cx(1) - dir * .05, GY + 2.01, z0 + 4.5, fr); else deco('kclutter', cx(1), GY + 2.01, z0 + 4.5, fr);
  if (h(61) < .7) deco('pots', cx(1), GY + 1.94, z0 + 2.5, fr); if (h(62) < .75) deco('dishes', cx(1) - dir * .05, GY + 1.88, z0 + 3.5, fr);
  if (h(63) < .55) { put('dishwasher', bx(1), z0 + 5, fr); deco(h(64) < .5 ? 'toaster' : 'kettle', cx(1) - dir * .1, GY + 2.01, z0 + 5.3, fr); if (h(65) < .5) deco(h(66) < .5 ? 'blender' : 'jars', cx(1) - dir * .1, GY + 2.01, z0 + 5.75, fr); deco('trashcan', cx(2) - dir * .2, GY + 1, z0 + 5.6, h(2) * 6); }
  else deco('trashcan', cx(1) + dir * .1, GY + 1, z0 + 5.5, h(2) * 6);
  if (h(67) < .5) decal('drawing', cx(1) + dir * .56, GY + 1.55, z0 + 1.5, fr, .32, .32);
  deco(['meal', 'rotfood', 'cereal', 'bottles'][Math.floor(h(68) * 4)], cx(3), GY + 1.82, z0 + 2.5, h(69) * 6);
  if (h(70) < .6) deco('cans', cx(2) + (h(71) - .5) * .4, GY + 1.01, z0 + 4.3, h(72) * 6); if (h(73) < .4) deco('bottles', cx(4), GY + 1.01, z0 + 1.4, h(74) * 6);
  put('table', bx(3), z0 + 2, 0); put('chair', bx(3), z0 + 1, 0); if (h(1) < .5) put('chair', bx(4), z0 + 3, Math.PI * .7, { tilt: true }); else put('chair', bx(3), z0 + 3, Math.PI);
  // living room
  put('couch', bx(6), z0 + 4, fr); put('coffeetable', bx(7), z0 + 4, 0); put('tv', bx(9), z0 + 5, bk); put('armchair', bx(8), z0 + 1, 0);
  deco('rug', cx(7), GY + 1, z0 + 5, 0, { w: 2.4, d: 2.6 });
  deco('frame', cx(6), GY + 2.5, z0 + 6.97, Math.PI, { photo: true }); deco('frame', wallX + dir * .03, GY + 2.5, z0 + 5.5, fr, { photo: hi % 2 === 0 });
  if (h(3) < .6) decal('blood', cx(5), GY + 1.012, z0 + 3, h(4) * 6, 1.4, 2.4, { floor: true });
  decal('stain', wallX + dir * .02, GY + 3.55, z0 + 3.2, fr, 1.8, 1.2);
  for (let i = 0; i < 2; i++) deco(i ? 'litter' : 'glass', cx(4 + i * 2) + (h(50 + i) - .5) * .6, GY + 1.01, z0 + 2.5 + h(52 + i) * 2, h(54 + i) * 6);
  // decay: torn wallpaper, water damage, cobwebs, cracks, fallen ceiling, debris, leaves blown in, weeds through the floor, a bookshelf
  if (get(bx(5), GY + 1, z0 + 1) === 0) put('bookshelf', bx(5), z0 + 1, 0, h(75) < .2 ? { tilt: true } : {});
  decal('torn', cx(8), GY + 2.3, z0 + 6.97, Math.PI, 1.5, 1.4); if (h(76) < .6) decal('torn', cx(3), GY + 2.8, z0 + 6.97, Math.PI, 1.1, 1);
  decal('water', cx(6), GY + 3.3, z0 + 1.02, 0, 1.8, 1.8); decal('cobweb', x0 + 10 - .42, GY + 4.6, z0 + 6.97, Math.PI, .8, .8); decal('cobweb', x0 + 10 - .42, GY + 4.6, z1 - .03, Math.PI, .8, .8);
  decal('crack', cx(8), GY + 3.3, z0 + 8.02, 0, 1, 1.6); decal('peel', cx(7), GY + 2.2, z1 - .02, Math.PI, 1.6, 1.6);
  decal('dirt', cx(7), GY + 1.011, z0 + 2.5, h(77) * 6, 2.6, 2.6, { floor: true }); decal(h(78) < .5 ? 'papers' : 'leaves', cx(8), GY + 1.012, z0 + 3, h(79) * 6, 1.6, 1.6, { floor: true });
  if (h(80) < .55) { deco(h(81) < .5 ? 'ctiles' : 'drywall', cx(7) + .2, GY + 1.01, z0 + 2.2, h(82) * 6); deco('wires', cx(7) + .3, GY + 3.5, z0 + 2.2, h(83) * 6); }
  else deco('planks', cx(6), GY + 1.01, z0 + 2.4, h(82) * 6);
  if (h(84) < .5) deco('books', cx(5) + dir * .2, GY + 1.01, z0 + 2.3, h(85) * 6);
  for (const [n, z] of [[8, z0 + 2], [9, z0 + 3], [4, z0 + 6]]) if (h(86 + n) < .4 && get(bx(n), GY + 1, z) === 0) set(bx(n), GY + 1, z, B.plant);
  if (h(95) < .35) decal('vines', cx(9), GY + 2.2, z0 + 1.02, 0, 1.4, 2.2);
  if (hi === 1) decal('warn', cx(8), GY + 2.4, z0 + 6.97, Math.PI, 1.4, 1.4); if (hi === 2) decal('tally', cx(8), GY + 2.2, z0 + 8.02, 0, 1, 1);
  decal('calendar', cx(4), GY + 2.6, z0 + 1.02, 0, .5, .6); deco('broom', cx(2), GY + 1, z0 + 1.15, (h(114) - .5) * .6);
  if (hi === 1) { decal('banner', cx(3), GY + 3.5, z0 + 1.03, 0, 2.4, .7); deco('cake', cx(3) + .2, GY + 1.82, z0 + 2.2, h(115) * 6); deco('presents', cx(4), GY + 1.01, z0 + 1.5, .3); }
  if (hi === 2) { deco('schoolbag', cx(9) - dir * .2, GY + 1.01, z0 + 3.7, fr); deco('toycar', cx(8), GY + 1.01, z0 + 4.4, 1.1); }
  if (hi === 3) deco('eradio', cx(3) - .25, GY + 1.82, z0 + 2.7, .4);
  // bedroom
  const bxa = Math.min(bx(8), bx(9)); bedAt(bxa, z0 + 10, -Math.PI / 2);
  put('nightstand', bx(7), z0 + 11, Math.PI); put('wardrobe', bx(6), z0 + 9, fr); put('dresser', bx(9), z0 + 8, 0);
  deco('clothes', cx(7), GY + 1.01, z0 + 9.4, h(5) * 6); deco('suitcase', cx(6) + dir * .1, GY + 1, z0 + 10.6, fr + .3); deco('teddy', cx(8) + dir * .2, GY + 1.58, z0 + 11.3, Math.PI + .4);
  deco('frame', cx(9), GY + 2.03, z0 + 8.35, 0, { photo: true, small: true });
  deco(h(96) < .5 ? 'lamp' : 'clock', cx(7) + .12, GY + 1.57, z0 + 11.4, Math.PI + h(97)); if (h(98) < .6) put(h(99) < .5 ? 'chest' : 'tote', bx(6), z0 + 11, fr); else deco('hamper', cx(6), GY + 1, z0 + 11.4, h(99) * 6);
  if (get(bx(9), GY + 1, z0 + 9) === 0 && h(100) < .6) put(h(101) < .5 ? 'cardbox' : 'tote', bx(9), z0 + 9, bk);
  deco('shoes', cx(8), GY + 1.01, z0 + 9.3, h(102) * 6); if (h(103) < .5) deco('books', cx(7), GY + 1.01, z0 + 10.2, h(104) * 6); decal('dirt', cx(7), GY + 1.011, z0 + 9.5, h(105) * 6, 1.8, 1.8, { floor: true });
  if (h(6) < .7) decal('mold', bx(9) + (e ? .5 : .5), GY + 3.6, z1 - .02, Math.PI, 1.8, 1.4);
  // bathroom
  put('toilet', bx(1), z0 + 9, fr); if (h(110) < .4) put('shower', bx(2), z0 + 11, e ? Math.PI : 0); else put('tub', Math.min(bx(2), bx(3)), z0 + 11, e ? Math.PI : 0); put('vanity', bx(4), z0 + 9, bk); put('washer', bx(4), z0 + 8, bk);
  if (h(111) < .5) deco('medcab', bx(5) + (e ? -.1 : 1.1), GY + 2.25, z0 + 9.5, bk); else decal('mirror', bx(5) + (e ? -.02 : 1.02), GY + 2.55, z0 + 9.5, bk, .7, .8);
  deco('bclutter', cx(4) + (e ? .1 : -.1), GY + 1.95, z0 + 9.4, bk); deco('towelrack', cx(3), GY + 1.9, z0 + 8.1, 0); deco('tp', wallX + dir * .06, GY + 1.65, z0 + 10.1, fr); if (get(bx(3), GY + 1, z0 + 8) === 0 && h(112) < .6) put('dryer', bx(3), z0 + 8, bk); deco('mopbucket', cx(4), GY + 1, z0 + 10.5, h(113) * 6); decal('moss', cx(3), GY + 1.011, z0 + 10.6, h(106) * 6, 1.4, 1.2, { floor: true }); decal('mold', bx(5) + (e ? -.02 : 1.02), GY + 3.8, z0 + 10.6, bk, 1.4, 1.2);
  deco('towel', cx(1) + dir * .3, GY + 1.01, z0 + 10.4, h(7) * 6); decal('puddle', cx(2), GY + 1.011, z0 + 9.6, h(8) * 6, 1.6, 1.2, { floor: true });
  // the house's story
  const L = LETTERS[hi % LETTERS.length]; if (hi === 1) letter(cx(9) - dir * .2, GY + 2.01, z0 + 8.6, .3, L[0], L[1]); else letter(cx(3) + .05, GY + 1.83, z0 + 2.4, .2 + hi, L[0], L[1]); }
function tree(x, z) { if (!inb(x, GY + 9, z)) return; const h = 4 + Math.floor(hash(x, z, 3) * 3); for (let y = 1; y <= h; y++) set(x, GY + y, z, B.log);
  for (let dy = -1; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const r = Math.abs(dx) + Math.abs(dz) + Math.max(0, dy);
    if (r <= 3 && !(dx === 0 && dz === 0 && dy < 1) && hash(x + dx, z + dz, dy + 20) < .9 && get(x + dx, GY + h + dy, z + dz) === 0) set(x + dx, GY + h + dy, z + dz, B.leaves); } }
const crate = (x, y, z) => { set(x, y, z, B.crate); loot.add(lootKey(x, y, z)); };

// Developer Studio build plot: bedrock, stone and dirt up to the ground layer, then flat grass (or the chosen ground block)
export function resetWorld() { decorGone.clear(); clearBlocks(); crack.fill(-1); ovl.fill(-1); dec.fill(-1); loot.clear(); wear.clear(); bst.clear(); signs.length = cars.length = poles.length = doors.length = decor.length = furniture.length = letters.length = witems.length = markers.length = 0; byId.clear(); decorRev++; }
export let decorRev = 0; export const bumpDecor = () => { decorRev++; };
// objects players removed for good (logs cut up): their keys, so a regenerated column or a reload leaves them out (saved with the trees)
export const decorGone = new Set(); export const decorKey = o => o.type + '|' + Math.round(o.x * 4) + '|' + Math.round(o.z * 4);
// a broken decoration (hit until it breaks): its key carries the height too, so the same prop on the floor above stays (saved in decorGone like cut logs)
export const decorKeyY = o => 'b|' + o.type + '|' + Math.round(o.x * 4) + '|' + Math.round(o.y * 4) + '|' + Math.round(o.z * 4);
export const isDecorGone = o => decorGone.has(decorKey(o)) || decorGone.has(decorKeyY(o)); // changes whenever objects are added to or dropped from the decor list in bulk
export function generateFlat(top = 'grass') {
  resetWorld();
  const t = B[top] ?? B.grass, st = Math.max(1, GY - 4);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { set(x, 0, z, B.bedrock); fill(x, 1, z, x, st - 1, z, B.stone); fill(x, st, z, x, GY - 1, z, B.dirt); set(x, GY, z, t); }
  spawns.player = [W / 2 + .5, GY + 1, D / 2 + .5, 0]; }
export function generate() {
  clearBlocks(); crack.fill(-1); ovl.fill(-1); dec.fill(-1); loot.clear(); wear.clear(); bst.clear(); signs.length = cars.length = poles.length = doors.length = decor.length = furniture.length = letters.length = witems.length = markers.length = 0; byId.clear();
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    set(x, 0, z, B.bedrock); fill(x, 1, z, x, 6, z, B.stone); fill(x, 7, z, x, GY - 1, z, B.dirt);
    let top = vn(x * .12 + 30, z * .12) > .62 ? B.dead : B.grass;
    if (isRoad(x, z)) top = B.asphalt; else if ((x >= 40 && x <= 42) || (x >= 54 && x <= 56)) top = B.sidewalk;
    else if ((x >= 57 && x <= 74 && z >= 46 && z <= 70)) top = B.asphalt; // gas station forecourt
    set(x, GY, z, top);
  }
  // paint and cracks on the main road
  for (let z = 0; z < D; z++) { if (z < 74 || z > 80) dec[z * W + CX] = 0;
    if (hash(z, 77) < .08) { const a = R0 + Math.floor(hash(z, 3) * 4), b = a + 3 + Math.floor(hash(z, 5) * 5); for (let x = a; x <= Math.min(b, R1); x++) if (x !== CX) crack[z * W + x] = hash(x, z * 3) < .3 ? 11 : 2; }
    for (let x = R0; x <= R1; x++) if (x !== CX && crack[z * W + x] < 0 && hash(x * 7, z) < .05) crack[z * W + x] = [0, 1, 10][Math.floor(hash(x, z * 9) * 3)]; }
  for (let z = 98; z < 112; z++) crack[z * W + 51] = 3;
  // buildings
  building(27, 30, 39, 45, 10, B.brick, { face: 'e', rows: [2, 3, 7, 8], upper: 5, doorZ: 37, door: { style: 'glass', states: ['closed', 'open'] } });             // general store
  for (let z = 30; z <= 45; z++) set(40, GY + 4, z, z % 2 ? B.trim : B.siding);                                // striped awning
  signs.push({ text: ['RIVERSIDE', 'GENERAL STORE'], x: 39.98, y: GY + 6, z: 37.5, w: 9, h: 2.4, ry: Math.PI / 2, style: 'store' });
  building(57, 30, 69, 43, 5, B.siding, { face: 'w', band: B.trim, bandY: 4, rows: [2, 3], doorZ: 36, ruin: .04, door: { style: 'glass', states: ['open', 'hanging'] } });   // diner
  signs.push({ text: ['DINER'], x: 56.95, y: GY + 7.1, z: 36.5, w: 7, h: 2, ry: -Math.PI / 2, style: 'diner' });
  fill(57, GY + 6, 34, 57, GY + 6, 39, B.trim);
  building(28, 52, 39, 64, 6, B.concrete, { face: 'e', floor: B.concrete, doorZ: 58, rows: [2, 3], door: { style: 'glass', states: ['boarded', 'boarded'] } });                              // hardware
  signs.push({ text: ['HARDWARE'], x: 39.98, y: GY + 5, z: 58.5, w: 7, h: 1.5, ry: Math.PI / 2, style: 'plain' });
  for (const [x, z] of [[58, 50], [68, 50], [58, 60], [68, 60]]) fill(x, GY + 1, z, x, GY + 4, z, B.concrete);   // gas canopy
  fill(57, GY + 5, 49, 69, GY + 5, 61, B.trim); fill(58, GY + 5, 50, 68, GY + 5, 60, B.siding);
  for (const z of [53, 57]) { fill(62, GY, z - 1, 64, GY, z + 1, B.concrete); put('pump', 62, z, -Math.PI / 2, { cond: 2 }); put('pump', 64, z, Math.PI / 2, { cond: 1 + (z & 1) }); deco('bin', 63.5, GY + 1, z + .5, 0); }
  signs.push({ text: ['RIVERSIDE GAS'], x: 56.95, y: GY + 5.5, z: 55, w: 11, h: 1, ry: -Math.PI / 2, style: 'gas' });
  building(66, 63, 73, 69, 4, B.brickBrown, { face: 'w', doorZ: 65, door: { style: 'glass', states: ['fallen', 'closed'] } });
  const HM = [B.planks, B.sidingBlue, B.siding, B.planks]; for (const [x0, z0, , mat] of HOUSES.map((hh, i) => [...hh, HM[i]])) {     // houses
    const x1 = x0 + 10, z1 = z0 + 12; const hs = hash(x0, z0, 61); building(x0, z0, x1, z1, 4, mat, { face: x0 < CX ? 'e' : 'w', doorZ: z0 + 2, roof: B.planks, ruin: .1, floor: B.carpet, door: { wide: false, style: 'wood', states: [hs < .25 ? 'boarded' : ['closed', 'open', 'hanging', 'fallen'][Math.floor(hash(z0, x0, 62) * 4)]] } });
    for (let s = 0; s < 4; s++) fill(x0 - 1 + s, GY + 5 + s, z0 - 1, x1 + 1 - s, GY + 5 + s, z1 + 1, B.roof);
    for (let s = 0; s < 4; s++) for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1 + s; x <= x1 + 1 - s; x++) if (hash(x, z, 40 + s) < .07) set(x, GY + 5 + s, z, 0);
  }
  HOUSES.forEach(([x0, z0], i) => furnishHouse(x0, z0, x0 < CX ? 'e' : 'w', i));
  for (const d of doors) if (d.state === 'closed' && d.style === 'wood' && hash(d.x, d.z, 81) < .35) d.locked = true; // some homes were locked up when people left
  // motel (start): row of rooms facing the road
  building(58, 124, 70, 142, 4, B.brickBrown, { face: 'w', doorZ: 136, rows: [2], ruin: .03, floor: B.carpet, door: { wide: false, style: 'motel', states: ['closed'], num: 3 } });
  for (const z of [129, 133, 139]) fill(59, GY + 1, z, 69, GY + 4, z, B.brickBrown);
  [[126, 1, 'open'], [131, 2, 'hanging'], [141, 4, 'fallen']].forEach(([z, n, st]) => addDoor(58, GY + 1, z, 0, 1, 'motel', st, n));
  signs.push({ text: ['MOTEL'], x: 55.5, y: GY + 7.75, z: 128.5, w: 4.2, h: 1.4, ry: 0, style: 'neon', pylon: true });
  deco('post', 55.5, GY + 1, 128.5, 0, { h: 6.1 });
  fill(67, GY + 1, 135, 68, GY + 1, 136, B.bed); deco('bed', 67, GY + 1, 135, 0, { cells: [[67, 135], [68, 135], [67, 136], [68, 136]] }); // double bed, head against the back wall
  crate(68, GY + 1, 137); deco('candle', 68.22, GY + 2, 137.25); spawns.note = [68.5, GY + 2.02, 137.5]; spawns.player = [61.5, GY + 1, 136.5, Math.PI / 2];
  // interiors: shelves and crates
  for (let z = 32; z <= 43; z += 3) for (let x = 29; x <= 35; x++) if (x !== 32) set(x, GY + 1, z, B.shelf);
  crate(29, GY + 1, 44); crate(36, GY + 1, 31); fill(37, GY + 1, 40, 37, GY + 1, 44, B.counter);
  fill(60, GY + 1, 33, 60, GY + 1, 40, B.counter); crate(67, GY + 1, 32); crate(68, GY + 1, 41);
  crate(30, GY + 1, 54); crate(37, GY + 1, 62); crate(71, GY + 1, 67);
  // diner tables, motel room furniture
  for (const [x, z] of [[64, 33], [64, 37]]) { put('table', x, z, 0); put('chair', x, z - 1, 0); put('chair', x, z + 1, Math.PI); }
  put('booth', 67, 34, 0); put('booth', 67, 37, 0); for (const z of [34, 36, 38, 40]) put('stool', 61, z, (hash(z, 61) - .5) * 1.2, { tilt: z === 38 });
  deco('coffee', 60.5, GY + 2, 34.4, Math.PI / 2); decal('menu', 62.5, GY + 3.1, 31.02, 0, 3, 1.4);
  put('dresser', 64, 138, Math.PI); put('tv', 63, 134, 0); put('dresser', 64, 128, Math.PI); put('tv', 62, 130, 0); put('chair', 60, 141, .5, { tilt: true });
  fill(67, GY + 1, 126, 68, GY + 1, 127, B.bed); deco('bed', 67, GY + 1, 126, 0, { cells: [[67, 126], [68, 126], [67, 127], [68, 127]] });
  fill(67, GY + 1, 130, 68, GY + 1, 131, B.bed); deco('bed', 67, GY + 1, 130, 0, { cells: [[67, 130], [68, 130], [67, 131], [68, 131]] });
  // water tower
  for (const [x, z] of [[14, 60], [19, 60], [14, 65], [19, 65]]) fill(x, GY + 1, z, x, GY + 14, z, B.rust);
  fill(13, GY + 15, 59, 20, GY + 20, 66, B.rust); fill(14, GY + 21, 60, 19, GY + 21, 65, B.roof); fill(15, GY + 22, 61, 18, GY + 22, 64, B.roof);
  // checkpoint barricade at the north end
  for (let x = R0 - 1; x <= R1 + 1; x++) if (x % 3 !== 0) fill(x, GY + 1, 12, x, GY + 1, 12, B.hazard);
  fill(44, GY + 1, 14, 46, GY + 1, 14, B.hazard); crate(50, GY + 1, 15); crate(51, GY + 1, 15); set(51, GY + 2, 15, B.crate); loot.add(lootKey(51, GY + 2, 15));
  for (const [x, z] of [[45, 20], [51, 26], [46, 58], [52, 96], [45, 118], [62, 54]]) { set(x, GY + 1, z, B.hazard); set(x + 1, GY + 1, z, B.hazard); }
  // cars (models, with invisible colliders)
  const car = (x, z, ry, kind, o = {}) => { cars.push({ x, z, ry, kind, ...o }); const AL = o.len || 3.2, AC = o.wid || 1.3; const c = Math.cos(ry), sn = Math.sin(ry); // cars are 1.5x real size: ~7 m long, 3 m wide, 2 blocks tall
    for (let cz = Math.floor(z - 7); cz <= z + 7; cz++) for (let cx = Math.floor(x - 7); cx <= x + 7; cx++) { const dx = cx + .5 - x, dz = cz + .5 - z, along = dx * sn + dz * c, across = dx * c - dz * sn;
      if (Math.abs(along) > AL || Math.abs(across) > AC) continue; for (const y of [GY + 1, GY + 2]) if (get(cx, y, cz) === 0 || isPlant(get(cx, y, cz))) set(cx, y, cz, B.collide); } };
  car(46.2, 34, .12, 'sedan'); car(51.5, 50, -.08, 'pickup'); car(44.8, 88, .2, 'wagon'); car(50.8, 120, 0, 'police'); car(46.5, 18, 1.4, 'sedan'); car(52.5, 22.5, -1.1, 'police'); car(60, 55, 0, 'pickup'); car(37, 80, 1.57, 'sedan'); car(49.6, 104, .45, 'burnt'); car(45.5, 66, -.1, 'sedan'); car(64, 120.5, 1.57, 'wagon'); car(61, 77, 1.5, 'burnt');
  // run-down dressing: awnings, wall and roof units, drainpipes, graffiti, debris
  deco('awning', 56.98, GY + 3.1, 41.5, Math.PI, { len: 9, a: [150, 52, 44], b: [214, 204, 184] });
  deco('awning', 40.02, GY + 3.2, 53.5, 0, { len: 10, a: [62, 96, 70], b: [206, 198, 170] });
  for (const [x0, z0] of HOUSES) { deco('ac', x0 + 2.5, GY + 2.05, z0 + 13, -Math.PI / 2); deco('pipe', x0 + 10.88, GY + 1, z0 + 12.88, 0, { h: 4 }); }
  deco('ac', 58, GY + 2.05, 128.5, Math.PI); deco('ac', 58, GY + 2.05, 139.5, Math.PI); deco('ac', 70, GY + 2.05, 143, -Math.PI / 2);
  deco('roof', 31, GY + 12, 40, .1); deco('roof', 34, GY + 12, 33, -.05); deco('roof', 33, GY + 8, 57, 0); deco('roof', 64, GY + 7, 39, 1.57);
  deco('pipe', 40.12, GY + 1, 45.88, 0, { h: 10 }); deco('pipe', 56.88, GY + 1, 43.88, 0, { h: 5 }); deco('pipe', 40.12, GY + 1, 64.88, 0, { h: 6 }); deco('pipe', 57.88, GY + 1, 142.88, 0, { h: 4 });
  deco('tag', 33.5, GY + 5.6, 46.03, 0, { text: "THEY'RE INSIDE", col: '#b8322a', w: 6.5, h: 1.5 });
  deco('tag', 34, GY + 4.6, 65.03, 0, { text: 'NO FOOD', col: '#e8e0cc', w: 4.5, h: 1.4 });
  deco('tag', 63, GY + 2.6, 44.03, 0, { text: 'X', sub: ['12-3', '0', '2 DEAD'], col: '#d8742a', w: 2.2, h: 2.2 });
  deco('tag', 33, GY + 2.6, 97.03, 0, { text: 'STAY OUT', col: '#e8e0cc', w: 4.6, h: 1.3 });
  deco('tag', 69.5, GY + 2.5, 70.03, 0, { text: 'NO GAS', col: '#2c2a28', w: 3.6, h: 1.3 });
  deco('tag', 57.97, GY + 3.4, 134, -Math.PI / 2, { text: 'HELP', col: '#b8322a', w: 2.6, h: 1.1 });
  for (const [x, z, t] of [[41.2, 44.4, 'bag'], [40.6, 43.5, 'bag'], [41.5, 42.8, 'bag'], [56.4, 44.6, 'bag'], [55.6, 30.8, 'bag'], [40.8, 65.6, 'bag'], [57.4, 121.5, 'bag'],
    [36, 48, 'pallet'], [33, 47.5, 'tyre'], [33.1, 47.6, 'tyre2'], [37.5, 50, 'barrel'], [71, 58, 'barrel'], [71.8, 59.2, 'barrel'], [72, 55, 'tyre'], [56.5, 145, 'barrel'], [56.6, 122.6, 'tyre'], [30, 66.5, 'pallet']]) {
    const y = t === 'tyre2' ? GY + 1.2 : GY + 1; deco(t === 'tyre2' ? 'tyre' : t, x, y, z, hash(x * 10 | 0, z * 10 | 0) * 6.28);
    if (t === 'barrel' || t === 'pallet') { const cx = Math.floor(x), cz = Math.floor(z); if (get(cx, GY + 1, cz) === 0 || isPlant(get(cx, GY + 1, cz))) set(cx, GY + 1, cz, t === 'barrel' ? B.collide : 0); } }
  // police station: front office, records, armory, holding cell
  building(58, 14, 70, 26, 5, B.brick, { face: 'w', doorZ: 19, band: B.sidingBlue, bandY: 5, rows: [2, 3], ruin: .03, door: { style: 'glass', states: ['closed', 'open'] } });
  signs.push({ text: ['RIVERSIDE', 'POLICE'], x: 57.98, y: GY + 4.2, z: 20, w: 5.6, h: 1.3, ry: -Math.PI / 2, style: 'police' });
  for (let y = GY + 1; y <= GY + 5; y++) for (let z = 15; z <= 25; z++) set(65, y, z, B.plaster);
  addDoor(65, GY + 1, 18, 0, 1, 'wood', 'closed', 0); const bk = doors[doors.length - 1]; bk.locked = true;
  for (const [x, z] of [[60, 16], [60, 22], [63, 16]]) { put('desk', x, z, 0); put('chair', x, z + 1, Math.PI + (hash(x, z, 4) - .5) * .8, { tilt: hash(x, z, 5) < .3 }); }
  put('filing', 64, 15, 0); put('filing', 63, 25, Math.PI); put('filing', 64, 25, Math.PI, { cond: 4 });
  decal('board', 61.5, GY + 2.4, 15.02, 0, 2.2, 1.2); deco('litter', 61.5, GY + 1.01, 19.5, 1); deco('litter', 63, GY + 1.01, 21, 3); deco('frame', 59.03, GY + 2.6, 24, Math.PI / 2, { photo: true });
  put('locker', 69, 16, -Math.PI / 2, { locked: true, cond: 2 }); put('locker', 69, 17, -Math.PI / 2, { locked: true, cond: 3 }); put('shelfunit', 66, 15, 0);
  deco('evbox', 67.5, GY + 1, 15.6, .1); deco('evbox', 66.4, GY + 1, 19.4, 2.4); deco('evbox', 68.3, GY + 1, 19.5, 1.2);
  for (let x = 66; x <= 69; x++) fill(x, GY + 1, 21, x, GY + 4, 21, B.bars);
  fill(67, GY + 1, 24, 68, GY + 1, 25, B.bed); deco('bed', 69, GY + 1, 24, -Math.PI / 2, { cells: [[67, 24], [68, 24], [67, 25], [68, 25]] }); // cot in the cell
  crate(66, GY + 1, 25); decal('blood', 67.5, GY + 1.012, 22.6, .7, 1, 1.8, { floor: true }); deco('tag', 69.97, GY + 2.6, 23, -Math.PI / 2, { text: 'DAY 9', col: '#2c2a28', w: 1.6, h: .7 });
  letter(60.5, GY + 1.83, 22.4, .4, 'Duty log, last entry', "0600 - Lost contact with county.\n0815 - Hale and Bennett took unit 2 to check the highway. Not back.\n1100 - Man in cell 1 stopped coughing. Thank God.\n1140 - He's up. He's not right. DO NOT open cell 1.\n\nLocker keys are with me. I'm going home to my kids.\n- Sgt. Reed");
  // detached garage behind the east houses: half-open roll-up door, workbench, tool wall
  building(73, 88, 79, 96, 3, B.siding, { face: 'n', floor: B.concrete, rows: [2], ruin: .05 }); for (let z = 90; z <= 92; z++) for (let y = GY + 1; y <= GY + 2; y++) set(73, y, z, 0);
  deco('rolldoor', 73.15, GY + 2.06, 91.5, Math.PI / 2); put('workbench', 78, 92, -Math.PI / 2); deco('toolwall', 78.97, GY + 1.9, 93, -Math.PI / 2);
  put('shelfunit', 75, 95, Math.PI); put('shelfunit', 76, 95, Math.PI, { cond: 3 }); deco('gascan', 77.6, GY + 1, 94.8, .3); deco('gascan', 77.9, GY + 1, 89.4, 2); deco('jack', 75.5, GY + 1, 89.6, .4);
  deco('tyre', 78.3, GY + 1, 89.5, 0); deco('tyre', 78.35, GY + 1.2, 89.5, .5); decal('oil', 76, GY + 1.012, 91.5, .3, 2.4, 1.8, { floor: true }); decal('oil', 74.6, GY + 1.012, 93, 1.3, 1.2, 1, { floor: true });
  // street furniture (asset list: street objects, store, story)
  const solidAt = (x, z) => { const cx = Math.floor(x), cz = Math.floor(z); if (get(cx, GY + 1, cz) === 0 || isPlant(get(cx, GY + 1, cz))) set(cx, GY + 1, cz, B.collide); };
  for (const [x, z] of [[41.6, 50.5], [55.4, 84.5], [41.6, 113.5], [55.4, 28.5]]) { deco('hydrant', x, GY + 1, z, hash(x | 0, z | 0) * 6); solidAt(x, z); }
  for (const [x, z] of [[55.5, 47.5], [41.5, 69.5], [55.5, 118.5], [41.4, 29.5]]) { deco('bin', x, GY + 1, z, hash(z | 0, 3) * .6); solidAt(x, z); }
  for (const [x, z, ry] of [[41.3, 90.5, Math.PI / 2], [41.3, 106.5, Math.PI / 2], [55.7, 90.5, -Math.PI / 2], [55.7, 108.5, -Math.PI / 2]]) { deco('mailbox', x, GY + 1, z, ry + (hash(z | 0, 5) - .5) * .4); solidAt(x, z); }
  deco('bench', 41.4, GY + 1, 47, -Math.PI / 2); deco('bench', 55.6, GY + 1, 131, Math.PI / 2); deco('bench', 55.6, GY + 1, 60, Math.PI / 2);
  for (const [x, z] of [[48.4, 116.4], [49.4, 115.6], [53.2, 124.5], [44.2, 16.2], [47.6, 15.6], [49.2, 16.5], [53, 97]]) deco('cone', x, GY + 1, z, hash(x * 9 | 0, z | 0) * 6);
  deco('cone', 50.3, GY + 1.17, 113.9, 0, { tip: true });
  deco('register', 37.5, GY + 2, 42.5, -Math.PI / 2); deco('register', 60.5, GY + 2, 37.5, Math.PI / 2, { cond: 3 });
  for (const [x, z, ry] of [[41.2, 40.6, .4], [33, 36.5, 1.1], [60.5, 64.5, 2.2], [42, 52.5, -.6]]) deco('cart', x, GY + 1, z, ry);
  deco('sign', 42.4, GY + 1, 73.4, Math.PI, { kind: 'stop' }); deco('sign', 54.6, GY + 1, 81.6, 0, { kind: 'stop' });
  deco('sign', 48, GY + 1, 13.4, 0, { kind: 'quar', wide: true }); deco('sign', 56.5, GY + 1, 112.5, -Math.PI / 2, { kind: 'evac' });
  put('dumpster', 71, 33, Math.PI / 2, { cond: 2 }); put('dumpster', 25, 38, -Math.PI / 2, { cond: 3 }); put('dumpster', 26, 60, -Math.PI / 2, { cond: 1 });
  deco('bag', 71.4, GY + 1, 36.2, 0); deco('bag', 70.6, GY + 1, 35.6, 2); deco('rubble', 25.6, GY + 1, 41.5, 1);
  // asset list batch 3: storage, clutter and street objects around town
  put('cardbox', 28, 31, Math.PI / 2); put('cardbox', 28, 40, Math.PI / 2); put('tote', 36, 44, Math.PI); put('crate2', 28, 43, Math.PI / 2);
  for (const [x, z, t] of [[33.5, 33.6, 'cans'], [30.5, 36.6, 'cereal'], [34.4, 39.5, 'bottles'], [31.6, 42.5, 'cans'], [35.4, 36.4, 'garbage']]) deco(t, x, GY + 1.01, z, hash(x | 0, z | 0, 5) * 6);
  decal('papers', 33.5, GY + 1.012, 37.5, .4, 1.6, 1.6, { floor: true }); decal('dirt', 31, GY + 1.011, 33.5, 1, 2.4, 2.4, { floor: true }); for (const [x, z] of [[30, 33], [34, 40], [35, 34]]) if (get(x, GY + 1, z) === 0) set(x, GY + 1, z, B.plant);
  put('freezer', 67, 41, 0); deco('dishes', 60.5, GY + 2.01, 38.6, 1.57); deco('cereal', 60.5, GY + 2.01, 33.3, 1.57); decal('water', 63, GY + 3.2, 31.02, 0, 2, 1.8); decal('cobweb', 69 - .42, GY + 4.6, 31.03, 0, .9, .9);
  put('mlocker', 29, 60, Math.PI / 2); put('mlocker', 29, 61, Math.PI / 2, { cond: 3 }); put('crate2', 31, 63, 0); put('crate2', 32, 63, .2); put('tote', 38, 53, Math.PI); put('cardbox', 33, 63, 0);
  deco('planks', 34, GY + 1.01, 57, .4); decal('rustst', 28.98 + .04, GY + 3.4, 56, Math.PI / 2, 1, 2.4);
  put('waterheater', 74, 95, Math.PI / 2); put('cardbox', 74, 94, Math.PI / 2); put('crate2', 77, 95, Math.PI);
  put('mlocker', 59, 25, Math.PI); put('safe', 69, 19, -Math.PI / 2, { locked: true }); put('mcrate', 66, 17, Math.PI / 2); decal('missing', 58.98 + .04, GY + 2.4, 21.5, Math.PI / 2, .7, .7);
  put('mcrate', 45, 16, 0); put('medcrate', 47, 16, .3); put('mcrate', 53, 15, -.2, { cond: 3 });
  // street objects: streetlights, traffic lights, bus stop, barriers, booth, boxes, meters, bollards, manholes, drains
  for (const [z, c] of [[14, 3], [38, 2], [52, 3], [70, 2], [126, 3], [146, 4]]) { deco('slight', 55.6, GY + 1, z + .5, Math.PI, { cond: c }); solidAt(55.6, z + .5); }
  deco('slight', 52.6, GY + 1.2, 98.5, Math.PI, { cond: 4, tip: true }); deco('slight', 41.4, GY + 1, 60.5, 0, { cond: 3 }); solidAt(41.4, 60.5); deco('slight', 41.4, GY + 1, 120.5, 0, { cond: 2 }); solidAt(41.4, 120.5);
  deco('tlight', 55.6, GY + 1, 72.6, Math.PI, { cond: 3 }); solidAt(55.6, 72.6); deco('tlight', 41.4, GY + 1, 81.6, 0, { cond: 4 }); solidAt(41.4, 81.6);
  deco('busstop', 55.8, GY + 1, 100.5, -Math.PI / 2, { cond: 3 }); deco('phone', 59.5, GY + 1, 68.5, -Math.PI / 2, { cond: 3 }); solidAt(59.5, 68.5);
  for (const [x, z, ry] of [[47, 118.5, .1], [50.5, 30.5, -.2], [45.5, 17.4, 0], [49.8, 17.6, .1]]) { deco('jersey', x, GY + 1, z, ry); solidAt(x - .6, z); solidAt(x + .6, z); }
  deco('grail', 42.8, GY + 1, 150, Math.PI / 2); deco('grail', 42.8, GY + 1, 152, Math.PI / 2, { cond: 3 }); deco('grail', 53.2, GY + 1, 151, -Math.PI / 2);
  deco('newsbox', 55.9, GY + 1, 33.5, -Math.PI / 2); solidAt(55.9, 33.5); deco('newsbox', 41.2, GY + 1, 46.2, Math.PI / 2, { cond: 3 }); solidAt(41.2, 46.2); deco('ebox', 56.3, GY + 1, 75.5, -Math.PI / 2); solidAt(56.3, 75.5);
  for (const z of [32, 36, 40, 55, 61]) { deco('meter', 42.6, GY + 1, z + .5, Math.PI / 2, { cond: 2 + (z & 1) }); }
  for (const z of [35.5, 39.5]) deco('bollard', 41.7, GY + 1, z, 0); for (const [x, z] of [[61.5, 52.2], [65.5, 52.2], [61.5, 57.8], [65.5, 57.8]]) deco('bollard', x, GY + 1, z, 0);
  for (const [x, z] of [[47.5, 42.5], [49, 92.5], [47, 130.5], [48.5, 64]]) decal('manhole', x, GY + 1.011, z, hash(x | 0, z | 0) * 6, 1, 1, { floor: true });
  for (const [x, z, ry] of [[43.25, 58, 0], [52.75, 90, 0], [43.25, 112, 0], [52.75, 44, 0]]) decal('drain', x, GY + 1.012, z, ry, .5, 1, { floor: true });
  for (const [x, z] of [[56.4, 30.3], [41.3, 67], [70.5, 37.5]]) deco('garbage', x, GY + 1.01, z, hash(x | 0, z | 0, 3) * 6); deco('planks', 41.4, GY + 1.01, 98, 1.2); decal('trail', 52.5, GY + 1.012, 134, .2, .9, 2.8, { floor: true }); decal('burn', 60.5, GY + 1.012, 53.6, .5, 2.2, 2.2, { floor: true });
  // asset list batch 4: yards, sheds, vehicles, story scenes
  const yd = (t, x, z, ry = 0, o = {}) => deco(t, x, GY + 1, z, ry, o), ys = (t, x, z, ry = 0, o = {}) => { yd(t, x, z, ry, o); const cx = Math.floor(x), cz = Math.floor(z); if (get(cx, GY + 1, cz) === 0 || isPlant(get(cx, GY + 1, cz))) set(cx, GY + 1, cz, B.collide); };
  yd('clothesline', 25.6, 90, Math.PI / 2); ys('swing', 25, 95.5, 0, { cond: 3 }); ys('grill', 27.6, 87.4, 1); ys('doghouse', 23.8, 97.4, Math.PI / 2); yd('dogbowl', 25, 97, 0); ys('firewood', 28.3, 93.5, Math.PI / 2); ys('stump', 24, 92.8, .4); yd('flowerpot', 28.4, 88.6, 0); yd('lawnchair', 26.8, 88.8, -2.4, { cond: 3 });
  fill(22, GY + 1, 104, 25, GY + 3, 107, B.planks); fill(23, GY + 1, 105, 24, GY + 3, 106, 0); fill(21, GY + 4, 103, 26, GY + 4, 108, B.roof); addDoor(25, GY + 1, 105, 0, -1, 'wood', hash(25, 105) < .5 ? 'open' : 'closed');
  put('crate2', 23, 106, Math.PI / 2); yd('broom', 23.2, 105.1, .3); deco('gascan', 24.4, GY + 1, 106.6, 1); put('cardbox', 23, 105, Math.PI / 2);
  ys('tramp', 26.8, 110.5, 0, { cond: 3 }); ys('planter', 28.4, 113.5, Math.PI / 2); ys('rainbarrel', 28.4, 102.6, 0); ys('recycle', 28.3, 115.6, Math.PI / 2); yd('gnome', 26, 103.4, .5); ys('birdbath', 24.5, 113, 0);
  ys('propane', 71, 87.5, Math.PI / 2); ys('rainbarrel', 70.5, 97.6, 0); ys('firewood', 70.4, 95, Math.PI / 2); yd('lawnchair', 71.5, 99.6, 2.2); yd('flowerpot', 70.4, 88.8, 0);
  ys('swing', 75, 107.5, 0); ys('slide', 72.4, 112.5, Math.PI / 2); yd('clothesline', 78, 113, Math.PI / 2); ys('grill', 70.8, 105.4, 2); ys('patiotable', 73.5, 117, 0); yd('lawnchair', 72.4, 117.3, 1.3); yd('lawnchair', 74.6, 117.6, -1.6, { cond: 3 }); ys('doghouse', 78.6, 118.4, -Math.PI / 2); yd('dogbowl', 77.4, 118, 0);
  for (const [x0, z0] of HOUSES) { const w = x0 < CX; yd('rocker', w ? 40.4 : 57.7, z0 + 5, w ? Math.PI / 2 : -Math.PI / 2); yd('porchchair', w ? 40.4 : 57.7, z0 + 6.4, w ? Math.PI / 2 + .3 : -Math.PI / 2 - .2, { cond: 2 + (z0 & 1) }); yd('flowerpot', w ? 40.3 : 57.8, z0 + 3.6, 0); }
  for (let z = 86; z <= 117; z++) { if (hash(z, 21, 5) < .15) continue; yd('picket', 21.5, z + .5, Math.PI / 2, { cond: hash(z, 22) < .3 ? 3 : 2 }); } for (let z = 100; z <= 118; z++) if (hash(z, 80, 5) > .15) yd('picket', 80.5, z + .5, Math.PI / 2, { cond: hash(z, 81) < .3 ? 3 : 2 });
  for (let x = 22; x <= 28; x++) if (hash(x, 100, 5) > .2) yd('picket', x + .5, 100, 0, { cond: hash(x, 101) < .3 ? 3 : 2 });
  car(51.4, 138, .25, 'ambulance', { len: 3.6 }); car(45.6, 146, .04, 'bus', { len: 5.4 }); car(52, 77, 1.45, 'suv'); car(33, 75.8, -1.6, 'van', { len: 3.6 }); car(68, 77, 1.3, 'sedan', { flip: true });
  deco('veh', 46.8, GY + 1, 57.5, .7, { kind: 'moto', tip: true }); deco('veh', 60.5, GY + 1, 121.2, -1.2, { kind: 'moto' }); deco('veh', 41.4, GY + 1, 93.4, 1.6, { kind: 'bike', tip: true }); deco('veh', 41.2, GY + 1, 34.3, 0, { kind: 'bike', tip: true });
  deco('veh', 64.6, GY + 1.01, 79.6, 2.3, { kind: 'cardoor' }); deco('veh', 71.6, GY + 1.01, 75.2, .5, { kind: 'hood' }); deco('veh', 49.6, GY + 1.01, 72.6, 1.2, { kind: 'bumper' }); deco('veh', 47.2, GY + 1.01, 108.2, .4, { kind: 'cardoor' }); decal('oil', 52.4, GY + 1.012, 77.3, 1.4, 2.4, 1.6, { floor: true });
  deco('sleeparea', 34.6, GY + 1.01, 60, 0); deco('eradio', 36.6, GY + 1.01, 59.4, -.4); decal('photos', 29.02, GY + 2.4, 59.6, Math.PI / 2, 1.6, 1.5); decal('evacmap', 29.02, GY + 2.4, 57.2, Math.PI / 2, 1, 1);
  deco('memorial', 56.5, GY + 1.01, 24, -Math.PI / 2); decal('missing', 57.97, GY + 2.2, 23.3, -Math.PI / 2, .7, .7); decal('missing', 57.97, GY + 2.3, 24.6, -Math.PI / 2, .7, .7); deco('ironing', 62, GY + 1, 141.4, .3);
  // a grave behind the motel, with a note
  deco('grave', 74, GY + 1, 131, Math.PI / 2); letter(73.3, GY + 1.14, 130.7, .5, 'Note pinned to the cross', "ELLIE\n\nShe was eight. She liked the river and the dog and the stupid songs on the radio.\n\nI couldn't keep her safe. Forgive me.\n\n- S.");
  letter(37.4, GY + 2.01, 41.2, 1.2, 'IOU on the counter', "IOU\n\n2 cans beans\n1 roll bandages\n1 flashlight battery\n\nWill pay when this is all over. Sorry Mr. Dale.\n\n- R.");
  letter(64.5, GY + 2.01, 128.4, .4, 'Motel guest book page', "Room 1 - Paid thru Friday\nRoom 2 - Paid thru Friday\nRoom 3 - Sick guest. Do NOT open. Leave food at door.\nRoom 4 - checked out??\n\n(scrawled under it) The one in 3 woke up. He's not sick anymore.");
  // decay: puddles, stains, soot under the burnt cars, blood trails, glass and rubble along the storefronts
  for (const [x, z, w, d] of [[46.5, 60, 3, 2], [50.5, 92, 2.4, 1.6], [45, 110, 3.2, 2], [55, 40, 1.6, 1.2], [64, 58, 3, 2.2]]) decal('puddle', x, GY + 1.012, z, hash(x | 0, z | 0) * 6, w, d, { floor: true });
  decal('soot', 49.6, GY + 1.011, 104, .45, 4.6, 8.4, { floor: true }); decal('soot', 61, GY + 1.011, 77, 1.5, 4.6, 8.4, { floor: true });
  decal('blood', 57.4, GY + 1.012, 136.4, 1.7, 1.2, 2.6, { floor: true }); decal('blood', 62, GY + 1.012, 36, .3, 1.4, 2.8, { floor: true }); decal('blood', 34, GY + 1.012, 38, 2.2, 1.2, 1.8, { floor: true });
  decal('soot', 39.98 + .04, GY + 3, 33.5, Math.PI / 2, 2.6, 3.2, { wall: true }); decal('stain', 27 - .02, GY + 4, 34, -Math.PI / 2, 3, 3);
  for (let z = 31; z <= 44; z += 2.6) deco('glass', 41 + hash(z | 0, 8) * .8, GY + 1.01, z, hash(z | 0, 9) * 6);
  for (let i = 0; i < 26; i++) { const x = hash(i, 71) < .5 ? 40 + hash(i, 72) * 3 : 54 + hash(i, 72) * 3, z = 4 + hash(i, 73) * 150; if (get(Math.floor(x), GY + 1, Math.floor(z)) === 0) deco(hash(i, 74) < .7 ? 'litter' : 'rubble', x, GY + 1.01, z, hash(i, 75) * 6); }
  // telephone poles along the west sidewalk
  for (let z = 6; z < D; z += 13) { fill(41, GY + 1, z, 41, GY + 9, z, B.log); poles.push([41.5, GY + 9.6, z + .5]); }
  // trees and grass
  for (let i = 0; i < 260; i++) { const x = Math.floor(hash(i, 1) * W), z = Math.floor(hash(i, 2) * D);
    if ((x > 22 && x < 81) || get(x, GY + 1, z) !== 0) continue; tree(x, z); }
  for (const [x, z] of [[24, 50], [24, 76], [75, 90], [76, 30], [23, 120], [77, 120]]) if (get(x, GY + 1, z) === 0) tree(x, z);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const t = get(x, GY, z); if (get(x, GY + 1, z) !== 0) continue;
    const near = Math.abs(x - CX) < 12 ? .45 : .3;
    if ((t === B.grass && hash(x, z, 8) < near) || (t === B.dead && hash(x, z, 8) < .22)) set(x, GY + 1, z, B.plant); }
  // overgrowth on the road: overlay on the asphalt block + one grass plant block above (each block clears on its own)
  for (let z = 0; z < D; z++) for (let x = R0; x <= R1; x++) { if (x === CX || get(x, GY + 1, z) !== 0) continue;
    const h = hash(x * 13, z * 7), patch = vn(x * .35 + 7, z * .22); let o = -1;
    if (x === R0 && h < .7) o = 2; else if (x === R1 && h < .7) o = 3; else if (patch > .72) o = [8, 9, 10, 11][Math.floor(h * 4)];
    else if (patch > .64) o = [5, 1, 6][Math.floor(h * 3)]; else if (crack[z * W + x] === 2 && h < .6) o = 7; else if (h < .05) o = [0, 1, 5][Math.floor(h * 60) % 3];
    if (o >= 0) { ovl[z * W + x] = o; const p = o === 2 || o === 3 ? .55 : o >= 8 ? .3 : .12; if (o !== 6 && o !== 1 && hash(x, z, 33) < p) set(x, GY + 1, z, B.plant); } }
  placeDisplays();
}

// ---- meshing ----
let L = {}; // layer names -> index (set by init)
const variants = { 'crack*': 12, 'grass*': 8, 'dead*': 6, 'asphalt*': 8, 'soilDark*': 6, 'dryDirt*': 6, 'mud*': 6, 'riverMud*': 4, 'clay*': 4, 'meadow*': 8, 'patchy*': 8, 'litter*': 8, 'needles*': 6, 'moss*': 4,
  'limestone*': 4, 'limestoneTop*': 3, 'rock*': 6, 'mossRockSide*': 4, 'sand*': 6, 'wetSand*': 4, 'pebbles*': 6, 'ash*': 4, 'scorched*': 6, 'ivy*': 3, 'ivy_sparse*': 2, 'ivy_patch*': 2, 'ivy_climb*': 2, 'ivy_base*': 2, 'ivy_top*': 2, 'ivy_hang*': 2, 'ivy_spread*': 2, 'ivy_dead*': 2 };
const LOG_END = [[0, 1], [2, 3], [4, 5]]; // faces that show the rings for a log lying along x, standing (y), lying along z
export const logAxis = (id, x, y, z) => { const d = DEF[id]; if (!d.top || d.shape || (d.nat !== 'tree' && d.nat !== 'burn')) return 1; const s = getState(x, y, z) & 3; return s === 1 ? 0 : s === 2 ? 2 : 1; };
function layerFor(id, face, x, y, z) {
  const d = DEF[id];
  if (d.fin && face !== 2 && face !== 3) { const neg = face & 1, f = finOf(getState(x, y, z), neg); if (f) { const lo = finOf(getState(x, y - 1, z), neg) !== f || !get(x, y - 1, z) || !DEF[get(x, y - 1, z)].fin; return L['fin_' + FINISHES[f][0] + (lo ? 'Lo' : 'Hi')]; } } const ax = d.nat === 'tree' && d.top && !d.shape ? logAxis(id, x, y, z) : 1; if (ax !== 1) face = LOG_END[ax].includes(face) ? 2 : 0;
  if (d.top && !d.shape && (d.nat === 'tree' || d.nat === 'burn') && (getState(x, y, z) & 8)) face = 0; // grown wood: bark all round, rings only where it was cut or snapped
  let n = face === 2 ? (d.top || d.all) : face === 3 ? (d.bottom || d.all) : (d.side || d.all);
  if (n && n.endsWith('*')) { if (id === B.asphalt && face === 2 && y === GY && crack[z * W + x] >= 0) return L['crack' + (crack[z * W + x] + 1)];
    return L[n.slice(0, -1) + (1 + Math.floor(hash(x, z, y) * variants[n]))]; }
  return L[n];
}
// face table: axis d, sign s, u/v axes chosen so u x v = +d
const AX = [[1, 2], [2, 0], [0, 1]];
const FACES = []; for (let d = 0; d < 3; d++) for (const s of [1, -1]) FACES.push({ d, s, u: AX[d][0], v: AX[d][1] });
// face index for texture: 0 +x,1 -x,2 +y(top),3 -y,4 +z,5 -z
const AOC = [.42, .6, .8, 1];
const occ = (x, y, z) => { const v = get(x, y, z); return v !== 0 && DEF[v].opaque ? 1 : 0; };
export function buildChunk(cx, cz) {
  const O = { p: [], c: [], uv: [], l: [], o: [], dc: [], e: [], sw: [], w: [], n: [], i: [], rr: [] }, C = { p: [], c: [], uv: [], l: [], o: [], dc: [], e: [], sw: [], w: [], n: [], i: [], rr: [] };
  const Q4 = { p: [], n: [], a: [], f: [], i: [] }; // water surfaces
  const x0 = cx * CS, z0 = cz * CS; const P = [0, 0, 0], Q = [0, 0, 0];
  for (let y = 0; y < H; y++) for (let z = z0; z < z0 + CS; z++) for (let x = x0; x < x0 + CS; x++) {
    const id = get(x, y, z); if (!id || DEF[id].hidden) continue; const df = DEF[id];
    if (df.liquid) { addWater(Q4, x, y, z, id); continue; }
    if (df.plant) { addPlant(C, x, y, z); continue; }
    if (df.shape || (df.terr && bst.size && (getState(x, y, z) & HALF))) { addShape(df.cutout ? C : O, x, y, z, id); continue; }
    const T = df.cutout ? C : O; const wv = df.plant ? 0 : wearOf(x, y, z, id), clean = wv === 0 && wear.has(cellKey(x, y, z));
    FACES.forEach((f, fi) => {
      P[0] = x; P[1] = y; P[2] = z; P[f.d] += f.s; const nb = get(P[0], P[1], P[2]);
      if (nb && ((DEF[nb].opaque && !((f.d !== 1 || f.s < 0) && halfNb(nb, P[0], P[1], P[2]))) || (df.cutout && (nb === id || (df.nat === 'leaf' && DEF[nb].nat === 'leaf' && !DEF[nb].plant))))) return; // no hidden faces between leaf blocks
      const layer = layerFor(id, fi, x, y, z); const base = T.p.length / 3; const ao = []; roadExtras(df, fi, x, y, z); const rov = RX[0], rdc = RX[1];
      const lax = df.nat === 'tree' && df.top ? logAxis(id, x, y, z) : 1, swap = lax !== 1 && !LOG_END[lax].includes(fi) && !(lax === 2 && f.d === 1); // lying log: bark grain runs along it
      const corners = f.s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
      for (const [cu, cv] of corners) {
        Q[0] = x; Q[1] = y; Q[2] = z; if (f.s > 0) Q[f.d] += 1; Q[f.u] += cu; Q[f.v] += cv; T.p.push(Q[0], Q[1], Q[2]);
        P[0] = x; P[1] = y; P[2] = z; P[f.d] += f.s; const du = cu ? 1 : -1, dv = cv ? 1 : -1;
        const s1 = occ(P[0] + (f.u === 0 ? du : 0), P[1] + (f.u === 1 ? du : 0), P[2] + (f.u === 2 ? du : 0));
        const s2 = occ(P[0] + (f.v === 0 ? dv : 0), P[1] + (f.v === 1 ? dv : 0), P[2] + (f.v === 2 ? dv : 0));
        const cc = occ(P[0] + (f.u === 0 ? du : 0) + (f.v === 0 ? dv : 0), P[1] + (f.u === 1 ? du : 0) + (f.v === 1 ? dv : 0), P[2] + (f.u === 2 ? du : 0) + (f.v === 2 ? dv : 0));
        const a = s1 && s2 ? 0 : 3 - (s1 + s2 + cc); ao.push(a); const k = df.cutout ? 1 : AOC[a]; T.c.push(k, k, k);
        // texture coords: tops use world x/z, sides use horizontal/vertical so images stay upright
        let tu, tv; const wx = Q[0] - x, wy = Q[1] - y, wz = Q[2] - z;
        if (f.d === 1) { tu = wx; tv = 1 - wz; } else if (f.d === 0) { tu = f.s > 0 ? 1 - wz : wz; tv = wy; } else { tu = f.s > 0 ? wx : 1 - wx; tv = wy; }
        if (swap) { const t = tu; tu = tv; tv = t; }
        T.uv.push(tu, tv); T.n.push(f.d === 0 ? f.s : 0, f.d === 1 ? f.s : 0, f.d === 2 ? f.s : 0);
        T.l.push(layer); T.e.push(df.nat === 'leaf' ? -1 : df.emit); T.sw.push(df.grime && f.d !== 1 && !clean ? -1 : 0); T.w.push(wv + (df.shine && f.d === 1 && f.s > 0 ? df.shine * 8 : 0));
        const top = fi === 2 && y === GY && !LAZY; T.o.push(rov >= -1 ? rov : top ? ovl[z * W + x] : -1); T.dc.push(rdc >= -1 ? rdc : top ? dec[z * W + x] : -1); if (rdc >= 10) roadVert(T, Q[0] - x - .5, Q[2] - z - .5);
      }
      if (ao[0] + ao[2] < ao[1] + ao[3]) T.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base); else T.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
  }
  return [geo(O), geo(C), waterGeo(Q4)];
}
// ---- water surfaces (Phase B4) ----
// Only the faces you can see: the top where air is above, and sides where the water meets air or a see-through block (a waterfall
// step in a creek, the edge of a hole you dug). Top corners carry depth (to the bed, smoothed over the 4 cells round the corner) and
// shore (1 where any of those cells is not water) so the shader fades shallows and draws foam along banks without extra geometry.
export const WATER_TOP = .88; // surface sits a little below the block top, so a full river reads as sunk into its banks
const wDepth = (x, y, z) => { if (!isLiquid(get(x, y, z))) return 0; let n = 0; while (n < 12 && isLiquid(get(x, y - n - 1, z))) n++; return n + WATER_TOP; };
function addWater(T, x, y, z, id) { const kind = DEF[id].liquid, up = get(x, y + 1, z), top = !isLiquid(up), h = top ? WATER_TOP : 1;
  const fl = flowAt ? flowAt(x, z) : null, fx = fl ? fl[0] : 0, fz = fl ? fl[1] : 0, sp = fl ? fl[2] : 0;
  if (top && !(up && DEF[up].opaque && DEF[up].solid)) { const b = T.p.length / 3, d0 = wDepth(x, y, z);
    for (const [cu, cv] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { let dsum = 0, shore = 0; // the 4 cells sharing this corner
      for (const [ox, oz] of [[cu - 1, cv - 1], [cu, cv - 1], [cu - 1, cv], [cu, cv]]) { if (!inb(x + ox, y, z + oz)) { dsum += d0; continue; } const dd = ox === 0 && oz === 0 ? d0 : wDepth(x + ox, y, z + oz); if (dd === 0) shore = 1; dsum += dd; }
      T.p.push(x + cu, y + h, z + cv); T.n.push(0, 1, 0); T.a.push(dsum / 4, shore, kind, 0); T.f.push(fx, fz, sp); }
    T.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (!inb(nx, y, nz)) continue; const nb = get(nx, y, nz);
    if (isLiquid(nb) || (nb && DEF[nb].opaque && !halfNb(nb, nx, y, nz))) continue;
    const b = T.p.length / 3, ax = dx === 1 ? x + 1 : dx === -1 ? x : null, az = dz === 1 ? z + 1 : dz === -1 ? z : null;
    const pts = ax !== null ? [[ax, z], [ax, z + 1]] : [[x, az], [x + 1, az]]; if (dx === -1 || dz === 1) pts.reverse();
    for (const [px, pz] of pts) { T.p.push(px, y, pz); T.n.push(dx, 0, dz); T.a.push(1, 1, kind, 1); T.f.push(fx, fz, sp); }
    for (const [px, pz] of [...pts].reverse()) { T.p.push(px, y + h, pz); T.n.push(dx, 0, dz); T.a.push(1, 1, kind, 1); T.f.push(fx, fz, sp); }
    T.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const dn = get(x, y - 1, z); if (!dn || (!isLiquid(dn) && !DEF[dn].opaque && !DEF[dn].solid)) { const b = T.p.length / 3; // underside over air
    for (const [cu, cv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { T.p.push(x + cu, y, z + cv); T.n.push(0, -1, 0); T.a.push(1, 1, kind, 1); T.f.push(fx, fz, sp); } T.i.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
function waterGeo(T) { const g = new THREE.BufferGeometry(); if (!T.p.length) return g;
  g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3));
  g.setAttribute('aWa', new THREE.Float32BufferAttribute(T.a, 4)); g.setAttribute('aFl', new THREE.Float32BufferAttribute(T.f, 3)); g.setIndex(T.i); g.computeBoundingSphere(); return g; }
// shaped block: every box face, culled only against full opaque neighbours on the cell boundary; textures keep world alignment
// overgrowth overlay and paint decal kept in a road block's state (-2 = none set, fall back to the Classic per-column arrays)
// Road paint on the Foothills maps is drawn by the shader along the road itself (roadAt gives the road's centre-line distance,
// distance along it and heading at a cell), so lines stay straight and smooth on curves and diagonals. The state only says
// painted (1) or worn thin (2). Without roadAt (older maps) the paint state picks one of the 1 m paint decals instead.
export let roadAt = null; export const setRoadAt = f => { roadAt = f; };
const RX = [-2, -2], RR = [0, 0, 1, 0, 0]; function roadExtras(df, fi, x, y, z) { RX[0] = RX[1] = -2; if (fi !== 2 || !df.road) return; const s = getState(x, y, z); if (!s) return; RX[0] = (s & 15) - 1; const p = (s >> 4) & 3;
  if (p && roadAt) { const q = roadAt(x + .5, z + .5); if (q) { RX[1] = 10 + q[3] * 2 + (p === 2 ? 1 : 0); RR[0] = q[0]; RR[1] = q[1]; RR[2] = Math.cos(q[2]); RR[3] = Math.sin(q[2]); RR[4] = q[2]; } else RX[1] = -1; return; }
  RX[1] = p ? (p - 1) * 2 + (s & 128 ? 1 : 0) : -1; }
function roadVert(T, dx, dz) { T.rr.push(T.p.length / 3 - 1, RR[0] - dx * RR[3] + dz * RR[2], RR[1] + dx * RR[2] + dz * RR[3], RR[4]); } // vertex offset from the cell centre
function addShape(T, x, y, z, id) { const df = DEF[id], wv = wearOf(x, y, z, id), boxes = cellBoxes(id, x, y, z, true), P = [0, 0, 0], Q = [0, 0, 0], wood = df.conn === 'wood' || df.conn === 'root', hv = !df.shape && !df.conn ? .5 : 0;
  for (const b of boxes) FACES.forEach((f, fi) => { const onEdge = f.s > 0 ? b[f.d + 3] >= 1 : b[f.d] <= 0;
    if (b[f.d + 3] - b[f.d] < 1e-3 && (f.s > 0) !== (b[f.d] < .5)) return; // flat sheet (ivy): only the side facing out of the wall
    if (onEdge) { P[0] = x; P[1] = y; P[2] = z; P[f.d] += f.s; const nb = get(P[0], P[1], P[2]); if (nb && DEF[nb].opaque && !((f.d !== 1 || f.s < 0) && halfNb(nb, P[0], P[1], P[2]))) return; }
    const sx = b[3] - b[0], sy = b[4] - b[1], sz = b[5] - b[2], gx = wood && !b[6] ? (sx > sy && sx >= sz ? 0 : sz > sy && sz > sx ? 2 : 1) : 1, swapG = (gx === 0 && f.d !== 0) || (gx === 2 && f.d === 0); // bark grain runs along a limb
    roadExtras(df, fi, x, y, z); const rov = RX[0] >= 0 ? RX[0] : -1, rdc = RX[1] >= 0 ? RX[1] : -1;
    const layer = b[6] ? L[b[6]] : layerFor(id, fi, x, y, z), base = T.p.length / 3, corners = f.s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
    const shade = f.d === 1 ? (f.s > 0 ? 1 : .82) : onEdge ? .94 : .88;
    for (const [cu, cv] of corners) { Q[f.d] = f.s > 0 ? b[f.d + 3] : b[f.d]; Q[f.u] = cu ? b[f.u + 3] : b[f.u]; Q[f.v] = cv ? b[f.v + 3] : b[f.v];
      T.p.push(x + Q[0], y + Q[1], z + Q[2]); T.c.push(shade, shade, shade); const wx = Q[0], wy = Q[1], wz = Q[2]; let tu, tv;
      if (f.d === 1) { tu = wx; tv = 1 - wz; } else if (f.d === 0) { tu = f.s > 0 ? 1 - wz : wz; tv = Math.min(1, wy + hv); } else { tu = f.s > 0 ? wx : 1 - wx; tv = Math.min(1, wy + hv); }
      if (swapG) T.uv.push(tv, tu); else T.uv.push(tu, tv); T.n.push(f.d === 0 ? f.s : 0, f.d === 1 ? f.s : 0, f.d === 2 ? f.s : 0); T.l.push(layer); T.e.push(df.emit); T.sw.push(0); T.w.push(wv + (df.shine && f.d === 1 && f.s > 0 ? df.shine * 8 : 0)); T.o.push(rov); T.dc.push(rdc); if (rdc >= 10) roadVert(T, Q[0] - .5, Q[2] - .5); }
    T.i.push(base, base + 1, base + 2, base, base + 2, base + 3); }); }
// plants: crossed sprites. Each block picks a sprite variant, turns, leans off centre and gets its own size and tint, so no two clumps match.
// df.pl sprite ('name*' = variants), df.ph [min, max] height, df.pw half width, df.pg 'bush' = three planes (fuller shrubs)
const PLV = {}; // 'pFern*' -> variant count, filled by setLayers
function addPlant(T, x, y, z) {
  const df = DEF[get(x, y, z)], ground = get(x, y - 1, z), k = ground === B.dead ? 2 : (hash(x, z, 4) < .5 ? 0 : 1);
  let layer = L['plant' + k]; if (df.pl) layer = df.pl.endsWith('*') ? L[df.pl.slice(0, -1) + (1 + Math.floor(hash(x, z, 9) * (PLV[df.pl] || 1)))] : L[df.pl];
  const h = df.ph ? df.ph[0] + hash(x, z, 6) * (df.ph[1] - df.ph[0]) : .75 + hash(x, z, 6) * .5, j = (hash(x, z, 7) - .5) * .3, m = (hash(x, z, 2) - .5) * .3, cx = x + .5 + j, cz = z + .5 + m;
  const tint = (df.pl ? 1.02 : .85) + hash(x, z, 1) * .3, hue = (hash(x, z, 11) - .5) * .12, tr = tint * (1 + hue), tg = tint, tb = tint * (1 - hue);
  const wet = isLiquid(ground), wy = wet ? WATER_TOP - 1 : 0; /* standing in water: rooted on the bed below, drawn from the surface up */
  if (df.pg === 'flat') { const b = T.p.length / 3, s = .5 + hash(x, z, 12) * .1, a = hash(x, z, 10) * Math.PI * 2, c = Math.cos(a) * s * Math.SQRT2, sn = Math.sin(a) * s * Math.SQRT2, yy = y + wy + .006 + hash(x, z, 3) * .006;
    const X = x + .5 + j * .3, Z = z + .5 + m * .3; for (const [u, v] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) T.p.push(X + (u * c - v * sn), yy, Z + (u * sn + v * c));
    T.uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let q = 0; q < 4; q++) { T.c.push(tr, tg, tb); T.n.push(0, 1, 0); T.l.push(layer); T.o.push(-1); T.dc.push(-1); T.e.push(-.3); T.sw.push(0); T.w.push(0); }
    T.i.push(b, b + 2, b + 1, b, b + 3, b + 2); return; }
  const n = df.pg === 'bush' ? 3 : 2, w = (df.pw || .45) * (.85 + hash(x, z, 12) * .3) * Math.SQRT2, rot = df.pl ? hash(x, z, 10) * Math.PI : Math.PI / 4, flip = hash(x, z, 13) < .5;
  for (let p = 0; p < n; p++) { const a = rot + p * Math.PI / n, ax = Math.cos(a) * w, az = Math.sin(a) * w, b = T.p.length / 3;
    const yb = y + wy - (halfAt(x, y - 1, z) ? .5 : 0); T.p.push(cx - ax, yb, cz - az, cx + ax, yb, cz + az, cx + ax, yb + h, cz + az, cx - ax, yb + h, cz - az);
    if (flip) T.uv.push(1, 0, 0, 0, 0, 1, 1, 1); else T.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let q = 0; q < 4; q++) { T.c.push(tr, tg, tb); T.n.push(0, 1, 0); T.l.push(layer); T.o.push(-1); T.dc.push(-1); T.e.push(df.nat === 'leaf' ? -1 : -.55); T.sw.push(q > 1 ? 1 : 0); T.w.push(0); }
    T.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
}
function geo(T) { const g = new THREE.BufferGeometry(); if (!T.p.length) return g;
  g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(T.uv, 2));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(T.l, 1)); g.setAttribute('aO', new THREE.Float32BufferAttribute(T.o, 1)); g.setAttribute('aD', new THREE.Float32BufferAttribute(T.dc, 1));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(T.e, 1)); g.setAttribute('aS', new THREE.Float32BufferAttribute(T.sw, 1)); g.setAttribute('aW', new THREE.Float32BufferAttribute(T.w, 1));
  if (T.rr && T.rr.length) { const a = new Float32Array(T.p.length); for (let q = 0; q < T.rr.length; q += 4) a.set([T.rr[q + 1], T.rr[q + 2], T.rr[q + 3]], T.rr[q] * 3); g.setAttribute('aR', new THREE.Float32BufferAttribute(a, 3)); }
  g.setIndex(T.i); g.computeBoundingSphere(); return g; }
export function setLayers(names) { L = names; for (const n in names) { const m = /^(p[A-Z]\w*?)(\d+)$/.exec(n); if (m) PLV[m[1] + '*'] = Math.max(PLV[m[1] + '*'] || 0, +m[2]); } }
export const layerNames = () => L;

// ---- raycast through blocks (DDA). Returns {x,y,z, nx,ny,nz, dist} for the first non-air, non-collider block.
// studio floor view: blocks at or above cutY are hidden and can't be aimed at
export let cutY = Infinity; export const setCut = v => { cutY = v; };
export function raycast(o, d, max, pred = id => id !== 0 && id !== B.collide && !DEF[id].liquid) { // water is looked through (aim at the river bed); pass a pred to hit it
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
  let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz; let nx = 0, ny = 0, nz = 0, t = 0;
  while (t <= max) { const id = y >= cutY ? 0 : get(x, y, z); if (pred(id)) return { x, y, z, nx, ny, nz, dist: t, id };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += tdy; ny = -sy; nx = nz = 0; } else { z += sz; t = tz; tz += tdz; nz = -sz; nx = ny = 0; } }
  return null;
}
