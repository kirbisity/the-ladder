import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, chooseEventOption, finishQuarterDays, closeQuarter } from '../src/sim/game.js';
import { serializeGame, deserializeGame, SAVE_VERSION } from '../src/sim/save.js';
import { createAgent, resetAgentIdsForTest } from '../src/sim/agent.js';
import { TIME } from '../src/config.js';

function playQuarters(game, count) {
  for (let index = 0; index < count && !game.outcome; index += 1) {
    while (game.currentEvent) chooseEventOption(game, 0);
    finishQuarterDays(game);
    closeQuarter(game);
  }
}

test('a saved career resumes exactly where it was, luck included', () => {
  const original = createGame({ seed: 32, characterId: 'chloe', industryId: 'consulting', tierLock: 'stable' });
  playQuarters(original, 6);
  const restored = deserializeGame(serializeGame(original));
  assert.ok(restored);
  assert.equal(restored.player, restored.org.agents.find((agent) => agent.isPlayer), 'the player is the seated agent');
  playQuarters(original, 8);
  playQuarters(restored, 8);
  assert.equal(restored.player.level, original.player.level);
  assert.equal(Math.round(restored.savings), Math.round(original.savings));
  assert.equal(restored.player.health.toFixed(6), original.player.health.toFixed(6));
});

test('a damaged or foreign save is refused, not half-loaded', () => {
  assert.equal(deserializeGame('{not json'), null);
  assert.equal(deserializeGame(JSON.stringify({ version: 999 })), null);
});

test('a save made at university resumes the same student, department included', () => {
  const original = createGame({ seed: 41, characterId: 'eve', startStage: 'school' });
  playQuarters(original, 3);
  const restored = deserializeGame(serializeGame(original));
  assert.ok(restored);
  assert.equal(restored.stage, 'school');
  assert.equal(restored.school.people.length, original.school.people.length);
  playQuarters(original, 15);
  playQuarters(restored, 15);
  assert.equal(restored.stage, original.stage);
  assert.equal(restored.school?.gpa, original.school?.gpa);
  assert.equal(Math.round(restored.savings), Math.round(original.savings));
  assert.equal(restored.player.health.toFixed(6), original.player.health.toFixed(6));
});

test('loading a school save keeps new ids clear of the department', () => {
  const original = createGame({ seed: 42, startStage: 'school' });
  const saved = serializeGame(original);
  // A fresh page load: the id counter starts again before the save is read.
  resetAgentIdsForTest(1);
  const restored = deserializeGame(saved);
  const highest = Math.max(...restored.school.people.map((person) => person.id));
  const fresh = createAgent({});
  assert.ok(fresh.id > highest, `new id ${fresh.id} vs the department's highest ${highest}`);
});

/** A version 5 save, as main wrote it: a career with none of the university stage's fields. */
function versionFiveSave(game) {
  const plain = JSON.parse(serializeGame(game));
  for (const field of ['stage', 'startStage', 'stageQuarter', 'termDays', 'school', 'schoolRecord', 'worldSir', 'studentLoan', 'schoolEndQuarter']) delete plain[field];
  plain.version = 5;
  return JSON.stringify(plain);
}

test('a version 5 career save loads as a career and plays on the same', () => {
  const original = createGame({ seed: 33, characterId: 'richard', industryId: 'tech' });
  playQuarters(original, 5);
  const restored = deserializeGame(versionFiveSave(original));
  assert.ok(restored, 'a live career save survives the version bump');
  assert.equal(restored.stage, 'career');
  assert.equal(restored.termDays, TIME.daysPerQuarter);
  assert.equal(restored.school, null);
  assert.equal(restored.worldSir, null);
  assert.equal(restored.studentLoan, 0);
  assert.equal(restored.player, restored.org.agents.find((agent) => agent.isPlayer));
  const again = deserializeGame(serializeGame(restored));
  assert.equal(JSON.parse(serializeGame(again)).version, SAVE_VERSION, 'saved again at the current version');
  playQuarters(original, 6);
  playQuarters(again, 6);
  assert.equal(again.player.level, original.player.level);
  assert.equal(Math.round(again.savings), Math.round(original.savings));
  assert.equal(again.player.health.toFixed(6), original.player.health.toFixed(6));
});
