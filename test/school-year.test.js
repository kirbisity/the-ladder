import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, chooseEventOption, finishQuarterDays, closeQuarter, setPlan, prepareCurrentEvent } from '../src/sim/game.js';
import { drawEvent, drawLifeEvent, allEvents, eventById } from '../src/sim/events.js';
import { termOf, yearOfStudy, coldEmailChance, joinLab, joinClub, lowestTier } from '../src/sim/school.js';
import { playQuarter, POLICIES } from '../src/sim/bots.js';
import { SCHOOL, TIER_MIX, COMPANY_TIERS } from '../src/config.js';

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

/** Skip ahead to a term without playing it: terms done and the calendar. */
function jumpTo(game, termsDone) {
  clearEvents(game);
  game.school.termsDone = termsDone;
  game.termDays = termOf(game).days;
}

function openCard(game, id, data = {}) {
  clearEvents(game);
  game.currentEvent = { event: eventById(id), data };
  prepareCurrentEvent(game);
}

function chooseLabel(game, prefix) {
  const index = game.currentEvent.choices.findIndex((choice) => choice.label.startsWith(prefix));
  assert.ok(index >= 0, `no choice starting "${prefix}" in ${game.currentEvent.choices.map((choice) => choice.label).join(' | ')}`);
  return chooseEventOption(game, index);
}

const schoolCards = () => allEvents().filter((event) => event.scope === 'school');

test('the school deck is a real deck: varied, scoped, tagged, and every card reads cleanly', () => {
  const cards = schoolCards();
  assert.ok(cards.length >= 28, `only ${cards.length} school cards`);
  assert.ok(cards.some((event) => event.timing === 'life'), 'some school moments land mid-term');
  const game = schoolGame();
  for (let termsDone = 0; termsDone < 16; termsDone += 1) {
    jumpTo(game, termsDone);
    game.school.gpa = 3.4;
    for (const event of cards) {
      if (event.category === 'arc') continue;
      if ((event.weight ? event.weight(game) : 1) <= 0) continue;
      const data = event.onDraw ? event.onDraw(game, game.random) ?? {} : {};
      const text = typeof event.text === 'function' ? event.text(game, data) : event.text;
      const choices = typeof event.choices === 'function' ? event.choices(game, data) : event.choices;
      assert.ok(text && !/undefined|NaN/.test(text), `${event.id}: ${text}`);
      assert.ok(choices.length >= 1, event.id);
      for (const choice of choices) assert.ok(choice.tag && !/undefined|NaN/.test(choice.label), `${event.id}: ${choice.label}`);
    }
  }
});

test('school cards draw only in school, and work or job-hunt cards never draw there', () => {
  const game = schoolGame();
  jumpTo(game, 8);
  const seen = new Set();
  for (let draw = 0; draw < 300; draw += 1) {
    const opening = drawEvent(game, game.random);
    if (opening) {
      assert.equal(opening.scope, 'school', opening.id);
      seen.add(opening.id);
    }
    const life = drawLifeEvent(game, game.random);
    if (life) assert.ok(life.scope === 'school' || life.scope === 'any', `${life.id} is ${life.scope}`);
  }
  assert.ok(seen.size >= 8, `only ${seen.size} different opening cards`);
  const career = createGame({ seed: 5 });
  clearEvents(career);
  for (let draw = 0; draw < 300; draw += 1) {
    for (const card of [drawEvent(career, career.random), drawLifeEvent(career, career.random)]) {
      if (card) assert.notEqual(card.scope, 'school', card.id);
    }
  }
});

test('mid-term, the school deck outweighs the rest of life', () => {
  const game = schoolGame();
  jumpTo(game, 4);
  let school = 0;
  let total = 0;
  for (let draw = 0; draw < 400; draw += 1) {
    const life = drawLifeEvent(game, game.random);
    if (!life) continue;
    total += 1;
    if (life.scope === 'school') school += 1;
  }
  assert.ok(school / total > 0.5, `${school} of ${total} mid-term cards were school ones`);
});

