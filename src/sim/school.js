// University: the stage before the career. Four terms a year on the academic
// calendar, a small department of people on the same equations as everyone
// else, grades curved against the class, and the bill split between the
// family and student loans. game.js hands the turn here while
// game.stage === 'school', and graduation hands the person to the career.

import { SCHOOL, PEERS } from '../config.js';
import { createAgent, stepDay, clamp, CORE, CITIZENSHIP, POLITICS, RECOVERY } from './agent.js';
import { randomName, startQuarterFor } from './org.js';
import { record } from './story.js';
import { startCareerStage, formatMoney, savingsReturns, studentLoanInterest, settleStudentLoan } from './game.js';

// Study is a student's work: the day runs on the working equations, in a
// field with no projects, no meter and no fit, and no job to lose.
const STUDY_FIELD = { id: 'school', name: 'University', projects: [], autonomy: 0.5 };

const MBTI = ['INTJ', 'ENFP', 'ENTP', 'ISTJ', 'ESTJ', 'INFJ', 'ISFP', 'ENTJ'];

/**
 * Enrol the player: the department, a student's plan, the family's share of the bill.
 *
 * Args:
 *   game: a game with its person made and no career yet
 *   options: { majorId, level } — level is 'undergrad' (grad school comes later)
 */
export function createSchool(game, { majorId = SCHOOL.defaultMajor, level = 'undergrad' } = {}) {
  const player = game.player;
  game.stage = 'school';
  game.stageQuarter = 0;
  game.employment.employed = false;
  game.savings = SCHOOL.startSavings;
  game.studentLoan = 0;
  player.age = SCHOOL.startAge;
  player.skill = SCHOOL.startSkill;
  player.salary = 0;
  player.plan = { ...player.plan, hours: 8.5, shares: [0.5, 0.1, 0.2, 0.2], project: null };
  game.school = {
    level,
    majorId: SCHOOL.majors[majorId] ? majorId : SCHOOL.defaultMajor,
    termsDone: 0,
    semesters: 0,
    gradePoints: 0,
    gpa: null,
    termGpa: null,
    internship: false,
    people: createDepartment(game.random),
  };
  game.termDays = termOf(game).days;
}

function createDepartment(random) {
  const people = [createProfessor(random, 'advisor')];
  for (let index = 0; index < SCHOOL.department.professors; index += 1) people.push(createProfessor(random, 'professor'));
  for (let index = 0; index < SCHOOL.department.classmates; index += 1) people.push(createClassmate(random));
  return people;
}

function createClassmate(random) {
  const ambition = random.between(PEERS.ambitionRange[0], PEERS.ambitionRange[1]);
  return createAgent({
    name: randomName(random),
    role: 'classmate',
    mbti: random.pick(MBTI),
    iq: clamp(random.normal(SCHOOL.classmateIq.mean, SCHOOL.classmateIq.deviation), 100, 160),
    pol: clamp(random.normal(PEERS.polMean, PEERS.polDeviation), 40, 150),
    age: SCHOOL.startAge + random.between(0, 1.5),
    skill: SCHOOL.startSkill,
    health: clamp(random.normal(92, 4), 70, 100),
    motivation: clamp(random.normal(70, 8), 40, 95),
    personality: { ambition, selfPreservation: random.between(0.25, 0.95), loyaltyRisk: random.between(0.1, 0.8) },
    relationship: Math.round(random.normal(0, 10)),
  });
}

function createProfessor(random, role) {
  const [youngest, oldest] = SCHOOL.professorAge;
  return createAgent({
    name: randomName(random),
    role,
    mbti: random.pick(MBTI),
    iq: clamp(random.normal(SCHOOL.professorIq.mean, SCHOOL.professorIq.deviation), 115, 170),
    pol: clamp(random.normal(PEERS.polMean, PEERS.polDeviation), 40, 150),
    age: random.between(youngest, oldest),
    skill: clamp(random.normal(80, 8), 50, 100),
    health: clamp(random.normal(84, 5), 55, 100),
    motivation: clamp(random.normal(68, 8), 40, 95),
    relationship: Math.round(random.normal(0, 8)),
    plan: { hours: 9, shares: [0.35, 0, 0.15, 0.5], openness: 0, project: null, citizenshipFocus: 'help', politicsFocus: 'peers', managementStyle: 0.5 },
  });
}

