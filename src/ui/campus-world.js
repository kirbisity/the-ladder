// The university as a floor of its own: a tiered lecture hall, a library of
// stacks, reading tables and carrels, a corridor with a noticeboard and
// benches, a club room, a lab, two professors' offices and a coffee cart.
// Pure data in the same shape as office-world's buildLayout, so the walking,
// visits and drawing work unchanged; the campus-only furniture is drawn by
// campus-props.js.

const WIDTH = 46;
const DEPTH = 36;
const ROW_RISE = 6;
const DEFAULT_CAMERA = { x: 3, y: 1 };
const LAWN = 14;

// How full each part of campus is, as a share of its seats; a break empties it.
const CROWD = {
  term: { lecture: 0.72, library: 0.45, lab: 0.5, club: 0.75, bench: 0.5 },
  quiet: { lecture: 0.08, library: 0.18, lab: 0.25, club: 0.25, bench: 0.5 },
};

export const CAMPUS_ZONES = ['lecture', 'library', 'lab', 'club', 'bench'];

// Where the player sits in each zone, and where the camera looks from there.
const PLAYER_SEAT = {
  lecture: { match: (desk) => desk.zone === 'lecture' && desk.row === 2 && desk.column === 4, camera: { x: -1.5, y: -6 } },
  library: { match: (desk) => desk.zone === 'library' && desk.style === 'carrel' && desk.column === 3, camera: { x: 0, y: -3 } },
  lab: { match: (desk) => desk.zone === 'lab' && desk.row === 1 && desk.column === 1, camera: { x: 1, y: -3 } },
  club: { match: (desk) => desk.zone === 'club' && desk.column === 2, camera: { x: 1, y: -1 } },
  bench: { match: (desk) => desk.zone === 'bench' && desk.column === 0, camera: { x: 1, y: 0 } },
};

/**
 * Where a student spends the term, from the four shares (Study, Research, Clubs/Social, Rest): the largest wins.
 * Study is the lecture hall for undergraduates in term (the library in a break); research, and a graduate
 * student's study, is the lab when they have one and a library carrel otherwise.
 */
export function campusZone({ shares, inLab = false, level = 'undergrad', quiet = false }) {
  const top = shares.indexOf(Math.max(...shares));
  if (top === 2) return 'club';
  if (top === 3) return 'bench';
  if (top === 1 || level !== 'undergrad') return inLab ? 'lab' : 'library';
  return quiet ? 'library' : 'lecture';
}

const facingVector = (facing) => ({ x: Math.cos(facing), y: Math.sin(facing) });
const NORTH = -Math.PI / 2;
const SOUTH = Math.PI / 2;

/** Footprints on the walk grid of the campus-only furniture: [x, y, w, d]. */
export const CAMPUS_FOOTPRINT = {
  stack: (item) => [item.x, item.y, item.w, item.d],
  readingtable: (item) => [item.x, item.y, item.w, item.d],
  labrow: (item) => [item.x, item.y, item.w, item.d],
  lectern: (item) => [item.x, item.y, item.w, item.d],
  roundtable: (item) => [item.x, item.y, item.w, item.d],
  profdesk: (item) => [item.x, item.y, item.w, item.d],
  tree: (item) => [item.x, item.y, 0.9, 0.9],
  visitorchair: (item) => [item.x - 0.3, item.y - 0.3, 0.6, 0.6],
  bench: (item) => [item.x, item.y, item.w, 0.7],
};

/** The height of the floor at a point: the lecture hall's rows step up toward the back. */
export function floorHeight(layout, x, y) {
  const riser = layout.risers?.find((entry) => x >= entry.x && x < entry.x + entry.w && y >= entry.y && y < entry.y + entry.d);
  return riser ? riser.h : 0;
}

/** A seat's sort key: in front of what it faces, behind what faces it. */
const seatKey = (seat, facing) => seat.x + seat.y + (Math.sin(facing) + Math.cos(facing) < 0 ? 0.9 : -0.9);

/**
 * The campus floor plan. Options: zone (where the player sits; see campusZone) and quiet (a break: fewer people,
 * no lecture).
 *
 * Returns the same shape as buildLayout, plus risers (stepped floor), staff (professors, by place) and camera.
 */
