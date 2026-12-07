import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createGame, chooseEventOption, finishQuarterDays, closeQuarter, setPlan, beginQuarter, titleOf, prepareCurrentEvent } from '../src/sim/game.js';
import { serializeGame, deserializeGame } from '../src/sim/save.js';
import { eventById } from '../src/sim/events.js';
import {
  termOf, yearWeight, offeredTiers, lowestTier, graduate, chooseNextStep, enterGradSchool, workforceFields,
  admissionChance, yearlyCost, recordOf,
} from '../src/sim/school.js';
import { playQuarter, POLICIES } from '../src/sim/bots.js';
import { rememberAnswer, pickRemembered } from '../src/sim/autopilot.js';
import { SCHOOL, TIME, TIER_MIX, COMPANY_TIERS, ERA, INDUSTRIES } from '../src/config.js';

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

/** Skip to the start of a term, as if it had just opened. */
function openTerm(game, termsDone) {
  clearEvents(game);
  game.eventQueue = [];
  game.school.termsDone = termsDone;
  beginQuarter(game);
}

/** Answer events until the graduation card is up; it opens the degree's last term. */
function toGraduationCard(game) {
  while (game.currentEvent && game.currentEvent.event.id !== 'graduation') chooseEventOption(game, 0);
  assert.equal(game.currentEvent?.event.id, 'graduation');
  return game.currentEvent;
}

function chooseWhere(game, predicate) {
  const index = game.currentEvent.choices.findIndex(predicate);
  assert.ok(index >= 0, `no such choice in ${game.currentEvent.choices.map((choice) => choice.label).join(' | ')}`);
  return chooseEventOption(game, index);
}

/**
 * Play the degree to its graduation card, make the student a strong
 * applicant (admission near-certain), and apply until admitted.
 */
function admit(game, level) {
  finishDegree(game);
  toGraduationCard(game);
  game.school.papers = 6;
  game.school.gpa = 4;
  game.school.gradApplied = true;
  for (let attempt = 0; attempt < 10 && game.school.next?.path !== 'grad'; attempt += 1) {
    game.currentEvent = { event: eventById('graduation'), data: {} };
    prepareCurrentEvent(game);
    chooseWhere(game, (choice) => choice.level === level);
  }
  assert.equal(game.school.next.path, 'grad');
}

function finishDegree(game) {
  while (game.school && !game.outcome && game.currentEvent?.event.id !== 'graduation') {
    clearEventsExceptGraduation(game);
    if (game.currentEvent?.event.id === 'graduation') break;
    finishQuarterDays(game);
    closeQuarter(game);
  }
}

function clearEventsExceptGraduation(game) {
  while (game.currentEvent && game.currentEvent.event.id !== 'graduation') chooseEventOption(game, 0);
}

test('graduation is a card in the last term: congratulations, then work in a field or grad school', () => {
  const game = schoolGame();
  openTerm(game, 15);
  const card = toGraduationCard(game);
  assert.match(card.text, /Caps in the air/);
  assert.ok(!/undefined|NaN/.test(card.text), card.text);
  const fields = card.choices.filter((choice) => choice.field).map((choice) => choice.field);
  assert.deepEqual(fields.slice().sort(), workforceFields().slice().sort());
  assert.equal(fields[0], game.industry.id, 'the field picked at the start comes first');
  assert.ok(!fields.includes('academia'), 'academia needs a PhD');
  assert.ok(card.choices.some((choice) => choice.level === 'master'));
  assert.ok(card.choices.some((choice) => choice.level === 'phd'));
  assert.ok(!card.choices.some((choice) => choice.path === 'academia'));
  for (const choice of card.choices) assert.ok(choice.tag && !/undefined|NaN/.test(choice.label), choice.label);
  assert.equal(termOf(game).id, 'summer');
  assert.ok(!game.eventQueue.some((entry) => entry.event.id === 'summerChoice'), 'the last summer has no summer choice');
});