/** The term the game is in now: { id, name, days, semester }. */
export function termOf(game) {
  return SCHOOL.terms[(game.school?.termsDone ?? 0) % SCHOOL.terms.length];
}

/** The year of study, from 1. */
export function yearOfStudy(game) {
  return Math.floor((game.school?.termsDone ?? 0) / SCHOOL.terms.length) + 1;
}

/** "Fall Semester, Year 1", for the HUD. */
export function termLabel(game) {
  return `${termOf(game).name}, Year ${yearOfStudy(game)}`;
}

/** Whether the degree's terms are all done. */
export function degreeComplete(game) {
  const school = game.school;
  return Boolean(school) && school.termsDone >= SCHOOL.degreeYears[school.level] * SCHOOL.terms.length;
}

/** The context a student's (or professor's) day runs under. */
export function departmentContext(game) {
  return { industry: STUDY_FIELD, employed: true, outputModifier: 1, learnRate: SCHOOL.skillLearnRate, ageSensitivity: 1 };
}

/** The player's day context: the department's, plus what only the player carries. */
export function studentContext(game, base) {
  return { ...base, ...departmentContext(game) };
}

/** Open a term: its length, and the department's plans for it. */
export function beginTerm(game) {
  game.termDays = termOf(game).days;
  for (const person of game.school.people) {
    startQuarterFor(person);
    if (person.role === 'classmate') person.plan = classmatePlan(person, game.random);
  }
}

function classmatePlan(person, random) {
  const [low, high] = SCHOOL.classmateStudyShare;
  const study = low + (high - low) * person.personality.ambition;
  const social = (1 - study) * random.between(0.35, 0.65);
  return {
    ...person.plan,
    hours: clamp(random.normal(SCHOOL.classmateHours.mean, SCHOOL.classmateHours.deviation), 6, 12),
    shares: [study, 0, social, 1 - study - social],
    project: null,
  };
}

/**
 * The time a day actually goes to. Research needs a lab; until then
 * research time is more study.
 */
function effectivePlan(person, school) {
  const shares = person.plan.shares;
  if (school.lab || shares[CITIZENSHIP] === 0) return person.plan;
  return { ...person.plan, shares: [shares[CORE] + shares[CITIZENSHIP], 0, shares[POLITICS], shares[RECOVERY]] };
}

function stepPerson(person, school, context) {
  const own = person.plan;
  person.plan = effectivePlan(person, school);
  const notes = stepDay(person, context);
  person.plan = own;
  return notes;
}

/**
 * One school day for the player and the department.
 *
 * Returns:
 *   the player's notes for the day
 */
export function schoolDay(game, playerContext) {
  const school = game.school;
  const notes = playerContext.onLeave ? stepDay(game.player, playerContext) : stepPerson(game.player, school, playerContext);
  const context = departmentContext(game);
  for (const person of school.people) stepPerson(person, school, context);
  return notes;
}

/**
 * Close a term: grades for a semester, relationships, the bill, ages.
 * Fills the report with the term's results.
 */
export function closeTerm(game, report) {
  const school = game.school;
  const term = termOf(game);
  report.school = true;
  report.term = term.name;
  report.yearOfStudy = yearOfStudy(game);
  report.termGpa = term.semester ? gradeSemester(game) : null;
  report.gpa = school.gpa;
  updateDepartmentRelationships(game);
  payTerm(game, report);
  for (const person of school.people) person.age += 0.25;
  school.termsDone += 1;
}

function gradeSemester(game) {
  const school = game.school;
  const random = game.random;
  const luck = () => Math.max(0.5, 1 + random.normal(0, SCHOOL.gradeLuck));
  const own = game.player.quarter.core * luck();
  const classmates = school.people.filter((person) => person.role === 'classmate').map((person) => person.quarter.core * luck());
  const termGpa = Math.round(gradeFor(classPercentile(own, classmates)) * 100) / 100;
  school.termGpa = termGpa;
  school.semesters += 1;
  school.gradePoints += termGpa;
  school.gpa = Math.round(school.gradePoints / school.semesters * 100) / 100;
  record(game, 'termGrades', { gpa: termGpa, cumulative: school.gpa });
  return termGpa;
}

