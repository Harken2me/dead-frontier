// Radio bands and stations. Pure data: js/ui/radio.js plays them.
// Every station runs on its own loop clock, so tuning in drops you into the middle of the broadcast, like a real radio.
// Voices come later: give a station `clips` (one audio file per line, same order as `lines`), or a line its own `clip`.
// Until a clip exists, a line plays as muffled radio talk and its words show as subtitles.
//
// Line fields: s = words (or a function of the game state for live text), d = seconds on air,
//   k = what you hear: 'voice' (default), 'tone' (two-tone alert), 'morse' (s is sent in Morse), 'music', 'chime', 'quiet'.
//   who = speaker name shown over the subtitle (falls back to the station's host).

export const BANDS = {
  AM: { label: 'AM', unit: 'kHz', min: 530, max: 1700, step: 10, coarse: 50, width: 14, dp: 0, ticks: 50, nums: [600, 800, 1000, 1200, 1400, 1600], night: 1.5 },
  FM: { label: 'FM', unit: 'MHz', min: 88, max: 108, step: .1, coarse: .5, width: .28, dp: 1, ticks: .5, nums: [88, 92, 96, 100, 104, 108], night: 1 },
  SW: { label: 'SW', unit: 'MHz', min: 5.9, max: 15.8, step: .005, coarse: .1, width: .022, dp: 3, ticks: .25, nums: [6, 8, 10, 12, 14], night: 1.8 },
  WB: { label: 'WX', unit: 'MHz', min: 162.4, max: 162.55, step: .025, coarse: .025, width: .011, dp: 3, ticks: .025, nums: [162.4, 162.45, 162.5, 162.55], night: 1 }
};
export const BAND_ORDER = ['AM', 'FM', 'SW', 'WB'];

const W = st => st.rain > .2 ? (st.rain > .6 ? 'heavy rain' : 'rain') : st.rainTgt > 0 ? 'clouds building, rain on the way' : 'clear';
const hr = st => { const m = Math.round(st.clock || 0) % 1440; let h = Math.floor(m / 60); const ap = h < 12 ? 'A M' : 'P M'; h = h % 12 || 12; return `${h} ${String(m % 60).padStart(2, '0')} ${ap}`; };

