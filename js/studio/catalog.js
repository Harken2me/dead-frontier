// Studio catalogue of the game's general props and vehicles (everything the town uses), so the studio can place them.
// Pure data: each entry names a decor type the world already knows, how it mounts, and any settings it needs.
// mount: floor | surface (floor or table top) | wall | ceil. ex = extra fields stored on the placed object.

const G = (group, list) => list.map(([k, name, mount, ex, type]) => [k, { name, mount, group, type: type || k, ex }]);
export const PROP_GROUPS = ['Kitchen', 'Home', 'Bathroom and laundry', 'Office and shop', 'Garage and work', 'Street', 'Building outside', 'Yard and garden', 'Debris and decay', 'Story scenes'];
export const GAME_PROPS = Object.fromEntries([
  ...G('Kitchen', [['microwave', 'Microwave', 'surface'], ['toaster', 'Toaster', 'surface'], ['kettle', 'Kettle', 'surface'], ['blender', 'Blender', 'surface'], ['coffee', 'Coffee machine', 'surface'],
    ['dishes', 'Dirty dishes', 'surface'], ['pots', 'Pots and pans', 'surface'], ['cans', 'Tin cans', 'surface'], ['bottles', 'Bottles', 'surface'], ['jars', 'Jars', 'surface'], ['cereal', 'Cereal boxes', 'surface'],
    ['rotfood', 'Rotten food', 'surface'], ['meal', 'Abandoned meal', 'surface'], ['kclutter', 'Counter clutter', 'surface'], ['overhead', 'Overhead cabinets', 'wall'], ['hood', 'Cooker hood', 'wall'], ['trashcan', 'Kitchen bin', 'floor']]),
  ...G('Home', [['lamp', 'Table lamp', 'surface'], ['clock', 'Wall clock', 'wall'], ['books', 'Books', 'surface'], ['shoes', 'Shoes', 'floor'], ['hamper', 'Laundry basket', 'floor'], ['clothes', 'Clothes pile', 'floor'],
    ['suitcase', 'Suitcase', 'floor'], ['teddy', 'Teddy bear', 'surface'], ['rug', 'Rug', 'floor', { w: 2.2, d: 1.6 }], ['clutter', 'Room clutter', 'floor'],
    ['frame', 'Picture frame', 'wall', { photo: false }], ['framephoto', 'Family photo', 'wall', { photo: true }, 'frame'], ['framesmall', 'Photo on a stand', 'surface', { photo: true, small: true }, 'frame']]),
  ...G('Bathroom and laundry', [['medcab', 'Mirror cabinet', 'wall'], ['bclutter', 'Bathroom clutter', 'surface'], ['towelrack', 'Towel rail', 'wall'], ['tp', 'Toilet roll holder', 'wall'], ['towel', 'Towel', 'floor'],
    ['mopbucket', 'Mop and bucket', 'floor'], ['ironing', 'Ironing board', 'floor'], ['broom', 'Broom', 'floor']]),
  ...G('Office and shop', [['pcmonitor', 'Computer monitor', 'surface'], ['keyboard', 'Keyboard', 'surface'], ['deskphone', 'Desk phone', 'surface'], ['register', 'Cash register', 'surface'], ['evbox', 'Archive box', 'surface'],
    ['eradio', 'Emergency radio', 'surface'], ['cart', 'Shopping cart', 'floor'], ['newsbox', 'Newspaper box', 'floor'], ['phone', 'Payphone', 'floor']]),
  ...G('Garage and work', [['toolwall', 'Tool wall', 'wall'], ['gascan', 'Gas can', 'floor'], ['jack', 'Trolley jack', 'floor'], ['propane', 'Propane tank', 'floor'], ['planks', 'Planks', 'floor'],
    ['pallet', 'Pallet', 'floor'], ['barrel', 'Oil drum', 'floor'], ['tyre', 'Tyre', 'floor'], ['bag', 'Trash bag', 'floor'], ['rolldoor', 'Roll-up door', 'floor']]),
  ...G('Street', [['cone', 'Traffic cone', 'floor'], ['jersey', 'Jersey barrier', 'floor'], ['grail', 'Guard rail', 'floor'], ['bollard', 'Bollard', 'floor'], ['hydrant', 'Fire hydrant', 'floor'], ['mailbox', 'Mailbox', 'floor'],
    ['bin', 'Street bin', 'floor'], ['bench', 'Bench', 'floor'], ['busstop', 'Bus stop', 'floor'], ['slight', 'Streetlight', 'floor'], ['tlight', 'Traffic light', 'floor'], ['ebox', 'Electrical box', 'floor'], ['meter', 'Parking meter', 'floor'],
    ['barrier', 'Striped barrier', 'floor'], ['signstop', 'Stop sign', 'floor', { kind: 'stop' }, 'sign'], ['signquar', 'Quarantine sign', 'floor', { kind: 'quar', wide: true }, 'sign'], ['signevac', 'Evacuation sign', 'floor', { kind: 'evac' }, 'sign'], ['post', 'Utility pole', 'floor', { h: 6 }]]),
  ...G('Building outside', [['ac', 'Wall AC unit', 'wall'], ['roof', 'Rooftop unit', 'floor'], ['pipe', 'Drainpipe', 'floor', { h: 4 }], ['awning', 'Shop awning', 'wall', { len: 4, a: [150, 52, 44], b: [214, 204, 184] }],
    ['awninggreen', 'Green awning', 'wall', { len: 4, a: [62, 96, 70], b: [206, 198, 170] }, 'awning'], ['tag', 'Graffiti', 'wall', { text: 'KEEP OUT', col: '#b8322a', w: 3, h: 1 }], ['mast', 'Radio mast', 'floor'], ['dish', 'Satellite dish', 'floor'], ['antenna', 'Cell antenna', 'floor'], ['vent', 'Ceiling vent', 'ceil'], ['hangvines', 'Hanging vines', 'wall']]),
  ...G('Yard and garden', [['porchchair', 'Porch chair', 'floor'], ['rocker', 'Rocking chair', 'floor'], ['patiotable', 'Patio table', 'floor'], ['lawnchair', 'Lawn chair', 'floor'], ['grill', 'Barbecue', 'floor'],
    ['planter', 'Planter', 'floor'], ['flowerpot', 'Flower pot', 'surface'], ['rainbarrel', 'Rain barrel', 'floor'], ['recycle', 'Recycling bin', 'floor'], ['doghouse', 'Doghouse', 'floor'], ['dogbowl', 'Dog bowl', 'floor'],
    ['swing', 'Swing set', 'floor'], ['slide', 'Slide', 'floor'], ['tramp', 'Trampoline', 'floor'], ['clothesline', 'Washing line', 'floor'], ['firewood', 'Firewood stack', 'floor'], ['stump', 'Tree stump', 'floor'],
    ['birdbath', 'Bird bath', 'floor'], ['gnome', 'Garden gnome', 'floor'], ['picket', 'Picket fence', 'floor'], ['grave', 'Grave', 'floor']]),
  ...G('Debris and decay', [['rubble', 'Rubble', 'floor'], ['glass', 'Broken glass', 'floor'], ['litter', 'Litter', 'floor'], ['ctiles', 'Fallen ceiling tiles', 'floor'], ['drywall', 'Drywall chunks', 'floor'],
    ['garbage', 'Garbage pile', 'floor'], ['tarp', 'Tarp-covered pile', 'floor'], ['jugs', 'Water jugs', 'floor'], ['cases', 'Supply cases', 'floor'], ['wires', 'Hanging wires', 'ceil']]),
  ...G('Story scenes', [['sleeparea', 'Sleeping spot', 'floor'], ['memorial', 'Memorial', 'floor'], ['cake', 'Birthday cake', 'surface'], ['presents', 'Presents', 'floor'], ['schoolbag', 'School bag', 'floor'], ['toycar', 'Toy car', 'floor']])]);