test('the workforce choice picks the field: the career starts there, at 22', () => {
  const game = schoolGame();
  openTerm(game, 15);
  toGraduationCard(game);
  chooseWhere(game, (choice) => choice.field === 'consulting');
  const report = playTerm(game);
  assert.ok(report.graduated);
  assert.equal(game.stage, 'career');
  assert.equal(game.industry.id, 'consulting');
  assert.equal(game.org.industry.id, 'consulting');
  assert.equal(game.schoolRecord.industryId, 'consulting');
  assert.ok(game.schoolRecord.offers.includes(game.org.tier), 'the employer is one of the tiers on offer');
});

test('admission is gated by GPA and papers, and papers count heavily for a PhD', () => {
  const game = schoolGame();
  openTerm(game, 15);
  game.school.gpa = 3.3;
  game.school.papers = 0;
  game.school.gradApplied = true;
  const plain = admissionChance(game, 'phd');
  game.school.papers = 2;
  const published = admissionChance(game, 'phd');
  game.school.papers = 0;
  game.school.gpa = 3.8;
  const straightAs = admissionChance(game, 'phd');
  assert.ok(published > straightAs && straightAs > plain, `${plain} ${straightAs} ${published}`);
  assert.ok(admissionChance(game, 'master') > admissionChance(game, 'phd'), 'a master\'s is easier to get into');
  game.school.gradApplied = false;
  assert.ok(admissionChance(game, 'phd') < straightAs, 'a late application fares worse');
});

test('grad years shift: coursework, then quals, then research and the thesis; undergraduate cards stop', () => {
  const game = schoolGame();
  admit(game, 'phd');
  playTerm(game);
  assert.equal(game.school.level, 'phd');
  const weightIn = (id, year, term = 0) => {
    clearEvents(game);
    game.school.termsDone = (year - 1) * 4 + term;
    return eventById(id).weight(game);
  };
  assert.ok(weightIn('gradCoursework', 1) > 0 && weightIn('gradCoursework', 3) === 0);
  assert.ok(weightIn('qualifyingExam', 2) > weightIn('qualifyingExam', 1));
  assert.equal(weightIn('qualifyingExam', 4), 0);
  assert.ok(weightIn('thesisChapter', 5) > weightIn('thesisChapter', 3));
  assert.equal(weightIn('thesisChapter', 1), 0);
  assert.ok(weightIn('conference', 4) > 0);
  for (const id of ['orientation', 'jobHunt', 'gradApplications', 'clubFair', 'careerFair', 'senioritis']) assert.equal(weightIn(id, 1), 0, id);
  assert.equal(weightIn('finalsWeek', 4), 0, 'no finals once coursework is over');
  for (const [level, tables] of Object.entries(SCHOOL.gradYearWeights)) {
    for (const [name, table] of Object.entries(tables)) assert.equal(table.length, SCHOOL.degreeYears[level], `${level} ${name}`);
  }
  for (let termsDone = 0; termsDone < 20; termsDone += 1) {
    clearEvents(game);
    game.school.termsDone = termsDone;
    game.school.gpa = 3.4;
    for (const id of ['gradCoursework', 'qualifyingExam', 'advisorTrouble', 'thesisChapter', 'conference', 'labMeeting', 'teachingAssistant']) {
      const event = eventById(id);
      if (event.weight(game) <= 0) continue;
      const data = event.onDraw ? event.onDraw(game, game.random) ?? {} : {};
      const text = typeof event.text === 'function' ? event.text(game, data) : event.text;
      const choices = typeof event.choices === 'function' ? event.choices(game, data) : event.choices;
      assert.ok(text && !/undefined|NaN/.test(text), `${id}: ${text}`);
      for (const choice of choices) assert.ok(choice.tag && !/undefined|NaN/.test(choice.label), `${id}: ${choice.label}`);
    }
  }
});