test('semesters are dense with events, winter break is sparse', () => {
  const counts = { fall: 0, winter: 0 };
  const terms = { fall: 0, winter: 0 };
  for (let seed = 1; seed <= 30; seed += 1) {
    const game = schoolGame({ seed });
    for (let term = 0; term < 6; term += 1) {
      const id = termOf(game).id;
      let events = 0;
      while (game.currentEvent) {
        if (game.currentEvent.event.id !== 'summerChoice') events += 1;
        chooseEventOption(game, 0);
      }
      events += game.lifeEventDays.length;
      if (id in counts && term > 0) {
        counts[id] += events;
        terms[id] += 1;
      }
      finishQuarterDays(game);
      closeQuarter(game);
    }
  }
  const fall = counts.fall / terms.fall;
  const winter = counts.winter / terms.winter;
  assert.ok(fall > winter * 2, `fall ${fall.toFixed(2)} vs winter ${winter.toFixed(2)} events a term`);
});

test('the years differ: settling in first, recruiting and labs later, the job hunt last', () => {
  const game = schoolGame();
  const weightIn = (id, year) => {
    jumpTo(game, (year - 1) * 4);
    return eventById(id).weight(game);
  };
  assert.ok(weightIn('orientation', 1) > 0 && weightIn('orientation', 3) === 0);
  assert.ok(weightIn('clubFair', 1) > weightIn('clubFair', 4));
  assert.equal(weightIn('careerFair', 1), 0);
  assert.ok(weightIn('careerFair', 3) > weightIn('careerFair', 2));
  assert.ok(weightIn('coldEmail', 3) > weightIn('coldEmail', 1) * 5);
  for (const id of ['jobHunt', 'gradApplications']) {
    assert.equal(weightIn(id, 1), 0, id);
    assert.equal(weightIn(id, 2), 0, id);
    assert.ok(weightIn(id, 4) > 0, id);
  }
  for (const [name, table] of Object.entries(SCHOOL.yearWeights)) assert.equal(table.length, 4, name);
});

test('every summer opens with the summer choice, and internships wait for sophomore summer', () => {
  const game = schoolGame();
  playTerm(game);
  playTerm(game);
  playTerm(game);
  assert.equal(termOf(game).id, 'summer');
  assert.equal(game.currentEvent?.event.id, 'summerChoice');
  const labels = game.currentEvent.choices.map((choice) => choice.label);
  assert.ok(!labels.some((label) => /internship/i.test(label)), `freshman summer offers ${labels.join(' | ')}`);
  assert.ok(labels.some((label) => /summer courses/i.test(label)));
  assert.ok(labels.some((label) => /break/i.test(label)));
  jumpTo(game, 7);
  game.school.gpa = 3.5;
  openCard(game, 'summerChoice');
  assert.ok(game.currentEvent.choices.some((choice) => /internship/i.test(choice.label)), 'sophomore summer can intern');
  game.school.gpa = 2.2;
  openCard(game, 'summerChoice');
  assert.ok(!game.currentEvent.choices.some((choice) => /internship/i.test(choice.label)), 'a low GPA gets no callbacks');
});

