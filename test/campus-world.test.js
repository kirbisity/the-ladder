// The campus: a lecture hall, a library, a lab, a club room and offices, walkable like any office floor.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLayout, buildWalkGrid, findPath, reachableNear, FOOTPRINT } from '../src/ui/office-world.js';
import { campusZone, floorHeight, CAMPUS_ZONES } from '../src/ui/campus-world.js';

const variants = () => CAMPUS_ZONES.flatMap((zone) => [false, true].map((quiet) => ({ zone, quiet, layout: buildLayout('campus', 'open', { zone, quiet }) })));

test('the player has a seat in every zone of campus, and from it every seat and every place to visit can be reached on foot', () => {
  for (const { zone, quiet, layout } of variants()) {
    const label = `${zone}${quiet ? ' (break)' : ''}`;
    assert.equal(layout.player.desk.zone, zone, `${label}: the player sits in the ${zone}`);
    assert.equal(layout.desks.filter((desk) => desk.player).length, 1, `${label}: one seat is the player's`);
    const grid = buildWalkGrid(layout);
    const start = { x: layout.player.seat.x + 0.1, y: layout.player.seat.y + 0.4 };
    assert.ok(grid[Math.floor(start.y)][Math.floor(start.x)], `${label}: the player's seat is clear`);
    for (const desk of layout.desks) {
      const goal = reachableNear(grid, start, desk.seat);
      assert.ok(goal && Math.hypot(goal.x - desk.seat.x, goal.y - desk.seat.y) < 1.6, `${label}: the ${desk.style} seat at ${desk.seat.x},${desk.seat.y} can be walked to`);
      assert.ok(findPath(grid, start, goal), `${label}: a way to the seat at ${desk.seat.x},${desk.seat.y}`);
    }
    for (const kind of ['pantry', 'meeting', 'lounge', 'peer']) assert.ok(layout.pois.some((entry) => entry.kind === kind), `${label}: a ${kind} to visit`);
    for (const entry of layout.pois) {
      const goal = reachableNear(grid, start, entry);
      assert.ok(goal && findPath(grid, start, goal), `${label}: ${entry.id} can be reached`);
    }
  }
});

test('campus is a university, not an office: a lecture hall with a blackboard and tiered seats, a library of stacks and carrels, professors in offices', () => {
  const layout = buildLayout('campus', 'open', { zone: 'lecture' });
  const kinds = new Set(layout.items.map((entry) => entry.kind));
  for (const kind of ['blackboard', 'projscreen', 'lectern', 'stack', 'readingtable', 'noticeboard', 'profdesk', 'roundtable', 'labrow']) assert.ok(kinds.has(kind), `a ${kind}`);
  const styles = new Set(layout.desks.map((desk) => desk.style));
  for (const style of ['tablet', 'carrel', 'reading', 'stool', 'club', 'bench']) assert.ok(styles.has(style), `${style} seats`);
  assert.ok(layout.desks.every((desk) => desk.style), 'no office desks with monitors');
  assert.ok(layout.desks.filter((desk) => desk.style === 'tablet').length >= 40, 'a lecture hall of rows');
  for (const kind of ['hall', 'library', 'corridor', 'club', 'lab', 'office', 'cafe']) assert.ok(layout.rooms.some((entry) => entry.kind === kind), `a ${kind}`);
  assert.deepEqual(layout.staff.map((person) => person.role).sort(), ['advisor', 'lecturer', 'professor']);
});

test('the lecture rows step up toward the back, and every seat sits on its row', () => {
  const layout = buildLayout('campus', 'open', { zone: 'lecture' });
  const rows = layout.desks.filter((desk) => desk.style === 'tablet');
  for (const desk of rows) assert.equal(desk.seat.z, floorHeight(layout, desk.seat.x, desk.seat.y), `seat ${desk.row}/${desk.column}`);
  const heights = [0, 1, 2, 3, 4].map((row) => rows.find((desk) => desk.row === row).seat.z);
  for (let row = 1; row < heights.length; row += 1) assert.ok(heights[row] > heights[row - 1], 'each row higher than the one in front');
  assert.equal(floorHeight(layout, 18, 3), 0, 'the lectern stands on the floor');
});