test('a PhD has no tuition and a stipend for living; a master\'s charges tuition split with the family', () => {
  const phd = schoolGame();
  admit(phd, 'phd');
  playTerm(phd);
  const loanBefore = phd.studentLoan;
  const report = playTerm(phd, { hours: 9, shares: [0.5, 0.3, 0.1, 0.1] });
  assert.equal(report.borrowed, 0, 'Joseph borrows nothing for a PhD');
  assert.equal(report.familyPaid, 0);
  assert.ok(report.income >= SCHOOL.phdStipendPerYear / 4);
  assert.ok(report.income >= report.expenses, 'the stipend covers living');
  assert.ok(phd.studentLoan <= loanBefore * (1 + SCHOOL.loanInterestPerQuarter) + 1);
  assert.equal(yearlyCost('phd'), SCHOOL.grad.phdLivingPerYear);

  const master = schoolGame();
  admit(master, 'master');
  playTerm(master);
  const term = playTerm(master, { hours: 9, shares: [0.6, 0.1, 0.15, 0.15] });
  assert.equal(term.expenses, yearlyCost('master') / 4);
  assert.ok(yearlyCost('master') > yearlyCost('undergrad'));
  assert.ok(term.borrowed > 0, 'a mostly-loan student borrows for a master\'s');
});

test('a PhD reaches academia as a postdoc at 27', () => {
  const game = schoolGame({ industryId: 'academia', majorId: 'physics' });
  admit(game, 'phd');
  playTerm(game);
  assert.equal(game.school.level, 'phd');
  assert.ok(game.school.lab, 'a PhD student works in a lab');
  finishDegree(game);
  const card = toGraduationCard(game);
  assert.match(card.text, /^Dr\. /);
  chooseWhere(game, (choice) => choice.path === 'academia');
  playTerm(game);
  assert.equal(game.stage, 'career');
  assert.equal(game.industry.id, 'academia');
  assert.equal(titleOf(game, game.player.level), 'Postdoc');
  assert.equal(game.player.age, SCHOOL.startAge + SCHOOL.degreeYears.undergrad + SCHOOL.degreeYears.phd);
  assert.equal(game.player.age, 27);
  assert.deepEqual(game.schoolRecord.degrees.map((degree) => degree.level), ['undergrad', 'phd']);
  const peers = game.org.agents.filter((agent) => !agent.isPlayer && agent.level === 0);
  const meanAge = peers.reduce((sum, agent) => sum + agent.age, 0) / peers.length;
  assert.ok(meanAge >= 26, `postdoc colleagues average ${meanAge.toFixed(1)}`);
});

test('a master\'s cannot reach academia, and cannot roll into a PhD', () => {
  const game = schoolGame({ industryId: 'academia' });
  admit(game, 'master');
  playTerm(game);
  assert.equal(game.school.level, 'master');
  finishDegree(game);
  const card = toGraduationCard(game);
  assert.ok(card.choices.every((choice) => choice.field && choice.field !== 'academia'), card.choices.map((choice) => choice.label).join(' | '));
  assert.throws(() => chooseNextStep(game, { path: 'academia' }));
  assert.throws(() => graduate(game, 'academia'));
  chooseEventOption(game, 0);
  playTerm(game);
  assert.equal(game.stage, 'career');
  assert.notEqual(game.industry.id, 'academia');
  assert.equal(game.player.age, 24);
});

test('the offer set: a strong record beats a direct start, which beats a weak one', () => {
  const median = SCHOOL.offers.medianRecord;
  const strong = { ...median, gpa: 3.9, internships: 2, papers: 1 };
  const weak = { ...median, gpa: 2.4, internships: 0 };
  for (const industryId of Object.keys(TIER_MIX)) {
    const direct = offeredTiers(industryId);
    assert.deepEqual(offeredTiers(industryId, median), direct, 'a direct start is the median graduate');
    const best = offeredTiers(industryId, strong);
    const worst = offeredTiers(industryId, weak);
    for (const tier of direct) assert.ok(best.includes(tier), `${industryId}: strong keeps ${tier}`);
    for (const tier of worst) assert.ok(direct.includes(tier), `${industryId}: direct keeps ${tier}`);
    assert.ok(best.length > direct.length && direct.length > worst.length, `${industryId}: ${best} / ${direct} / ${worst}`);
    const topPay = (tiers) => Math.max(...tiers.map((tier) => COMPANY_TIERS[tier].pay));
    assert.ok(topPay(best) > topPay(direct) && topPay(direct) > topPay(worst), industryId);
    assert.deepEqual(offeredTiers(industryId, { ...weak, expelled: true }), [lowestTier(industryId)]);
  }
});