// name of a placed decor type, for the inspector
export const PROP_NAME = {}; for (const [k, e] of Object.entries(GAME_PROPS)) if (!PROP_NAME[e.type] || k === e.type) PROP_NAME[e.type] = e.name;

// vehicles: real cars (with colliders, trunks) and loose vehicle parts (decor 'veh')
export const VEHICLES = { sedan: { name: 'Sedan' }, pickup: { name: 'Pickup truck' }, police: { name: 'Police car' }, wagon: { name: 'Station wagon' }, suv: { name: 'SUV' },
  van: { name: 'Van', len: 3.6 }, ambulance: { name: 'Ambulance', len: 3.6 }, ambopen: { name: 'Ambulance, back doors open', len: 3.6 }, reefer: { name: 'Refrigerated truck (morgue overflow)', len: 3.6 }, bus: { name: 'School bus', len: 5.4 }, burnt: { name: 'Burnt-out car' } };
export const VEH_PARTS = { moto: 'Motorbike', bike: 'Bicycle', cardoor: 'Car door', hood: 'Car bonnet', bumper: 'Bumper' };
// cells a car blocks, like the town's car(): 2 high, a rotated box len x wid (half sizes, in metres at 1.5x scale)
export function carCells(c, GY) { const AL = c.len || 3.2, AC = c.wid || 1.3, co = Math.cos(c.ry), sn = Math.sin(c.ry), y0 = Math.round(c.y ?? GY + 1), out = [];
  for (let cz = Math.floor(c.z - 7); cz <= c.z + 7; cz++) for (let cx = Math.floor(c.x - 7); cx <= c.x + 7; cx++) { const dx = cx + .5 - c.x, dz = cz + .5 - c.z, along = dx * sn + dz * co, across = dx * co - dz * sn;
    if (Math.abs(along) > AL || Math.abs(across) > AC) continue; out.push([cx, y0, cz], [cx, y0 + 1, cz]); }
  return out; }