test('each summer choice changes the plan, the money and the outcome', () => {
  const internship = schoolGame();
  jumpTo(internship, 11);
  internship.school.gpa = 4.0;
  for (let attempt = 0; attempt < 10 && internship.school.summer !== 'internship'; attempt += 1) {
    internship.school.internshipBoost = 1;
    openCard(internship, 'summerChoice');
    chooseLabel(internship, 'Apply for internships');
  }
  assert.equal(internship.school.summer, 'internship');
  assert.equal(internship.school.internships, 1);
  assert.deepEqual(internship.player.plan.shares, SCHOOL.summer.plans.internship.shares);
  const report = (finishQuarterDays(internship), closeQuarter(internship));
  assert.equal(report.income, SCHOOL.internshipPayPerTerm);
  assert.ok(internship.journal.some((entry) => entry.kind === 'internship'));

  const courses = schoolGame();
  jumpTo(courses, 3);
  const before = courses.savings;
  const semesters = courses.school.semesters;
  openCard(courses, 'summerChoice');
  chooseLabel(courses, 'Take summer courses');
  // The family pays its share of summer courses, as of the rest of school (Joseph pays the rest).
  assert.ok(courses.savings <= before - SCHOOL.summer.coursesCost * (1 - courses.character.familySupport));
  const graded = (finishQuarterDays(courses), closeQuarter(courses));
  assert.equal(typeof graded.termGpa, 'number', 'summer courses are graded');
  assert.equal(courses.school.semesters, semesters + 1);

  const rest = schoolGame();
  jumpTo(rest, 3);
  const mood = rest.player.motivation = 50;
  openCard(rest, 'summerChoice');
  chooseLabel(rest, 'Take a real break');
  assert.ok(rest.player.motivation > mood);
  assert.ok(rest.player.plan.hours <= SCHOOL.summer.plans.break.hours);
});

test('internships: none before sophomore summer over many careers, and likelier later', () => {
  const byYear = [0, 0, 0, 0, 0];
  for (let seed = 1; seed <= 40; seed += 1) {
    const game = schoolGame({ seed, characterId: 'simon' });
    while (game.stage === 'school') {
      const termsDone = game.school.termsDone;
      const before = game.school.internships;
      playQuarter(game, POLICIES.grinder);
      if (game.school && game.school.internships > before) {
        assert.ok(termsDone >= 7, `seed ${seed}: an internship in term ${termsDone}`);
        byYear[Math.floor(termsDone / 4) + 1] += 1;
      }
      if (game.stage !== 'school') break;
    }
  }
  assert.equal(byYear[1], 0);
  assert.ok(byYear[3] > byYear[2], `interns by year: ${byYear.join(', ')}`);
});

test('labs are rare before junior year', () => {
  let early = 0;
  let late = 0;
  for (let seed = 1; seed <= 40; seed += 1) {
    const game = schoolGame({ seed, characterId: 'simon' });
    while (game.stage === 'school' && !game.school.lab) {
      const year = yearOfStudy(game);
      playQuarter(game, POLICIES.grinder);
      if (game.school?.lab) {
        if (year < 3) early += 1;
        else late += 1;
      }
    }
  }
  assert.ok(late > 0, 'some students get into a lab');
  assert.ok(early < (early + late) * 0.3, `early ${early}, late ${late}`);
});

test('the cold-email chance rises with GPA, the relationship and a major that fits', () => {
  const game = schoolGame({ majorId: 'computerScience' });
  jumpTo(game, 8);
  const professor = game.school.people.find((person) => person.role === 'professor');
  professor.area = 'ai';
  professor.relationship = 0;
  game.school.gpa = 3.0;
  const base = coldEmailChance(game, professor);
  game.school.gpa = 3.8;
  assert.ok(coldEmailChance(game, professor) > base);
  game.school.gpa = 3.0;
  professor.relationship = 50;
  assert.ok(coldEmailChance(game, professor) > base);
  professor.relationship = 0;
  professor.area = 'genomics';
  assert.ok(coldEmailChance(game, professor) < base, 'a lab outside the major is harder');
  professor.area = 'ai';
  jumpTo(game, 0);
  assert.ok(coldEmailChance(game, professor) < base, 'professors rarely take freshmen');
});

test('a successful cold email puts the student in a lab with a project', () => {
  const game = schoolGame();
  jumpTo(game, 8);
  game.school.gpa = 4.0;
  const professor = game.school.people.find((person) => person.role === 'professor');
  professor.relationship = 100;
  professor.area = SCHOOL.majors[game.school.majorId].labs[0];
  let joined = false;
  for (let attempt = 0; attempt < 20 && !joined; attempt += 1) {
    openCard(game, 'coldEmail', { professorId: professor.id });
    chooseLabel(game, 'Send');
    joined = Boolean(game.school.lab);
  }
  assert.ok(joined);
  assert.equal(game.school.lab.professorId, professor.id);
  assert.ok(game.school.lab.project.length > 0);
  assert.equal(eventById('coldEmail').weight(game), 0, 'no more cold emails once in a lab');
});