test('the effect is modest: one step either way at most', () => {
  const median = SCHOOL.offers.medianRecord;
  const perfect = { ...median, gpa: 4, internships: 3, papers: 6, network: 60, jobHunt: 'prepared' };
  const dismal = { ...median, gpa: 1.8, internships: 0, papers: 0, network: -40 };
  const tiers = Object.keys(TIER_MIX.tech).length;
  assert.equal(offeredTiers('tech', perfect).length, tiers);
  assert.equal(offeredTiers('tech', dismal).length, tiers - 2, 'a weak record still has a choice of employer');
});

test('after the first offer, nothing in the career reads GPA', () => {
  const base = schoolGame({ characterId: 'simon' });
  for (let term = 0; term < 6; term += 1) playTerm(base);
  clearEvents(base);
  const careers = [2.4, 3.9].map((gpa) => {
    const game = deserializeGame(serializeGame(base));
    game.school.gpa = gpa;
    game.school.gradePoints = gpa * game.school.semesters;
    // The lowest tier is on offer to any graduate, so both take the same first job.
    graduate(game, 'workforce', { industryId: 'tech', startTier: lowestTier('tech') });
    return game;
  });
  assert.notEqual(careers[0].schoolRecord.gpa, careers[1].schoolRecord.gpa);
  assert.equal(careers[0].org.tier, careers[1].org.tier, 'the same first employer');
  // The records keep their different GPAs: a career that read either would part here.
  for (const game of careers) {
    for (let quarter = 0; quarter < 16 && !game.outcome; quarter += 1) playQuarter(game, POLICIES.balanced);
  }
  assert.notEqual(careers[0].schoolRecord.gpa, careers[1].schoolRecord.gpa);
  const [low, high] = careers;
  assert.equal(low.player.level, high.player.level);
  assert.equal(low.player.salary, high.player.salary);
  assert.equal(low.player.health, high.player.health);
  assert.equal(low.savings, high.savings);
  assert.equal(low.journal.length, high.journal.length);
  const career = ['src/sim', 'src/sim/events'].flatMap((dir) => readdirSync(dir).filter((file) => file.endsWith('.js')).map((file) => `${dir}/${file}`))
    .filter((path) => !['src/sim/school.js', 'src/sim/events/school.js'].includes(path));
  for (const path of career) assert.ok(!/gpa/i.test(readFileSync(path, 'utf8')), `${path} reads GPA`);
});

test('expulsion hands off through its own card: the lowest tier only, in any field', () => {
  const game = schoolGame();
  playTerm(game);
  game.school.gradePoints = 1.5 * game.school.semesters;
  game.school.gpa = 1.5;
  const neglect = { hours: 6, shares: [0.05, 0, 0.6, 0.35] };
  for (let term = 0; term < 4 && game.stage === 'school'; term += 1) playTerm(game, neglect);
  assert.equal(game.stage, 'career');
  assert.ok(game.schoolRecord.expelled);
  assert.deepEqual(game.schoolRecord.offers, [lowestTier(game.industry.id)]);
  while (game.currentEvent && game.currentEvent.event.id !== 'expelled') chooseEventOption(game, 0);
  assert.equal(game.currentEvent?.event.id, 'expelled');
  assert.ok(!/undefined|NaN/.test(game.currentEvent.text), game.currentEvent.text);
  assert.equal(game.currentEvent.choices.length, workforceFields().length);
  chooseWhere(game, (choice) => /Consulting/.test(choice.label));
  assert.equal(game.industry.id, 'consulting');
  assert.equal(game.org.tier, lowestTier('consulting'));
  assert.equal(game.journal.filter((entry) => entry.kind === 'joined').length, 1, 'one first job, not two');
  assert.equal(game.player.level, 0);
});

