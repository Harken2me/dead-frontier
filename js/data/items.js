// Item, weapon, ammo, wearable and recipe tables.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../world/decor.js';
import * as Wd from '../world.js';
import { P } from '../game/player.js';
import { drawBars } from '../ui/hud.js';
const { B, DEF } = Wd;

// ---------- items ----------
const ITEMS = {
  hatchet: { label: 'Hatchet', weight: 1.4, tool: true }, pistol: { label: 'Pistol', weight: 1.1, tool: true },
  beans: { label: 'Canned beans', weight: .4, food: 30 }, water: { label: 'Water bottle', weight: .5, water: 35 }, bandage: { label: 'Bandage', weight: .1, heal: 25 },
  medkit: { label: 'First aid kit', weight: .5, heal: 60 },
  painkillers: { label: 'Painkillers', weight: .05, heal: 15 }, antibiotics: { label: 'Antibiotics', weight: .05, heal: 20 }, syringe: { label: 'Morphine syringe', weight: .02, heal: 40 },
  saline: { label: 'Saline bag', weight: .5, heal: 10, water: 30 }, splint: { label: 'Splint', weight: .3, heal: 30 }, gloves: { label: 'Surgical gloves', weight: .02, mat: true }, scalpel: { label: 'Scalpel', weight: .05, tool: true }, soda: { label: 'Can of soda', weight: .35, water: 20, food: 5 },
  crowbar: { label: 'Crowbar', weight: 2, tool: true }, st_wear: { label: 'Wear brush', weight: 0, tool: true, studio: true }, st_finish: { label: 'Wall finish roller', weight: 0, tool: true, studio: true }, st_decal: { label: 'Decal sprayer', weight: 0, tool: true, studio: true }, st_light: { label: 'Light placer', weight: 0, tool: true, studio: true }, st_select: { label: 'Selection tool', weight: 0, tool: true, studio: true }, st_door: { label: 'Door placer', weight: 0, tool: true, studio: true }, st_furn: { label: 'Furniture (attack to take one)', weight: 0, tool: true, studio: true }, st_prop: { label: 'Prop placer', weight: 0, tool: true, studio: true }, st_inspect: { label: 'Inspector', weight: 0, tool: true, studio: true }, st_marker: { label: 'Marker placer', weight: 0, tool: true, studio: true }, st_car: { label: 'Vehicle placer', weight: 0, tool: true, studio: true }, ammo: { label: '9mm rounds', weight: 0 },
  machete: { label: 'Machete', weight: .9, tool: true }, knife: { label: 'Combat knife', weight: .3, tool: true }, fireaxe: { label: 'Fire axe', weight: 2.6, tool: true }, bat: { label: 'Nailed bat', weight: 1.2, tool: true },
  r357: { label: '.357 rounds', weight: 0 }, shells: { label: 'Shotgun shells', weight: 0 }, r308: { label: '.308 rifle rounds', weight: 0 }, r556: { label: '5.56 rounds', weight: 0 }, arrow: { label: 'Arrows', weight: 0 }, bolt: { label: 'Crossbow bolts', weight: 0 }, fuel: { label: 'Fuel', weight: 0 }, rocket: { label: 'Rockets', weight: 0 }, flare: { label: 'Flares', weight: 0 },
  dogfood: { label: 'Dog food', weight: .45, food: 8 }, treats: { label: 'Dog treats', weight: .15, food: 3 }, catfood: { label: 'Cat food', weight: .2, food: 6 },
  venison: { label: 'Raw venison', weight: .5, food: 12, raw: 1 }, gamemeat: { label: 'Raw small game', weight: .25, food: 7, raw: 1 }, cookedmeat: { label: 'Cooked meat', weight: .4, food: 38 },
  hide: { label: 'Deer hide', weight: 1.4, mat: true }, pelt: { label: 'Fur pelt', weight: .5, mat: true }, antler: { label: 'Deer antler', weight: .6, mat: true },
  collar: { label: 'Leather dog collar', weight: .15, dog: true }, harness: { label: 'Tactical dog harness', weight: 1.2, dog: true }, dogbags: { label: 'Dog saddlebags', weight: .9, dog: true },
  saw: { label: 'Hand saw', weight: .7, tool: true }, shovel: { label: 'Shovel', weight: 1.8, tool: true }, hammer: { label: 'Claw hammer', weight: .7, tool: true }, wrench: { label: 'Pipe wrench', weight: 1.1, tool: true }, lighter: { label: 'Lighter', weight: .05, tool: true }, flashlight: { label: 'Flashlight', weight: .4, tool: true }, radio: { label: 'Emergency radio', weight: .7, tool: true }, sewkit: { label: 'Sewing kit', weight: .15, tool: true },
  cloth: { label: 'Cloth rags', weight: .1, mat: true }, paint: { label: 'Paint can', weight: .9, mat: true }, scrap: { label: 'Scrap metal', weight: .4, mat: true }, sticks: { label: 'Sticks', weight: .3, mat: true },
};
// ---- weapons (Lucas's weapon sheet). Guns: ammo item, magazine, damage body/head, seconds per shot, spread (rad), pellets, range, noise radius, aim fov, limb sharpness
const GUNS = {
  pistol: { label: 'Pistol', w: 1.1, am: 'ammo', mag: 12, dmg: 32, hd: 95, rt: .28, sp: .012, rng: 60, noise: 45, fov: 46, sh: 1, mode: 'Semi', rl: .9 },
  revolver: { label: 'Revolver', w: 1.3, am: 'r357', mag: 6, dmg: 55, hd: 150, rt: .5, sp: .008, rng: 60, noise: 50, fov: 44, sh: 1.2, mode: 'Double', rl: 1.6 },
  smg: { label: 'SMG', w: 2.6, am: 'ammo', mag: 25, dmg: 21, hd: 60, rt: .085, sp: .032, rng: 45, noise: 40, fov: 46, sh: .9, mode: 'Auto', auto: 1, rl: 1.4 },
  shotgun: { label: 'Pump shotgun', w: 3.4, am: 'shells', mag: 6, dmg: 15, hd: 34, rt: .85, sp: .075, pel: 8, rng: 26, noise: 60, fov: 50, sh: 1.4, mode: 'Pump', rl: 2.2 },
  pipegun: { label: 'Pipe shotgun', w: 2.2, am: 'shells', mag: 1, dmg: 14, hd: 30, rt: .6, sp: .11, pel: 7, rng: 18, noise: 55, fov: 54, sh: 1.3, mode: 'Single', rl: 1.8 },
  huntrifle: { label: 'Hunting rifle', w: 3.8, am: 'r308', mag: 5, dmg: 90, hd: 220, rt: 1.15, sp: .003, rng: 120, noise: 75, fov: 20, scope: 1, sh: 1.6, mode: 'Bolt', rl: 2.4 },
  rifle: { label: 'Assault rifle', w: 3.6, am: 'r556', mag: 30, dmg: 30, hd: 90, rt: .11, sp: .02, rng: 90, noise: 65, fov: 30, scope: 1, sh: 1.2, mode: 'Auto', auto: 1, rl: 1.8 },
  carbine: { label: 'Carbine', w: 3, am: 'r556', mag: 30, dmg: 27, hd: 80, rt: .1, sp: .022, rng: 80, noise: 60, fov: 40, sh: 1.1, mode: 'Auto', auto: 1, rl: 1.6 },
  lever: { label: 'Lever-action rifle', w: 3.4, am: 'r308', mag: 7, dmg: 70, hd: 180, rt: .7, sp: .006, rng: 90, noise: 65, fov: 42, sh: 1.4, mode: 'Lever', rl: 2.6 },
  sniper: { label: 'Ghillie sniper rifle', w: 6, am: 'r308', mag: 5, dmg: 140, hd: 320, rt: 1.4, sp: .001, rng: 170, noise: 85, fov: 12, scope: 1, sh: 2, mode: 'Bolt', rl: 2.8 },
  mpistol: { label: 'Machine pistol', w: 1.6, am: 'ammo', mag: 30, dmg: 16, hd: 48, rt: .06, sp: .045, rng: 35, noise: 40, fov: 50, sh: .8, mode: 'Auto', auto: 1, rl: 1.3 },
  flaregun: { label: 'Flare gun', w: .8, am: 'flare', mag: 1, dmg: 20, hd: 20, rt: .6, sp: 0, rng: 60, noise: 20, fov: 46, sh: 1, mode: 'Flare', rl: 1.4, proj: 'flare' },
  crossbow: { label: 'Crossbow', w: 3.2, am: 'bolt', mag: 1, dmg: 95, hd: 220, rt: .5, sp: .003, rng: 70, noise: 3, fov: 36, sh: 1.6, mode: 'Silent', rl: 1.6, bow: 1 },
  flamer: { label: 'Flamethrower', w: 9, am: 'fuel', mag: 100, dmg: 5, hd: 5, rt: .06, sp: 0, rng: 7, noise: 30, fov: 62, sh: 0, mode: 'Flame', rl: 3, auto: 1, flame: 1 },
  minigun: { label: 'Minigun', w: 18, am: 'r556', mag: 150, dmg: 26, hd: 70, rt: .045, sp: .04, rng: 80, noise: 80, fov: 60, sh: 1.3, mode: 'Spin', auto: 1, spin: 1, rl: 4 },
  rocket: { label: 'Rocket launcher', w: 7, am: 'rocket', mag: 1, dmg: 0, hd: 0, rt: 1, sp: 0, rng: 120, noise: 90, fov: 40, sh: 0, mode: 'Rocket', rl: 3, proj: 'rocket' },
  bow: { label: 'Recurve bow', w: 1.2, am: 'arrow', mag: 1, dmg: 62, hd: 160, rt: .95, sp: .005, rng: 55, noise: 3, fov: 44, sh: 1.5, mode: 'Silent', rl: .5, bow: 1 },
};
// melee: damage, seconds per swing, limb sharpness, block speed on wood / other (lower = faster)
const MELEE = {
  fists: { dmg: 9, cd: .45, sh: .5, wood: 1, other: 1 }, hatchet: { dmg: 34, cd: .55, sh: 1.6, wood: .35, other: .8 }, crowbar: { dmg: 30, cd: .6, sh: .9, wood: .55, other: .65 },
  machete: { dmg: 38, cd: .5, sh: 1.9, wood: .5, other: .9 }, knife: { dmg: 24, cd: .32, sh: 1.3, wood: .8, other: .95 }, fireaxe: { dmg: 50, cd: .85, sh: 2.1, wood: .25, other: .7 },
  bat: { dmg: 36, cd: .62, sh: .8, wood: .7, other: .8 }, scalpel: { dmg: 16, cd: .26, sh: 1, wood: .95, other: .95 }, hammer: { dmg: 24, cd: .45, sh: .7, wood: .6, other: .7 }, wrench: { dmg: 27, cd: .55, sh: .7, wood: .7, other: .7 },
};
const AMMO = { ammo: '9mm rounds', r357: '.357 rounds', shells: 'Shotgun shells', r308: '.308 rifle rounds', r556: '5.56 rounds', arrow: 'Arrows', bolt: 'Crossbow bolts', fuel: 'Fuel', rocket: 'Rockets', flare: 'Flares' };
const isAmmo = k => k in AMMO, addAmmo = (k, n) => { P.am[k] = (P.am[k] || 0) + n; drawBars(); };
const isGun = k => k in GUNS, meleeOf = k => MELEE[k] || MELEE.fists;
// ---- wearables (Lucas's clothing/armour sheet): slot, weight, armour (share of damage stopped), carry bonus (kg), look = character options when worn
const SLOTS = [['head', 'Head'], ['face', 'Face'], ['eyes', 'Eyes'], ['neck', 'Neck'], ['body', 'Body'], ['vest', 'Armour'], ['hands', 'Hands'], ['legs', 'Legs'], ['feet', 'Feet'], ['knees', 'Knees'], ['elbows', 'Elbows'], ['back', 'Back'], ['belt', 'Belt']];
const WEAR = {
  cap: ['Baseball cap', 'head', .15, 0, 0, { hat: 2, hatCol: 2 }], beanie: ['Beanie', 'head', .1, 0, 0, { hat: 1, hatCol: 12 }], trapper: ['Trapper hat', 'head', .3, 0, 0, { hat: 8, hatCol: 10 }],
  boonie: ['Boonie hat', 'head', .2, 0, 0, { hat: 6, hatCol: 7 }], cowboy: ['Cowboy hat', 'head', .3, 0, 0, { hat: 3, hatCol: 10 }], helmet: ['Military helmet', 'head', 1.4, .12, 0, { hat: 7, hatCol: 7 }],
  riothelm: ['Riot helmet', 'head', 1.6, .14, 0, { hat: 11 }], bikehelm: ['Bike helmet', 'head', .4, .06, 0, { hat: 12, hatCol: 2 }],
  gasmask: ['Gas mask', 'face', .8, .02, 0, { mask: 2 }], resp: ['Respirator', 'face', .3, 0, 0, { mask: 3 }], bandmask: ['Bandana mask', 'face', .05, 0, 0, { mask: 1, neckCol: 0 }],
  balaclava: ['Balaclava', 'face', .1, 0, 0, { mask: 4 }], skullmask: ['Skull mask', 'face', .3, .02, 0, { mask: 5 }],
  glasses: ['Glasses', 'eyes', .05, 0, 0, { glasses: 1 }], shades: ['Sunglasses', 'eyes', .05, 0, 0, { glasses: 2 }], skigog: ['Ski goggles', 'eyes', .15, 0, 0, { glasses: 3 }],
  scarf: ['Scarf', 'neck', .2, 0, 0, { neck: 2, neckCol: 2 }], bandana: ['Bandana', 'neck', .05, 0, 0, { neck: 1, neckCol: 0 }],
  tee: ['T-shirt', 'body', .2, 0, 0, { top: 0, topCol: 8, topPat: 0 }], tank: ['Tank top', 'body', .15, 0, 0, { top: 1, topCol: 8, topPat: 0 }], hoodie: ['Hoodie', 'body', .6, .01, 0, { top: 2, topCol: 4, topPat: 0 }],
  jacket: ['Field jacket', 'body', 1.1, .04, 1, { top: 3, topCol: 0, topPat: 0 }], flannel: ['Flannel shirt', 'body', .4, 0, 0, { top: 4, topCol: 2, topPat: 1 }], longcoat: ['Duster coat', 'body', 1.6, .05, 1, { top: 5, topCol: 3, topPat: 0 }],
  sheepskin: ['Sheepskin coat', 'body', 1.8, .05, 0, { top: 8, topCol: 10, topPat: 0 }], parka: ['Parka', 'body', 1.5, .04, 1, { top: 10, topCol: 7, topPat: 0 }], raincoat: ['Raincoat', 'body', .7, .01, 0, { top: 11, topCol: 14, topPat: 0 }],
  puffer: ['Puffer jacket', 'body', 1, .03, 0, { top: 12, topCol: 13, topPat: 0 }], sweater: ['Knit sweater', 'body', .6, .01, 0, { top: 13, topCol: 11, topPat: 0 }], striped: ['Striped shirt', 'body', .3, 0, 0, { top: 14, topCol: 8, topPat: 0 }],
  plates: ['Plate carrier', 'vest', 6, .35, 2, { vest: 1 }], medvest: ['Medic vest', 'vest', 1.2, .06, 3, { vest: 2 }], scraparm: ['Scrap armour', 'vest', 5, .25, 0, { vest: 3 }],
  signarm: ['Road-sign armour', 'vest', 4, .2, 0, { vest: 4 }], tyrearm: ['Tyre armour', 'vest', 5, .22, 0, { vest: 5 }], chainmail: ['Chainmail', 'vest', 7, .3, 0, { vest: 6 }],
  wgloves: ['Work gloves', 'hands', .2, .02, 0, { gloves: 2 }], fgloves: ['Fingerless gloves', 'hands', .15, .01, 0, { gloves: 1 }],
  jeans: ['Jeans', 'legs', .8, .01, 0, { pants: 0, pantsCol: 1 }], cargo: ['Cargo pants', 'legs', .9, .01, 2, { pants: 1, pantsCol: 15 }], camopants: ['Camo pants', 'legs', .9, .01, 2, { pants: 2, pantsCol: 11 }],
  worktrou: ['Work trousers', 'legs', 1, .02, 1, { pants: 4, pantsCol: 12 }],
  workboots: ['Work boots', 'feet', 1.2, .02, 0, { boots: 0 }], combatboots: ['Combat boots', 'feet', 1.3, .04, 0, { boots: 1 }], rubberboots: ['Rubber boots', 'feet', 1, .01, 0, { boots: 2 }], furboots: ['Fur boots', 'feet', 1.1, .01, 0, { boots: 3 }],
  kneepads: ['Knee pads', 'knees', .4, .03, 0, { x: 'knees' }], elbowpads: ['Elbow pads', 'elbows', .3, .02, 0, { x: 'elbows' }],
  backpack: ['Backpack', 'back', 1, 0, 12, { back: 1 }], hikepack: ['Hiking pack', 'back', 1.6, 0, 18, { back: 2 }], medpack: ['Medic pack', 'back', 1.2, 0, 9, { back: 3 }],
  toolbelt: ['Tool belt', 'belt', .8, 0, 3, { belt: 1 }], ammobelt: ['Ammo belt', 'belt', .6, 0, 2, { belt: 2 }], pouchbelt: ['Pouch belt', 'belt', .5, 0, 4, { belt: 3 }],
};
for (const [k, [label, slot, weight, ar, carry, look]] of Object.entries(WEAR)) ITEMS[k] = { label, weight, wear: true, slot, ar, carry, look };
for (const [k, g] of Object.entries(GUNS)) ITEMS[k] = { label: g.label, weight: g.w, tool: true, gun: true };
const isBlock = k => typeof k === 'number';
const itemLabel = k => isBlock(k) ? DEF[k].label : ITEMS[k].label;
const itemWeight = k => isBlock(k) ? .6 : ITEMS[k].weight;
const RECIPES = [{ out: 'bandage', n: 1, need: [['cloth', 2]], t: 2 }, { out: B.planks, n: 4, need: [[B.log, 1]], tools: [['saw', 'hatchet', 'fireaxe']], t: 4 }, { out: B.boards, n: 1, need: [[B.planks, 2]], label: 'Barricade block', tools: [['hammer']], t: 3 },
  { out: 'medkit', n: 1, need: [['bandage', 2], ['scrap', 1]], t: 3 }, { out: 'medkit', n: 1, need: [['bandage', 1], ['painkillers', 1], ['gloves', 1]], label: 'First aid kit (hospital supplies)', t: 3 }, { out: 'splint', n: 1, need: [[B.planks, 1], ['bandage', 1]], t: 3 }, { out: B.crate, n: 1, need: [[B.planks, 4], ['scrap', 1]], label: 'Crate block', tools: [['hammer']], t: 4 },
  { out: 'kneepads', n: 1, need: [['cloth', 2], ['scrap', 1]], tools: [['sewkit']], t: 4 }, { out: 'bandmask', n: 1, need: [['cloth', 1]], t: 1.5 }, { out: 'scraparm', n: 1, need: [['scrap', 6], ['cloth', 2]], tools: [['hammer']], t: 7 }, { out: 'signarm', n: 1, need: [['scrap', 4], ['paint', 1], ['cloth', 1]], tools: [['hammer']], t: 6 }, { out: 'chainmail', n: 1, need: [['scrap', 10]], tools: [['wrench', 'hammer']], t: 12 },
  { out: 'arrow', n: 4, need: [[B.planks, 1], ['scrap', 1]], label: 'Arrows', tools: [['knife', 'machete']], t: 4, anim: 'cut' }, { out: 'bat', n: 1, need: [[B.planks, 3], ['scrap', 2]], tools: [['hammer']], t: 4 }, { out: 'pipegun', n: 1, need: [['scrap', 6], [B.planks, 2], ['cloth', 1]], tools: [['hammer'], ['wrench']], t: 9 }, { out: 'shells', n: 3, need: [['scrap', 2], ['cloth', 1]], label: 'Hand-loaded shells', t: 4, anim: 'hands' },
  { out: 'bolt', n: 3, need: [[B.planks, 1], ['scrap', 1]], label: 'Crossbow bolts', tools: [['knife', 'machete']], t: 4, anim: 'cut' }, { out: 'flamer', n: 1, need: [['scrap', 12], [B.planks, 2], ['cloth', 2]], tools: [['wrench'], ['hammer']], t: 12 }, { out: 'crossbow', n: 1, need: [[B.planks, 4], ['scrap', 4], ['cloth', 2]], tools: [['saw'], ['hammer']], t: 10 },
  { out: 'cookedmeat', n: 1, need: [['venison', 1], [B.planks, 1]], label: 'Cook venison (small fire)', tools: [['lighter']], t: 8, anim: 'light' }, { out: 'cookedmeat', n: 1, need: [['gamemeat', 2], [B.planks, 1]], label: 'Cook small game (small fire)', tools: [['lighter']], t: 7, anim: 'light' }, { out: 'cloth', n: 3, need: [['pelt', 1]], label: 'Cut a pelt into rags', tools: [['knife', 'machete']], t: 3, anim: 'cut' }, { out: 'kneepads', n: 1, need: [['hide', 1]], label: 'Hide knee pads', tools: [['knife'], ['sewkit']], t: 6, anim: 'cut' }];

export { ITEMS, GUNS, MELEE, AMMO, isAmmo, addAmmo, isGun, meleeOf, SLOTS, isBlock, itemLabel, itemWeight, RECIPES };
