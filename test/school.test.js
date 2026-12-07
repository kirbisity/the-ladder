import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, chooseEventOption, finishQuarterDays, closeQuarter, setPlan, startRunning, runDay } from '../src/sim/game.js';
import { graduate, departmentContext, termOf } from '../src/sim/school.js';
import { stepDay } from '../src/sim/agent.js';
import { playCareer, playQuarter, POLICIES } from '../src/sim/bots.js';
import { SCHOOL, TIME, MONEY, CHARACTERS } from '../src/config.js';

function clearEvents(game) {
  while (game.currentEvent) chooseEventOption(game, 0);
}

function playTerm(game, plan = null) {
  clearEvents(game);
  if (plan) setPlan(game, plan);
  finishQuarterDays(game);
  return closeQuarter(game);
}

function schoolGame(options = {}) {
  return createGame({ seed: 5, characterId: 'joseph', startStage: 'school', misfortune: false, ...options });
}

test('a direct start is the career as it always was', () => {
  const game = createGame({ seed: 3 });
  assert.equal(game.stage, 'career');
  assert.equal(game.termDays, TIME.daysPerQuarter);
  assert.equal(game.school, null);
  assert.equal(game.player.age, TIME.startAge);
});

test('undergrad is sixteen terms on the academic calendar, then the career at 22', () => {
  const game = schoolGame();
  assert.equal(game.stage, 'school');
  assert.equal(game.player.age, SCHOOL.startAge);
  assert.equal(game.employment.employed, false);
  const names = [];
  let terms = 0;
  while (game.stage === 'school' && terms < 40) {
    names.push(termOf(game).name);
    assert.equal(game.termDays, termOf(game).days);
    playTerm(game);
    terms += 1;
  }
  assert.equal(terms, 16);
  assert.deepEqual(names.slice(0, 4), SCHOOL.terms.map((term) => term.name));
  assert.equal(game.stage, 'career');
  assert.equal(game.player.age, TIME.startAge);
  assert.equal(game.employment.employed, true);
  assert.ok(game.org.agents.includes(game.player));
  assert.equal(game.quarterIndex, 16, 'the calendar runs on through school');
  assert.equal(game.stageQuarter, 0);
  assert.equal(game.termDays, TIME.daysPerQuarter);
});

test('a term runs as many days as its length', () => {
  const game = schoolGame();
  playTerm(game);
  assert.equal(termOf(game).id, 'winter');
  clearEvents(game);
  startRunning(game);
  let days = 0;
  while (game.phase === 'running') {
    if (game.currentEvent) clearEvents(game);
    else {
      runDay(game);
      days += 1;
    }
  }
  assert.equal(days, 20);
});

test('more study gives a higher GPA, over many students', () => {
  const average = (study) => {
    let sum = 0;
    const seeds = 24;
    for (let seed = 1; seed <= seeds; seed += 1) {
      const game = schoolGame({ seed });
      const plan = { hours: 8.5, shares: study ? [0.7, 0, 0.15, 0.15] : [0.25, 0, 0.45, 0.3] };
      playTerm(game, plan);
      playTerm(game, plan);
      playTerm(game, plan);
      sum += game.school.gpa;
    }
    return sum / seeds;
  };
  const studious = average(true);
  const social = average(false);
  assert.ok(studious > social + 0.3, `studious ${studious.toFixed(2)} vs social ${social.toFixed(2)}`);
  assert.ok(studious <= 4 && social >= 0);
});

test('breaks give no grade; semesters do', () => {
  const game = schoolGame();
  const fall = playTerm(game);
  assert.equal(typeof fall.termGpa, 'number');
  const winter = playTerm(game);
  assert.equal(winter.termGpa, null);
  assert.equal(game.school.semesters, 1);
});

test('school debt never makes a student homeless', () => {
  const game = schoolGame();
  game.savings = -MONEY.debtCushion * 3;
  playTerm(game);
  playTerm(game);
  assert.equal(game.outcome, null);
  assert.equal(game.stage, 'school');
});