export function buildCampusLayout(theme, { zone = 'lecture', quiet = false } = {}) {
  const rooms = [];
  const walls = [];
  const items = [];
  const desks = [];
  const pois = [];
  const risers = [];
  const room = (x0, y0, x1, y1, kind, floor, pattern) => rooms.push({ x0, y0, x1, y1, kind, floor, pattern });
  const wallAtX = (x, y0, y1, gaps = [], color = null) => walls.push({ axis: 'x', at: x, from: y0, to: y1, gaps, glass: false, color });
  const wallAtY = (y, x0, x1, gaps = [], color = null) => walls.push({ axis: 'y', at: y, from: x0, to: x1, gaps, glass: false, color });
  const item = (kind, x, y, options = {}) => items.push({ kind, x, y, ...options });
  const seat = (style, zone, x, y, seatAt, facing, foot, extra = {}) => {
    const entry = { kind: 'desk', style, zone, x, y, seat: seatAt, facing, foot, key: seatKey(seatAt, facing), ...extra };
    desks.push(entry);
    items.push(entry);
    return entry;
  };
  const poi = (id, x, y, label, extra = {}) => pois.push({ id, x, y, label, ...extra });

  room(0, 0, 8, DEPTH, 'lobby', '#d9d3c5', 'tile');
  room(8, 0, 30, 16, 'hall', '#b98a58', 'wood');
  room(30, 0, WIDTH, 22, 'library', '#9c6b44', 'wood');
  room(8, 16, 30, 22, 'corridor', '#d9d3c5', 'tile');
  room(8, 22, 20, DEPTH, 'club', '#9c7a8c', 'carpet');
  room(20, 22, 30, DEPTH, 'lab', '#dfe3e6', 'tile');
  room(30, 22, 38, 30, 'office', '#b88a56', 'wood');
  room(38, 22, WIDTH, 30, 'office', '#ad8152', 'wood');
  room(30, 30, WIDTH, DEPTH, 'cafe', '#e4d8c2', 'tile');
  // Outside the cutaway's open edges, the quad: a lawn with paths and trees, seen but not walked.
  room(WIDTH, 0, WIDTH + LAWN, DEPTH + LAWN, 'lawn', '#79ad57', 'grass');
  room(0, DEPTH, WIDTH, DEPTH + LAWN, 'lawn', '#79ad57', 'grass');
  room(WIDTH + 3, 0, WIDTH + 5, DEPTH + 5, 'path', '#d8cdb4', 'carpet');
  room(0, DEPTH + 3, WIDTH + 5, DEPTH + 5, 'path', '#d8cdb4', 'carpet');

  const panel = '#cdb48c';
  wallAtX(8, 0, 16, [[11, 13.5]], panel);
  wallAtY(16, 8, 30, [[8.3, 10.5], [18, 20.5], [27.6, 29.8]], panel);
  wallAtX(30, 0, 22, [[17.6, 20.6]]);
  wallAtY(22, 8, WIDTH, [[11, 14], [23, 26]]);
  wallAtX(8, 22, DEPTH, [[24, 27]]);
  wallAtX(20, 22, DEPTH, [[31, 33.5]]);
  wallAtX(30, 22, DEPTH, [[26.8, 28.8], [32, 34.5]]);
  wallAtX(38, 22, 30);
  wallAtY(30, 30, WIDTH, [[33, 35], [41, 43]]);

  // The lecture hall: a long blackboard and a projector screen on the back wall, a lectern, a desk for the lecturer,
  // and five rows of tablet-arm seats stepping up toward the door.
  item('sign', 12.5, 0.15, { w: 7, text: 'LECTURE HALL 1', z: 134, key: -0.6 });
  item('blackboard', 10.4, 0.2, { w: 11.2, key: -0.5 });
  item('projscreen', 22.6, 0.2, { w: 5.8, key: -0.5 });
  item('table', 11.6, 2.4, { w: 3.2, d: 1.2, color: '#7a4f2f', papers: true });
  item('lectern', 17.6, 3.4, { w: 1, d: 0.8 });
  const columns = [10.5, 11.8, 13.1, 14.4, 15.7, 17.0, 20.2, 21.5, 22.8, 24.1, 25.4, 26.7];
  for (let row = 0; row < 5; row += 1) {
    const y = 6 + row * 2;
    const h = row * ROW_RISE;
    if (row > 0) risers.push({ x: 8.2, y: y - 0.6, w: 21.6, d: row === 4 ? 16 - (y - 0.6) : 2, h });
    columns.forEach((x, column) => seat('tablet', 'lecture', x, y, { x: x + 0.45, y: y + 0.45, z: h }, NORTH, [x, y, 0.9, 0.9], { row, column }));
  }
  risers.forEach((entry) => item('riser', entry.x, entry.y, { w: entry.w, d: entry.d, h: entry.h, key: -1 }));

  // The library: wall shelves under the name, free-standing stacks in rows, two long reading tables with green
  // lamps, and a row of study carrels.
  item('sign', 34.5, 0.15, { w: 5, text: 'LIBRARY', z: 160, key: -0.6 });
  for (let shelf = 0; shelf < 6; shelf += 1) item('stack', 30.4 + shelf * 2.55, 0.2, { w: 2.45, d: 0.7, h: 128, key: -0.4 });
  for (const y of [3.2, 6.2, 9.2]) for (const x of [31, 33.8, 38.4, 41.2]) item('stack', x, y, { w: 2.8, d: 0.9, h: 104 });
  let readingColumn = 0;
  for (const start of [31.2, 38.6]) {
    for (let segment = 0; segment < 4; segment += 1) {
      const x = start + segment * 1.4;
      item('readingtable', x, 12, { w: 1.4, d: 1.4, lamp: segment % 2 === 0, books: segment % 2 === 1 });
      seat('reading', 'library', x, 11.2, { x: x + 0.7, y: 11.3, z: 0 }, SOUTH, null, { column: readingColumn });
      seat('reading', 'library', x, 14.1, { x: x + 0.7, y: 14.2, z: 0 }, NORTH, null, { column: readingColumn + 1 });
      readingColumn += 2;
    }
  }
  for (let column = 0; column < 8; column += 1) {
    const x = 31 + column * 1.75;
    seat('carrel', 'library', x, 17.2, { x: x + 0.8, y: 18.6, z: 0 }, NORTH, [x, 17.2, 1.6, 0.9], { column });
  }
  item('plant', 44.6, 20.6, { size: 1.2 });

  // The corridor and the lobby: a noticeboard of flyers, benches, potted trees, windows onto the lawn.
  item('noticeboard', 12.6, 16.3, { w: 4.2, key: 16.3 + 16.8 + 0.6 });
  item('noticeboard', 2, 0.2, { w: 3.6, tall: true, key: -0.5 });
  for (const [x, column] of [[22.2, 0], [24.6, 1]]) seat('bench', 'bench', x, 16.5, { x: x + 0.9, y: 17.0, z: 0 }, SOUTH, [x, 16.5, 1.8, 0.7], { column });
  seat('bench', 'bench', 1, 24.4, { x: 1.9, y: 24.9, z: 0 }, SOUTH, [1, 24.4, 1.8, 0.7], { column: 2 });
  for (const [x, y] of [[17, 20.6], [26.4, 20.6], [6.4, 2.6], [6.4, 13.6], [6.4, 30.4], [1, 33.6], [1, 14]]) item('tree', x, y);
  item('cooler', 0.6, 7.4);
  item('sign', 1.5, 0.15, { w: 4.2, text: 'NOTICES', z: 112, key: -0.6 });

  // The club room: a round table, posters, a sofa and beanbags.
  item('sign', 9.5, 22.25, { w: 4.5, text: 'STUDENT CLUBS', z: 62, key: 22.25 + 14 + 0.6, small: true });
  item('posters', 14.6, 22.25, { w: 4.8, key: 22.25 + 19.4 + 0.6 });
  item('roundtable', 11.7, 27.2, { w: 2.6, d: 2.6, key: 13 + 28.5 });
  const club = [[13, 26.5, SOUTH], [14.95, 28.5, Math.PI], [13, 30.5, NORTH], [11.05, 28.5, 0]];
  club.forEach(([x, y, facing], column) => seat('club', 'club', x, y, { x, y, z: 0 }, facing, null, { column }));
  item('couch', 15.8, 33.6, { w: 3, color: '#b05a3c' });
  item('beanbag', 10, 33.6, { color: '#e9b949' });
  item('beanbag', 17.6, 25.2, { color: '#4aa3d9' });

  // The lab: two benches of equipment with stools.
  item('sign', 21, 22.25, { w: 3, text: 'LAB 3B', z: 62, key: 22.25 + 24 + 0.6, small: true });
  for (const [row, y] of [[0, 25], [1, 29.6]]) {
    for (let column = 0; column < 3; column += 1) {
      const x = 21.2 + column * 2;
      item('labrow', x, y, { w: 2, d: 1.2, gear: column % 2 });
      seat('stool', 'lab', x, y + 1.8, { x: x + 1, y: y + 1.9, z: 0 }, NORTH, null, { row, column });
    }
  }
  item('filing', 26.2, 34.6, { w: 2.4 });

  // Two professors' offices: a desk piled with papers, a bookshelf, a chair facing the desk.
  const staff = [];
  for (const [x, name] of [[30, 'advisor'], [38, 'professor']]) {
    item('stack', x + 0.5, 22.35, { w: 3.6, d: 0.6, h: 74 });
    item('profdesk', x + 2.2, 24.8, { w: 2.8, d: 1.2 });
    item('visitorchair', x + 3.6, 27, { facing: NORTH });
    item('plant', x + 6.6, 22.6, { size: 1 });
    item('sign', x + 2.6, 30.25, { w: 3, text: name === 'advisor' ? 'ADVISOR' : 'FACULTY', z: 58, key: 30.25 + x + 5.6 + 0.6, small: true });
    staff.push({ role: name, x: x + 3.6, y: 24.2, z: 0, facing: SOUTH, seated: true, key: x + 3.6 + 24.2 + 0.6 });
  }
  item('globe', 44.8, 26);
  if (!quiet) staff.push({ role: 'lecturer', x: 18.1, y: 2.7, z: 0, facing: SOUTH, seated: false, key: 18.1 + 2.7 });

  item('kerb', 0, DEPTH - 0.3, { w: WIDTH, d: 0.3 });
  item('kerb', WIDTH - 0.3, 0, { w: 0.3, d: DEPTH });
  for (let index = 0; index < 7; index += 1) {
    item('tree', WIDTH + 7 + (index % 2) * 3, 2 + index * 5.5, { big: true });
    item('tree', 3 + index * 6.5, DEPTH + 7 + (index % 2) * 3, { big: true });
  }
  item('bench', WIDTH + 1.2, 12, { w: 1.8 });
  item('bench', 18, DEPTH + 1.2, { w: 1.8 });

  // The coffee cart.
  item('counter', 40, 34.6, { w: 4, d: 1 });
  item('coffee', 41, 34.7);
  item('table', 33, 31.6, { w: 1.4, d: 1.4, color: '#d9dde2', high: true });
  item('table', 36.4, 33.2, { w: 1.4, d: 1.4, color: '#d9dde2', high: true });
  item('plant', 45, 30.6, { size: 1.1 });

  poi('meeting', 33.6, 28.6, 'Office hours', { kind: 'meeting' });
  poi('pantry', 41.8, 32.8, 'Coffee cart', { kind: 'pantry' });
  poi('lounge', 4.5, 20, 'Sit on the bench', { kind: 'lounge' });

  // The player's seat, then who else is here: a share of each zone's seats, the nearest first.
  const plan = PLAYER_SEAT[zone] ?? PLAYER_SEAT.lecture;
  const playerDesk = desks.find(plan.match);
  playerDesk.player = true;
  const crowd = CROWD[quiet ? 'quiet' : 'term'];
  const others = desks.filter((desk) => !desk.player);
  others.forEach((desk, index) => { if (((index * 7919 + 13) % 101) / 101 < crowd[desk.zone]) desk.peer = true; });
  const distance = (desk) => Math.hypot(desk.seat.x - playerDesk.seat.x, desk.seat.y - playerDesk.seat.y);
  const byDistance = [...others].sort((a, b) => distance(a) - distance(b));
  for (const desk of byDistance.slice(0, 2)) desk.peer = true;
  const peers = byDistance.filter((desk) => desk.peer);
  // Peers are listed nearest first, so the classmates the game knows sit next to the player.
  const ordered = [playerDesk, ...peers, ...others.filter((desk) => !desk.peer)];
  desks.splice(0, desks.length, ...ordered);
  peers.slice(0, 3).forEach((desk, index) => {
    const back = facingVector(desk.facing);
    poi(`peer${index}`, desk.seat.x - back.x * 1.1, desk.seat.y - back.y * 1.1, 'Study together', { kind: 'peer', desk });
  });

  const camera = plan.camera ?? DEFAULT_CAMERA;
  return {
    theme, genre: 'campus', campus: true, backReach: 15, frontReach: 10, zone, quiet, rooms, walls, items, desks, pois, risers, staff, camera,
    player: { desk: playerDesk, seat: playerDesk.seat }, width: WIDTH, depth: DEPTH,
  };
}