test('no two pieces of furniture stand in each other, and no seat is inside a wall', () => {
  for (const { zone, quiet, layout } of variants()) {
    const solid = layout.items.filter((entry) => entry.kind !== 'coffee' && FOOTPRINT[entry.kind]).map((entry) => ({ entry, rect: FOOTPRINT[entry.kind](entry) })).filter(({ rect }) => rect[2] > 0 && rect[3] > 0);
    for (let a = 0; a < solid.length; a += 1) {
      for (let b = a + 1; b < solid.length; b += 1) {
        const [ax, ay, aw, ad] = solid[a].rect;
        const [bx, by, bw, bd] = solid[b].rect;
        const overlap = Math.min(ax + aw, bx + bw) - Math.max(ax, bx) > 0.01 && Math.min(ay + ad, by + bd) - Math.max(ay, by) > 0.01;
        assert.ok(!overlap, `${zone}${quiet ? '/break' : ''}: ${solid[a].entry.kind} at ${ax},${ay} overlaps ${solid[b].entry.kind} at ${bx},${by}`);
      }
    }
    for (const desk of layout.desks) {
      for (const wall of layout.walls) {
        const across = wall.axis === 'x' ? desk.seat.x : desk.seat.y;
        const along = wall.axis === 'x' ? desk.seat.y : desk.seat.x;
        const inGap = wall.gaps.some(([g0, g1]) => along >= g0 && along <= g1);
        assert.ok(Math.abs(across - wall.at) > 0.3 || along < wall.from || along > wall.to || inGap, `${zone}: seat at ${desk.seat.x},${desk.seat.y} is in a wall`);
      }
    }
  }
});

test('a term fills the seats and a break empties them; the lecture is only given in term', () => {
  const term = buildLayout('campus', 'open', { zone: 'lecture', quiet: false });
  const quiet = buildLayout('campus', 'open', { zone: 'lecture', quiet: true });
  const present = (layout) => layout.desks.filter((desk) => desk.peer).length;
  assert.ok(present(term) > present(quiet) * 2, `term ${present(term)} against break ${present(quiet)}`);
  assert.ok(present(quiet) >= 2, 'someone is still about');
  assert.ok(term.staff.some((person) => person.role === 'lecturer'));
  assert.ok(!quiet.staff.some((person) => person.role === 'lecturer'));
  const nearest = term.desks.filter((desk) => desk.peer).slice(0, 3);
  const distance = (desk) => Math.hypot(desk.seat.x - term.player.seat.x, desk.seat.y - term.player.seat.y);
  assert.ok(nearest.every((desk) => distance(desk) < 4), 'the classmates the game knows sit beside the player');
});

test('the largest share of the day picks where the student is', () => {
  assert.equal(campusZone({ shares: [0.5, 0.1, 0.2, 0.2] }), 'lecture');
  assert.equal(campusZone({ shares: [0.5, 0.1, 0.2, 0.2], quiet: true }), 'library', 'no lectures in a break');
  assert.equal(campusZone({ shares: [0.1, 0.6, 0.15, 0.15] }), 'library');
  assert.equal(campusZone({ shares: [0.1, 0.6, 0.15, 0.15], inLab: true }), 'lab');
  assert.equal(campusZone({ shares: [0.1, 0.2, 0.5, 0.2] }), 'club');
  assert.equal(campusZone({ shares: [0.1, 0.2, 0.2, 0.5] }), 'bench');
  assert.equal(campusZone({ shares: [0.5, 0.2, 0.2, 0.1], level: 'phd', inLab: true }), 'lab', 'a PhD student studies in the lab');
  assert.equal(campusZone({ shares: [0.5, 0.2, 0.2, 0.1], level: 'master' }), 'library', 'a master\'s student without a lab, in a carrel');
});