test('the family pays its share; the rest is student debt carried into the career', () => {
  const finish = (characterId, seed) => {
    const game = schoolGame({ characterId, seed });
    while (game.stage === 'school') playTerm(game, { hours: 8.5, shares: [0.55, 0, 0.25, 0.2] });
    return game;
  };
  const simon = CHARACTERS.find((character) => character.id === 'simon');
  const joseph = CHARACTERS.find((character) => character.id === 'joseph');
  assert.equal(simon.familySupport, 1);
  assert.ok(joseph.familySupport < 0.35);
  for (const character of CHARACTERS) assert.ok(character.familySupport >= 0 && character.familySupport <= 1, character.id);
  // Life cards (an inheritance, a windfall) can move one graduate's savings, so the debt gap must hold across seeds.
  const seeds = Array.from({ length: 30 }, (_, index) => index + 1);
  const misses = seeds.filter((seed) => {
    const paid = finish('simon', seed);
    const loaned = finish('joseph', seed);
    assert.equal(paid.studentLoan, 0, `seed ${seed}: a fully family-paid student never borrows`);
    return !(loaned.studentLoan > 20000 && loaned.savings < -20000 && paid.savings > loaned.savings + 30000);
  });
  // Up to a tenth of seeds may miss: an inheritance or a windfall card can lift one loan graduate's savings past the line.
  assert.ok(misses.length <= 3, `student debt as negative savings, and the gap, missed on seeds ${misses.join(', ')}`);
});

test('the hand-off keeps the person: stats, savings, journal and the calendar', () => {
  const game = schoolGame();
  for (let term = 0; term < 5; term += 1) playTerm(game);
  clearEvents(game);
  const player = game.player;
  player.skill = 33;
  player.health = 81;
  player.motivation = 64;
  game.savings = -15000;
  const journalLength = game.journal.length;
  const quarter = game.quarterIndex;
  graduate(game, 'workforce');
  assert.equal(game.stage, 'career');
  assert.equal(game.player, player, 'the same person walks into the job');
  assert.equal(player.skill, 33);
  assert.equal(player.health, 81);
  assert.equal(player.motivation, 64);
  assert.equal(game.savings, -15000);
  assert.equal(game.quarterIndex, quarter);
  assert.equal(player.readiness, 0, 'no edge from school beyond the stats themselves');
  assert.equal(player.salary, game.org.industry.salaries[0]);
  assert.ok(game.journal.length > journalLength);
  assert.ok(game.journal.some((entry) => entry.kind === 'graduated'));
  assert.equal(game.school, null);
  assert.equal(game.schoolRecord.level, 'undergrad');
});

test('the department is a small cast: an advisor, professors and classmates', () => {
  const game = schoolGame();
  const people = game.school.people;
  assert.equal(people.filter((person) => person.role === 'advisor').length, 1);
  assert.equal(people.filter((person) => person.role === 'professor').length, SCHOOL.department.professors);
  assert.equal(people.filter((person) => person.role === 'classmate').length, SCHOOL.department.classmates);
  const ids = new Set([game.player.id, ...people.map((person) => person.id)]);
  assert.equal(ids.size, people.length + 1);
  for (const person of people) {
    assert.ok(person.relationship >= -100 && person.relationship <= 100);
    if (person.role === 'classmate') assert.ok(Math.abs(person.age - SCHOOL.startAge) <= 2);
  }
});

test('every person in school runs on the same stepDay', () => {
  const game = schoolGame();
  clearEvents(game);
  startRunning(game);
  game.lifeEventDays = [];
  runDay(game);
  for (const person of game.school.people) {
    const twin = structuredClone(person);
    runDayFor(game);
    stepDay(twin, departmentContext(game));
    assert.equal(twin.health, person.health, `${person.role} health`);
    assert.equal(twin.motivation, person.motivation, `${person.role} motivation`);
    assert.equal(twin.quarter.core, person.quarter.core, `${person.role} output`);
  }
  assert.ok(game.school.people.every((person) => person.quarter.days === game.day));
});

function runDayFor(game) {
  while (game.currentEvent) chooseEventOption(game, 0);
  runDay(game);
}

test('bots play the school stage and on through the career', () => {
  // Over ten seeds, not one: every career finishes, and on average runs well past the start of work.
  const seeds = 10;
  let ages = 0;
  for (let seed = 1; seed <= seeds; seed += 1) {
    const summary = playCareer({ seed, characterId: 'eve', industryId: 'tech', policyName: 'adaptive', startStage: 'school' });
    assert.notEqual(summary.outcome, 'unfinished', `seed ${seed}`);
    ages += summary.age / seeds;
  }
  assert.ok(ages > TIME.startAge + 10, `mean age at the end ${ages.toFixed(1)}`);
  const game = schoolGame();
  const report = playQuarter(game, POLICIES.balanced);
  assert.ok(report);
  assert.equal(game.school.semesters, 1);
});