/** Where a score sits on the class curve, 0..1; the classmates sample the class. */
export function classPercentile(score, classmates) {
  const mean = classmates.reduce((sum, value) => sum + value, 0) / classmates.length;
  const variance = classmates.reduce((sum, value) => sum + (value - mean) ** 2, 0) / classmates.length;
  const spread = Math.max(Math.sqrt(variance), SCHOOL.gradeSpreadFloor * mean, 1e-9);
  return normalCdf((score - mean) / spread);
}

/** Grade points for a class percentile, on SCHOOL.gradeCurve. */
export function gradeFor(percentile) {
  const curve = SCHOOL.gradeCurve;
  if (percentile >= curve[curve.length - 1][0]) return curve[curve.length - 1][1];
  for (let index = 1; index < curve.length; index += 1) {
    const [x1, y1] = curve[index];
    if (percentile <= x1) {
      const [x0, y0] = curve[index - 1];
      return y0 + (y1 - y0) * (percentile - x0) / (x1 - x0);
    }
  }
  return curve[0][1];
}

function normalCdf(z) {
  // Abramowitz and Stegun 7.1.26.
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function updateDepartmentRelationships(game) {
  const plan = game.player.plan;
  const effort = plan.hours / 8;
  const bonus = game.player.traits.relationshipBonus ?? 1;
  for (const person of game.school.people) {
    let change = -person.relationship * SCHOOL.relationshipDecay;
    if (person.role === 'classmate') change += SCHOOL.classmateGain * plan.shares[POLITICS] * 10 * effort;
    if (person.role === 'advisor') change += SCHOOL.advisorGain * plan.shares[CITIZENSHIP] * 10 * effort;
    person.relationship = clamp(person.relationship + change * bonus, -100, 100);
  }
}

/** A term's money: costs, the family's share, loans for the rest, any pay. */
function payTerm(game, report) {
  const school = game.school;
  const support = game.character.familySupport ?? 1;
  const phd = school.level === 'phd';
  const cost = ((phd ? 0 : SCHOOL.tuitionPerYear) + SCHOOL.livingPerYear) / 4;
  const pay = (school.internship ? SCHOOL.internshipPayPerTerm : 0) + (phd ? SCHOOL.phdStipendPerYear / 4 : 0);
  const owed = cost * (1 - support);
  const borrowed = Math.max(0, owed - pay);
  const loanInterest = studentLoanInterest(game);
  game.savings += pay - owed + savingsReturns(game);
  settleStudentLoan(game, borrowed + loanInterest);
  game.lifetimeEarnings += pay;
  game.yearIncome += pay;
  report.income = pay;
  report.expenses = cost;
  report.familyPaid = cost * support;
  report.borrowed = borrowed;
  if (borrowed > 0 && school.termsDone % SCHOOL.terms.length === 0) report.notes.push(`Student loans: ${formatMoney(game.studentLoan)} owed so far.`);
  school.internship = false;
}

/**
 * Leave school. 'workforce' starts the career at this age, keeping the
 * person (stats, health, savings and debt, family, journal, calendar). The
 * department stays only as a memory in the journal. Grad school comes later.
 *
 * Args:
 *   game: a game in the school stage
 *   choice: 'workforce'
 *   options: { industryId, startTier } to override the ones chosen at the start
 */
export function graduate(game, choice = 'workforce', options = {}) {
  const school = game.school;
  game.schoolRecord = { level: school.level, majorId: school.majorId, gpa: school.gpa, semesters: school.semesters };
  record(game, 'graduated', {
    level: school.level, gpa: school.gpa, choice,
    people: school.people.map((person) => ({ name: person.name, role: person.role, relationship: Math.round(person.relationship) })),
  });
  game.school = null;
  game.player.readiness = 0;
  startCareerStage(game, options);
}