export const STATIONS = [
  { id: 'eoc', band: 'FM', freq: 91.3, name: 'County Emergency Loop', tag: 'EMERGENCY', host: 'Automated message', hours: [0, 24], power: .85,
    note: 'A solar repeater on the water tower, still looping the county\'s last order.',
    lines: [{ k: 'tone', s: '[Emergency alert tone]', d: 6 },
      { s: 'This is an emergency message from the Riverside County Emergency Operations Center.', d: 6 },
      { s: 'Residents of Riverside and the river towns are ordered to evacuate to the shelter at Riverside High School.', d: 7 },
      { s: 'Do not approach anyone showing signs of infection. Do not attempt to restrain them.', d: 6 },
      { s: 'Bring water, medication and identification. Pets cannot be accepted at the shelter.', d: 6 },
      { s: 'Route 7 north of the bridge is closed. Use the river road.', d: 5 },
      { s: 'Riverside General Hospital is not accepting patients. Repeat: do not go to the hospital.', d: 6 },
      { s: 'This message will repeat.', d: 3 }, { k: 'quiet', s: '', d: 4 }] },

  { id: 'ray', band: 'AM', freq: 1180, name: 'The Long Night', tag: 'AM 1180', host: 'Ray', hours: [20, 4], power: .7,
    note: 'One man with a generator and a record collection, somewhere up the valley.',
    lines: [{ s: 'Evening, whoever\'s still out there. This is Ray, and this is The Long Night.', d: 6 },
      { s: 'It\'s cold tonight. Cold keeps them slow. Use it, but don\'t trust it.', d: 6 },
      { s: 'Somebody left a message on the board at the grain elevator. Says the water tower in Millbrook is still clean.', d: 7 },
      { s: 'I can\'t check it for you. I don\'t leave this booth after dark and neither should you.', d: 6 },
      { s: 'Keep your lights off on the side that faces the road. They don\'t see much, but they see that.', d: 7 },
      { s: 'Here\'s one from before. My wife liked this one.', d: 5 },
      { k: 'music', s: '[Music]', d: 26 },
      { s: 'That was for Annie. Still here, still talking. Ray on The Long Night.', d: 6 },
      { s: 'If you\'ve got a radio that sends, I\'m listening on the hour. Tell me your name. I keep a list.', d: 7 },
      { k: 'quiet', s: '', d: 5 }] },

  { id: 'ra', band: 'FM', freq: 104.7, name: 'Restoration Authority', tag: 'RA SERVICE', host: 'Restoration Authority', hours: [6, 20], power: .95,
    note: 'Loud, clear and always on time. Their transmitter has fuel to spare.',
    lines: [{ k: 'chime', s: '[Three-note chime]', d: 3 },
      { s: 'Citizens. This is the Restoration Authority Recovery Service.', d: 5 },
      { s: 'Order has been restored in the eastern districts. Power and water are returning, block by block.', d: 7 },
      { s: 'Registered workers receive two meals a day, a cot, and protection under Authority law.', d: 7 },
      { s: 'Register at any Authority checkpoint. Bring your family. Bring your skills. Leave your weapons at the gate.', d: 7 },
      { s: 'Unregistered settlements in the river valley will be assessed for resettlement.', d: 6 },
      { s: 'The time is ' + '{time}' + '. Recovery is a choice. Choose it.', d: 6, live: st => `The time is ${hr(st)}. Recovery is a choice. Choose it.` },
      { k: 'quiet', s: '', d: 5 }] },

  { id: 'lamp', band: 'AM', freq: 760, name: 'The Shepherd\'s Lamp', tag: 'AM 760', host: 'Brother Amos', hours: [17, 23], power: .6,
    note: 'The Shepherds broadcast from the crossroads chapel at dusk.',
    lines: [{ s: 'Peace to you, traveller. You are listening to the Shepherd\'s Lamp.', d: 5 },
      { s: 'We do not ask where you have been. We ask only where you are going.', d: 6 },
      { s: 'The world that ended was not kind to the weak. We mean to be kinder than it was.', d: 6 },
      { s: 'The lamp is lit at the crossroads chapel every night. There is bread, and there is a door that locks.', d: 7 },
      { s: 'Come unarmed and come hungry. Both can be mended.', d: 5 },
      { k: 'music', s: '[A hymn on an old organ]', d: 20 },
      { k: 'quiet', s: '', d: 5 }] },

  { id: 'ark', band: 'SW', freq: 6.84, name: 'Unidentified numbers', tag: '6.840', host: 'A woman\'s voice', hours: [0, 24], power: .55,
    note: 'Groups of numbers, every hour, from nobody who will say who they are.',
    lines: [{ k: 'chime', s: '[Music-box tune]', d: 6 },
      { s: 'Attention. Seven. Four. Four. Nine. Two.', d: 6 }, { s: 'One. One. Zero. Eight. Six.', d: 5 }, { s: 'Three. Nine. Nine. Zero. Four.', d: 5 },
      { s: 'Ark. Ark. Ark.', d: 4 }, { s: 'Seven. Four. Four. Nine. Two.', d: 5 }, { s: 'End of message.', d: 3 }, { k: 'quiet', s: '', d: 8 }] },

  { id: 'sos', band: 'SW', freq: 9.41, name: 'Morse distress call', tag: '9.410', host: 'Morse code', hours: [0, 24], power: .45,
    note: 'A weak hand-keyed signal. Somebody is alive and asking for help.',
    lines: [{ k: 'morse', s: 'SOS SOS', d: 7 }, { k: 'morse', s: 'ALIVE ON HOSPITAL ROOF', d: 15 }, { k: 'morse', s: 'NEED ANTIBIOTICS', d: 11 }, { k: 'morse', s: 'STAIRS BLOCKED USE FIRE ESCAPE', d: 18 }, { k: 'quiet', s: '', d: 6 }] },

  { id: 'wx', band: 'WB', freq: 162.475, name: 'Weather Radio', tag: 'WX 4', host: 'Automated weather', hours: [0, 24], power: .8,
    note: 'An automated weather station. Its voice still reads the sky every few minutes.',
    lines: [{ k: 'tone', s: '[Weather tone]', d: 2 },
      { s: 'Automated weather station K-W-R-7, Riverside.', d: 4 },
      { s: '', d: 6, live: st => `Current conditions at ${hr(st)}: ${W(st)}.` },
      { s: '', d: 6, live: st => st.rainTgt > 0 && st.rain < .2 ? 'Forecast: rain likely within the hour. Seek shelter.' : st.rain > .2 ? 'Forecast: rain easing later.' : 'Forecast: dry. Winds light and variable.' },
      { s: 'River level: above flood stage at the Route 7 bridge.', d: 5 },
      { s: 'Station maintenance overdue. Station maintenance overdue.', d: 5 }, { k: 'quiet', s: '', d: 3 }] },

  { id: 'wkrv', band: 'FM', freq: 99.1, name: 'WKRV Classic Hits', tag: 'WKRV', host: 'Station automation', hours: [0, 24], power: .4,
    note: 'Nobody has run this station in years. The playlist computer is still on backup power.',
    lines: [{ s: 'W-K-R-V. Ninety-nine one. Riverside\'s classic hits.', d: 4 }, { k: 'music', s: '[Music]', d: 32 }, { k: 'music', s: '[Music]', d: 28 },
      { s: 'Coming up after the break: the drive-time traffic report.', d: 5 }, { k: 'quiet', s: '', d: 6 }] },

  { id: 'free', band: 'AM', freq: 1430, name: 'Free Territories Trade Hour', tag: 'AM 1430', host: 'Marla', hours: [11, 15], power: .55,
    note: 'Traders, farmers and anyone with something to swap.',
    lines: [{ s: 'You\'re on the Trade Hour. Free Territories, free people, fair weights.', d: 5 },
      { s: 'The Millbrook market opens on the first day of every week. No Authority scrip, no Banner tags.', d: 7 },
      { s: 'Wanted: salt, antibiotics, nine millimetre, seed potatoes. Paying in fuel and fresh eggs.', d: 7 },
      { s: 'A reminder: anyone selling hospital drugs had better know where they came from. People died for those.', d: 7 },
      { k: 'quiet', s: '', d: 5 }] },

  { id: 'banner', band: 'SW', freq: 12.15, name: 'Black Banner', tag: '12.150', host: 'Unknown man', hours: [0, 3], power: .5,
    note: 'Late at night, someone broadcasts just to be heard.',
    lines: [{ s: 'We hear you, Authority. Every checkpoint. Every convoy.', d: 5 }, { s: 'You count your people. We count your trucks.', d: 5 },
      { s: 'To the valley: lock your doors and keep your heads down. This isn\'t your fight. Not yet.', d: 7 }, { k: 'quiet', s: '', d: 6 }] }
];