test('papers come out of lab time, and only out of lab time', () => {
  const research = { hours: 9, shares: [0.3, 0.5, 0.1, 0.1] };
  const inLab = schoolGame();
  const professor = inLab.school.people.find((person) => person.role === 'professor');
  joinLab(inLab, professor);
  const outside = schoolGame();
  for (let term = 0; term < 8; term += 1) {
    playTerm(inLab, research);
    playTerm(outside, research);
  }
  assert.ok(inLab.school.papers >= 1, `papers ${inLab.school.papers}`);
  assert.ok(inLab.journal.some((entry) => entry.kind === 'paper'));
  assert.equal(outside.school.papers, 0);
  const idle = schoolGame();
  joinLab(idle, idle.school.people.find((person) => person.role === 'professor'));
  for (let term = 0; term < 8; term += 1) playTerm(idle, { hours: 9, shares: [0.7, 0, 0.15, 0.15] });
  assert.equal(idle.school.papers, 0, 'a lab without research time publishes nothing');
});

test('clubs are joined by a card, and club time builds classmates and the circle', () => {
  const game = schoolGame();
  jumpTo(game, 1);
  openCard(game, 'clubFair', eventById('clubFair').onDraw(game, game.random));
  chooseEventOption(game, 0);
  assert.equal(game.school.clubs.length, 1);
  const social = { hours: 8.5, shares: [0.45, 0, 0.35, 0.2] };
  const classmates = (game) => game.school.people.filter((person) => person.role === 'classmate').reduce((sum, person) => sum + person.relationship, 0);
  // Cards differ by seed, so the means over ten twin pairs carry the comparison, not one draw.
  const seeds = 10;
  const totals = { memberClassmates: 0, lonerClassmates: 0, memberSocial: 0, lonerSocial: 0 };
  for (let seed = 1; seed <= seeds; seed += 1) {
    const member = schoolGame({ seed });
    const loner = schoolGame({ seed });
    joinClub(member, SCHOOL.clubs[0].id);
    joinClub(member, SCHOOL.clubs[1].id);
    for (let term = 0; term < 4; term += 1) {
      playTerm(member, social);
      playTerm(loner, social);
    }
    totals.memberClassmates += classmates(member) / seeds;
    totals.lonerClassmates += classmates(loner) / seeds;
    totals.memberSocial += member.social / seeds;
    totals.lonerSocial += loner.social / seeds;
  }
  assert.ok(totals.memberClassmates > totals.lonerClassmates, `club members know their classmates better: ${totals.memberClassmates.toFixed(0)} vs ${totals.lonerClassmates.toFixed(0)}`);
  assert.ok(totals.memberSocial > totals.lonerSocial, `and have a wider circle: ${totals.memberSocial.toFixed(1)} vs ${totals.lonerSocial.toFixed(1)}`);
});

test('probation, then expulsion, which hands off to the career as a dropout at the lowest tier', () => {
  const game = schoolGame();
  playTerm(game);
  game.school.gradePoints = 1.5 * game.school.semesters;
  game.school.gpa = 1.5;
  const neglect = { hours: 6, shares: [0.05, 0, 0.6, 0.35] };
  playTerm(game, neglect);
  const report = playTerm(game, neglect);
  assert.ok(report.probation, 'a low GPA puts the student on probation');
  assert.ok(game.journal.some((entry) => entry.kind === 'probation'));
  assert.equal(game.stage, 'school', 'probation is a warning, not the end');
  playTerm(game, neglect);
  const second = playTerm(game, neglect);
  assert.ok(second.expelled, 'a second probation semester in a row is expulsion');
  assert.equal(game.stage, 'career');
  assert.equal(game.outcome, null, 'expulsion does not end the game');
  assert.ok(game.schoolRecord.expelled);
  assert.ok(game.journal.some((entry) => entry.kind === 'expelled'));
  assert.equal(game.org.tier, lowestTier(game.industry.id));
  const tiers = Object.keys(TIER_MIX[game.industry.id]);
  for (const tier of tiers) assert.ok(COMPANY_TIERS[lowestTier(game.industry.id)].pay <= COMPANY_TIERS[tier].pay);
});