test('the revolution met at university waits for the field chosen at graduation', () => {
  const lateField = schoolGame({ birthYear: 2010 });
  let terms = 0;
  while (lateField.stage === 'school' && terms < 20) {
    clearEventsExceptGraduation(lateField);
    if (lateField.currentEvent?.event.id === 'graduation') chooseWhere(lateField, (choice) => choice.field === 'privateEquity');
    playTerm(lateField);
    terms += 1;
  }
  assert.ok(lateField.worldSir, 'the news reached campus');
  assert.equal(lateField.worldSir.year, Math.min(...Object.values(ERA.sirYear)));
  assert.equal(lateField.industry.id, 'privateEquity');
  assert.equal(lateField.sir, null, 'private equity has not met it yet');
  const savingsJumps = lateField.journal.filter((entry) => entry.kind === 'sir').length;
  while (!lateField.sir && !lateField.outcome) playQuarter(lateField, POLICIES.balanced);
  assert.equal(lateField.sir.year, ERA.sirYear.privateEquity);
  assert.equal(lateField.journal.filter((entry) => entry.kind === 'sir').length, savingsJumps, 'the market shock comes once');
  assert.ok(lateField.journal.some((entry) => entry.kind === 'sirField'));

  const earlyField = schoolGame({ birthYear: 2010 });
  terms = 0;
  while (earlyField.stage === 'school' && terms < 20) {
    playTerm(earlyField);
    terms += 1;
  }
  assert.equal(earlyField.industry.id, 'tech');
  assert.equal(earlyField.sir?.year, ERA.sirYear.tech, 'tech met it while they studied');
  assert.equal(earlyField.sir.quarter, (ERA.sirYear.tech - (2010 + SCHOOL.startAge)) * 4);
});

test('autopilot never answers graduation or expulsion for the player', () => {
  const memory = {};
  const choices = [{ label: 'Start work in Technology', tag: 'safe' }];
  for (const id of ['graduation', 'expelled']) {
    rememberAnswer(memory, id, choices[0], 0);
    assert.equal(pickRemembered(memory, id, choices), null, id);
  }
});

test('bots leave school for the field they picked; one who picked academia applies for a PhD', () => {
  const worker = schoolGame({ industryId: 'consulting' });
  openTerm(worker, 15);
  playQuarter(worker, POLICIES.grinder);
  assert.equal(worker.stage, 'career');
  assert.equal(worker.industry.id, 'consulting');
  const academic = schoolGame({ industryId: 'academia' });
  academic.school.papers = 6;
  academic.school.gpa = 4;
  openTerm(academic, 15);
  playQuarter(academic, POLICIES.balanced);
  assert.ok(academic.journal.some((entry) => entry.kind === 'admitted' && entry.level === 'phd'));
  assert.equal(academic.school?.level, 'phd');
});

test('the record keeps the network and the job hunt for the first offers', () => {
  const game = schoolGame();
  for (const person of game.school.people) person.relationship = 40;
  game.school.jobHunt = 'prepared';
  const record = recordOf(game.school);
  assert.equal(record.network, 40);
  assert.equal(record.jobHunt, 'prepared');
  enterGradSchool(game, 'master');
  assert.equal(game.school.level, 'master');
  assert.equal(game.school.termsDone, 0);
  assert.equal(game.school.degrees[0].level, 'undergrad');
  assert.ok(game.school.people.filter((person) => person.role === 'classmate').every((person) => person.age >= game.player.age));
  assert.ok(INDUSTRIES[workforceFields()[0]]);
  assert.ok(TIME.startAge === SCHOOL.startAge + SCHOOL.degreeYears.undergrad);
});
