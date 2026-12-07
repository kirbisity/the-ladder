import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, chooseEventOption, finishQuarterDays, closeQuarter, setPlan, beginQuarter, startRunning, runDay, endGame } from '../src/sim/game.js';
import {
  termOf, offeredTiers, recordOf, graduate, enterGradSchool, degreeComplete, admissionChance, chooseNextStep, studentTitle, lowestTier,
} from '../src/sim/school.js';
import { calendarYear } from '../src/sim/era.js';
import { careerSummary } from '../src/sim/story.js';
import { playQuarter, POLICIES } from '../src/sim/bots.js';
import { eventById } from '../src/sim/events.js';
import { SCHOOL, MONEY, SKILL, TIER_MIX } from '../src/config.js';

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

function openTerm(game, termsDone) {
  clearEvents(game);
  game.eventQueue = [];
  game.school.termsDone = termsDone;
  beginQuarter(game);
}

function untilCard(game, id) {
  while (game.currentEvent && game.currentEvent.event.id !== id) chooseEventOption(game, 0);
  assert.equal(game.currentEvent?.event.id, id);
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

test('a death at university ends a student, not a career', () => {
  const game = schoolGame({ majorId: 'economics' });
  playTerm(game);
  playTerm(game);
  clearEvents(game);
  startRunning(game);
  game.player.health = -5;
  runDay(game);
  assert.equal(game.outcome.kind, 'death');
  assert.equal(game.outcome.stage, 'school');
  assert.equal(game.outcome.title, 'Economics student');
  assert.equal(game.outcome.title, studentTitle(game));
  assert.match(game.outcome.term, /Spring Semester, Year 1/);
  const story = careerSummary(game).paragraphs.join(' ');
  assert.ok(!/Junior|graduation stage|starting as|the badge/.test(story), story);
  assert.match(story, /Economics/);
  assert.match(story, /Spring Semester of the first year/);
});

test('a breakdown at university tells a student\'s ending', () => {
  const game = schoolGame();
  clearEvents(game);
  endGame(game, 'breakdown');
  assert.equal(game.outcome?.kind, 'breakdown');
  assert.equal(game.outcome.stage, 'school');
  const story = careerSummary(game).paragraphs.join(' ');
  assert.ok(!/graduation stage|starting as|Junior/.test(story), story);
});

test('a student household pays its own way: family costs and payment plans count down at university', () => {
  const plain = schoolGame({ characterId: 'simon' });
  const planned = schoolGame({ characterId: 'simon' });
  planned.paymentPlans = [{ perQuarter: 1000, quartersLeft: 2 }];
  planned.dependents = 1;
  playTerm(plain);
  playTerm(planned);
  assert.deepEqual(planned.paymentPlans.map((plan) => plan.quartersLeft), [1], 'the plan counts down a term');
  const cost = 1000 + 14000 / SCHOOL.terms.length;
  assert.ok(Math.abs((plain.savings - planned.savings) - cost) < 300, `a term of family costs: ${Math.round(plain.savings - planned.savings)} vs ${cost}`);
  playTerm(planned);
  assert.equal(planned.paymentPlans.length, 0);
});

test('the offers on the graduation card are the offers at the hand-off', () => {
  const game = schoolGame();
  openTerm(game, 15);
  untilCard(game, 'graduation');
  const index = game.currentEvent.choices.findIndex((choice) => choice.field === 'tech');
  chooseEventOption(game, index);
  const frozen = game.school.next.offers;
  assert.deepEqual(frozen, offeredTiers('tech', recordOf(game.school)));
  const picked = frozen[0];
  game.school.next.startTier = picked;
  // The record moves during the last summer (a paper, a sour advisor); the offers do not.
  game.school.gpa = 1.9;
  for (const person of game.school.people) person.relationship = -80;
  assert.notDeepEqual(offeredTiers('tech', recordOf(game.school)), frozen);
  playTerm(game);
  assert.equal(game.stage, 'career');
  assert.deepEqual(game.schoolRecord.offers, frozen);
  assert.equal(game.org.tier, picked);
});

test('a grad student dismissed keeps the degree they hold, with a weak record', () => {
  const game = schoolGame();
  game.school.gpa = 3.5;
  enterGradSchool(game, 'master');
  playTerm(game);
  Object.assign(game.school, { semesters: 2, gradePoints: 3, gpa: 1.5, probation: 1, termsDone: 2 });
  game.eventQueue = [];
  playTerm(game, { hours: 6, shares: [0.05, 0, 0.6, 0.35] });
  assert.equal(game.stage, 'career');
  assert.equal(game.schoolRecord.expelled, false);
  assert.equal(game.schoolRecord.dismissed, true);
  assert.equal(game.schoolRecord.level, 'undergrad', 'they leave as a bachelor\'s graduate');
  assert.equal(game.schoolRecord.gpa, 3.5);
  const tiers = Object.keys(TIER_MIX[game.industry.id]).length;
  assert.equal(game.schoolRecord.offers.length, tiers - 2, 'the weak record\'s offers');
  assert.ok(!game.eventQueue.some((entry) => entry.event.id === 'expelled'));
  assert.ok(!game.flags.scheduled.some((entry) => entry.id === 'expelled'));
  const story = careerSummary(game).paragraphs.join(' ');
  assert.ok(!/without a degree/.test(story), story);
  assert.match(story, /master's/);
});

test('a PhD needs its qualifying exam: it is sat in year two, and failing twice masters out', () => {
  const game = schoolGame();
  game.school.gpa = 3.6;
  enterGradSchool(game, 'phd');
  game.school.termsDone = SCHOOL.degreeYears.phd * SCHOOL.terms.length;
  assert.equal(degreeComplete(game), false, 'no PhD without quals');
  game.school.qualsPassed = true;
  assert.equal(degreeComplete(game), true);
  game.school.qualsPassed = false;
  openTerm(game, SCHOOL.terms.length * (SCHOOL.grad.quals.year - 1));
  untilCard(game, 'qualifyingExam');
  const chance = game.random.chance;
  game.random.chance = () => false;
  chooseEventOption(game, 0);
  game.random.chance = chance;
  playTerm(game);
  playTerm(game);
  untilCard(game, 'qualifyingExam');
  game.random.chance = () => false;
  chooseEventOption(game, 0);
  game.random.chance = chance;
  assert.ok(game.journal.some((entry) => entry.kind === 'masteredOut'));
  let guard = 0;
  while (game.stage === 'school' && guard < 4) {
    playTerm(game);
    guard += 1;
  }
  assert.equal(game.stage, 'career');
  assert.equal(game.schoolRecord.level, 'master');
  assert.ok(game.schoolRecord.degrees.some((degree) => degree.level === 'master'));
  assert.notEqual(game.industry.id, 'academia');
});

test('a senior thesis counts for grad admission', () => {
  const game = schoolGame();
  game.school.gpa = 3.5;
  const without = admissionChance(game, 'phd');
  game.school.thesis = true;
  assert.ok(admissionChance(game, 'phd') > without);
});

test('majors move only stats that school can change, never IQ or politics', () => {
  for (const major of Object.values(SCHOOL.majors)) {
    for (const stat of Object.keys(major.modifiers)) assert.ok(['skill', 'social'].includes(stat), `${major.id}: ${stat}`);
  }
  const plain = createGame({ seed: 1, characterId: 'simon' });
  for (const majorId of Object.keys(SCHOOL.majors)) {
    const game = createGame({ seed: 1, characterId: 'simon', startStage: 'school', majorId });
    assert.equal(game.player.iq, plain.player.iq, majorId);
    assert.equal(game.player.pol, plain.player.pol, majorId);
  }
});

test('a steady, family-paid graduate arrives as a direct starter does', () => {
  // Medians over 40 balanced runs for each fully family-paid character, at the hand-off.
  // Tolerances: skill within 2 points, savings within $3,000, motivation within 5 points.
  const direct = createGame({ seed: 1, characterId: 'simon' });
  for (const characterId of ['simon', 'chloe', 'richard']) {
    const rows = [];
    for (let seed = 1; seed <= 40; seed += 1) {
      const game = createGame({ seed, characterId, startStage: 'school', misfortune: false });
      let guard = 0;
      while (game.stage === 'school' && !game.outcome && guard < 40) {
        playQuarter(game, POLICIES.balanced);
        guard += 1;
      }
      if (!game.outcome) rows.push(game);
    }
    const skill = median(rows.map((game) => game.player.skill));
    const savings = median(rows.map((game) => game.savings));
    const motivation = median(rows.map((game) => game.player.motivation));
    assert.ok(Math.abs(skill - SKILL.startMean) <= 2, `${characterId} skill ${skill.toFixed(1)}`);
    assert.ok(Math.abs(savings - MONEY.startSavings) <= 3000, `${characterId} savings ${Math.round(savings)}`);
    assert.ok(Math.abs(motivation - direct.player.motivation) <= 5, `${characterId} motivation ${motivation.toFixed(0)}`);
  }
});

test('an academia-minded steady student usually reaches a postdoc', () => {
  const seeds = 20;
  let postdocs = 0;
  for (let seed = 1; seed <= seeds; seed += 1) {
    const game = createGame({ seed, characterId: 'simon', industryId: 'academia', majorId: 'physics', startStage: 'school', misfortune: false });
    let guard = 0;
    while (game.stage === 'school' && !game.outcome && guard < 60) {
      playQuarter(game, POLICIES.balanced);
      guard += 1;
    }
    if (game.stage === 'career' && game.industry.id === 'academia') postdocs += 1;
  }
  assert.ok(postdocs >= seeds / 2, `${postdocs} of ${seeds} reached a postdoc`);
});

test('professors work in the major\'s own fields', () => {
  for (const majorId of Object.keys(SCHOOL.majors)) {
    for (let seed = 1; seed <= 5; seed += 1) {
      const game = schoolGame({ seed, majorId });
      for (const person of game.school.people.filter((entry) => entry.role !== 'classmate')) {
        assert.ok(SCHOOL.majors[majorId].labs.includes(person.area), `${majorId}: ${person.area}`);
      }
    }
  }
});

test('graduation reads "An Economics degree", with the right article', () => {
  const economics = schoolGame({ majorId: 'economics' });
  openTerm(economics, 15);
  untilCard(economics, 'graduation');
  assert.match(economics.currentEvent.text, /An Economics degree/);
  const physics = schoolGame({ majorId: 'physics' });
  openTerm(physics, 15);
  untilCard(physics, 'graduation');
  assert.match(physics.currentEvent.text, /A Physics degree/);
});

test('the calendar follows the academic year at university and the quarters after', () => {
  const game = schoolGame();
  const start = game.startYear;
  const years = [0, 1, 2, 3, 4, 7, 8].map((quarter) => calendarYear(game, quarter));
  assert.deepEqual(years, [start, start + 1, start + 1, start + 1, start + 1, start + 2, start + 2], 'Fall is the enrolment year; Spring and Summer the next');
  const career = createGame({ seed: 5 });
  assert.deepEqual([0, 3, 4, 7, 8].map((quarter) => calendarYear(career, quarter)), [0, 0, 1, 1, 2].map((offset) => career.startYear + offset), 'career calendars are unchanged');
  let terms = 0;
  let last = calendarYear(game);
  while (game.stage === 'school' && terms < 20) {
    playTerm(game);
    const year = calendarYear(game);
    assert.ok(year >= last, 'the year never runs backwards');
    last = year;
    terms += 1;
  }
  assert.equal(calendarYear(game), start + SCHOOL.degreeYears.undergrad);
});

test('the family pays its share of summer courses too', () => {
  const simon = schoolGame({ characterId: 'simon' });
  openTerm(simon, 3);
  untilCard(simon, 'summerChoice');
  const before = simon.savings;
  chooseEventOption(simon, 0);
  assert.equal(simon.savings, before, 'a fully family-paid student\'s courses are paid for');
  const joseph = schoolGame();
  openTerm(joseph, 3);
  untilCard(joseph, 'summerChoice');
  const start = joseph.savings;
  chooseEventOption(joseph, 0);
  assert.ok(joseph.savings < start);
});