test('recovering in time lifts probation', () => {
  const game = schoolGame();
  playTerm(game);
  game.school.gradePoints = 1.9 * game.school.semesters;
  game.school.gpa = 1.9;
  playTerm(game);
  game.school.probation = 1;
  game.school.gradePoints = 3.5 * game.school.semesters;
  game.school.gpa = 3.5;
  const report = playTerm(game, { hours: 10, shares: [0.8, 0, 0.1, 0.1] });
  assert.ok(!report.expelled);
  assert.equal(game.school.probation, 0);
});

function expelledShare(policy, seeds) {
  let expelled = 0;
  for (let seed = 1; seed <= seeds; seed += 1) {
    const game = schoolGame({ seed: 900 + seed, characterId: ['joseph', 'eve', 'simon', 'chloe'][seed % 4] });
    let guard = 0;
    while (game.stage === 'school' && !game.outcome && guard < 20) {
      playQuarter(game, policy);
      guard += 1;
    }
    if (game.schoolRecord?.expelled) expelled += 1;
  }
  return expelled / seeds;
}

test('steady students are almost never expelled; neglectful ones can be', () => {
  const steady = expelledShare(POLICIES.balanced, 120);
  assert.ok(steady < 0.02, `steady expelled ${(steady * 100).toFixed(1)}%`);
  const neglect = expelledShare(POLICIES.neglect, 40);
  assert.ok(neglect > 0.05, `neglect expelled ${(neglect * 100).toFixed(1)}%`);
});

test('majors: a handful, each with small modifiers and a field fit; the default is one of them', () => {
  const majors = Object.values(SCHOOL.majors);
  assert.ok(majors.length >= 4 && majors.length <= 5);
  assert.ok(SCHOOL.majors[SCHOOL.defaultMajor]);
  for (const major of majors) {
    assert.ok(major.industries.length > 0 && major.labs.length > 0, major.id);
    for (const lab of major.labs) assert.ok(SCHOOL.labAreas[lab], `${major.id}: ${lab}`);
    for (const amount of Object.values(major.modifiers)) assert.ok(Math.abs(amount) <= 5, major.id);
  }
  assert.ok(SCHOOL.majors.computerScience.industries.includes('tech'));
  assert.ok(SCHOOL.majors.economics.industries.includes('consulting'));
  assert.ok(SCHOOL.majors.physics.industries.includes('academia'));
  const plain = createGame({ seed: 5, characterId: 'joseph', startStage: 'school', majorId: 'english' });
  const physics = createGame({ seed: 5, characterId: 'joseph', startStage: 'school', majorId: 'physics' });
  assert.equal(physics.school.majorId, 'physics');
  assert.equal(physics.player.skill, plain.player.skill + SCHOOL.majors.physics.modifiers.skill, 'a major moves skill, never IQ (see school-fixes.test.js)');
  const advisor = physics.school.people.find((person) => person.role === 'advisor');
  assert.ok(SCHOOL.majors.physics.labs.includes(advisor.area), 'the advisor works in the major');
});

test('dating opens at the start of university, not at 22', () => {
  const game = schoolGame();
  jumpTo(game, 2);
  game.partner = null;
  assert.ok(eventById('meetSomeone').weight(game) > 0);
  const candidate = eventById('meetSomeone').onDraw(game, game.random).candidate;
  assert.ok(candidate.age < 23, `a ${candidate.age}-year-old for an ${game.player.age}-year-old`);
});
