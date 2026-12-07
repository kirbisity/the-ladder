// University: the stage before the career. Four terms a year on the academic
// calendar, a small department of people on the same equations as everyone
// else, grades curved against the class, and the bill split between the
// family and student loans. game.js hands the turn here while
// game.stage === 'school', and graduation hands the person to the career.

import { SCHOOL, PEERS, TIER_MIX, COMPANY_TIERS, INDUSTRIES } from '../config.js';
import { createAgent, stepDay, clamp, CORE, CITIZENSHIP, POLITICS, RECOVERY } from './agent.js';
import { randomName, startQuarterFor } from './org.js';
import { record } from './story.js';
import { bumpSocial } from './family.js';
import { formatMoney, savingsReturns, studentLoanInterest, settleStudentLoan, householdCosts, settleHousehold } from './money.js';

// game.js opens the career; it hands its starter in here so the two modules
// do not import each other.
const unregistered = () => {
  throw new Error('The career stage is not registered: import game.js.');
};
let startCareerStage = unregistered;
let recordCareerStart = unregistered;

/** Register how the career opens and how its start is journaled (game.js calls this once, at load). */
export function useCareerStart(start, recordStart) {
  startCareerStage = start;
  recordCareerStart = recordStart;
}

// Study is a student's work: the day runs on the working equations, in a
// field with no projects, no meter and no fit, and no job to lose.
const STUDY_FIELD = { id: 'school', name: 'University', projects: [], autonomy: SCHOOL.autonomy };

const MBTI = ['INTJ', 'ENFP', 'ENTP', 'ISTJ', 'ESTJ', 'INFJ', 'ISFP', 'ENTJ'];

/**
 * Enrol the player: the department, a student's plan, the family's share of the bill.
 *
 * Args:
 *   game: a game with its person made and no career yet
 *   options: { majorId, level } — level is 'undergrad', 'master' or 'phd'
 */
export function createSchool(game, { majorId = SCHOOL.defaultMajor, level = 'undergrad' } = {}) {
  const player = game.player;
  const major = SCHOOL.majors[majorId] ?? SCHOOL.majors[SCHOOL.defaultMajor];
  game.stage = 'school';
  game.stageQuarter = 0;
  game.employment.employed = false;
  game.savings = SCHOOL.startSavings;
  game.studentLoan = 0;
  player.age = SCHOOL.startAge;
  player.skill = SCHOOL.startSkill;
  player.salary = 0;
  // A major nudges only what school can change: skill, and the circle of friends.
  player.skill += major.modifiers.skill ?? 0;
  game.social += major.modifiers.social ?? 0;
  player.plan = { ...player.plan, ...SCHOOL.startPlan, project: null };
  game.school = {
    level,
    majorId: major.id,
    ...freshDegreeState(),
    expelled: false,
    internships: 0,
    clubs: [],
    lab: null,
    papers: 0,
    degrees: [],
    people: createDepartment(game.random, major, player),
  };
  game.termDays = termOf(game).days;
}

/** What a degree starts from: no terms, no grades, no plans yet. Undergrad and grad school alike. */
export function freshDegreeState() {
  return {
    termsDone: 0, semesters: 0, gradePoints: 0, gpa: null, termGpa: null, probation: 0,
    summer: null, internshipBoost: 0, next: null, jobHunt: null, gradApplied: false, thesis: false,
    qualsPassed: false, qualsFailed: 0, masteredOut: false,
  };
}

function createDepartment(random, major, player) {
  // A department's professors all work in its own fields.
  const people = [createProfessor(random, 'advisor', random.pick(major.labs))];
  for (let index = 0; index < SCHOOL.department.professors; index += 1) people.push(createProfessor(random, 'professor', random.pick(major.labs)));
  return [...people, ...createClassmates(random, player)];
}

function createClassmates(random, player) {
  return Array.from({ length: SCHOOL.department.classmates }, () => createClassmate(random, player));
}

function createClassmate(random, player) {
  const ambition = random.between(PEERS.ambitionRange[0], PEERS.ambitionRange[1]);
  return createAgent({
    name: randomName(random),
    role: 'classmate',
    mbti: random.pick(MBTI),
    iq: clamp(random.normal(player.iq + SCHOOL.classmateIq.offsetFromPlayer, SCHOOL.classmateIq.deviation), 100, 170),
    pol: clamp(random.normal(PEERS.polMean, PEERS.polDeviation), 40, 150),
    age: player.age + random.between(0, 1.5),
    skill: SCHOOL.startSkill,
    health: clamp(random.normal(92, 4), 70, 100),
    motivation: clamp(random.normal(70, 8), 40, 95),
    personality: { ambition, selfPreservation: random.between(0.25, 0.95), loyaltyRisk: random.between(0.1, 0.8) },
    relationship: Math.round(random.normal(0, 10)),
  });
}

function createProfessor(random, role, area) {
  const [youngest, oldest] = SCHOOL.professorAge;
  const professor = createAgent({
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
  professor.area = area;
  return professor;
}

/** The term the game is in now: { id, name, days, semester }. */
export function termOf(game) {
  return SCHOOL.terms[(game.school?.termsDone ?? 0) % SCHOOL.terms.length];
}

/** The year of study, from 1. */
export function yearOfStudy(game) {
  return Math.floor((game.school?.termsDone ?? 0) / SCHOOL.terms.length) + 1;
}

/** Whether the student is in grad school (a master's or a PhD). */
export function inGradSchool(game) {
  return Boolean(game.school) && game.school.level !== 'undergrad';
}

/**
 * A year-of-study gate: the weight a table gives this year. Named tables
 * come from the degree's own shifts (SCHOOL.yearWeights for undergrad,
 * SCHOOL.gradYearWeights for grad school); a table another degree uses weighs 0.
 */
export function yearWeight(game, table) {
  const weights = Array.isArray(table) ? table : yearTables(game)[table];
  if (!weights) return 0;
  return weights[Math.min(yearOfStudy(game), weights.length) - 1];
}

function yearTables(game) {
  const level = game.school?.level ?? 'undergrad';
  return level === 'undergrad' ? SCHOOL.yearWeights : SCHOOL.gradYearWeights[level];
}

/** The player's major. */
export function majorOf(game) {
  return SCHOOL.majors[game.school.majorId];
}

/** Whether a lab area fits the player's major. */
export function majorFits(game, area) {
  return majorOf(game).labs.includes(area);
}

/** The professors (advisor included) a student could write to. */
export function faculty(game) {
  return game.school.people.filter((person) => person.role !== 'classmate');
}

const DEGREE_YEAR_PREFIX = { undergrad: '', master: 'Master\'s ', phd: 'PhD ' };

/** "Fall Semester, Year 1" (or "PhD Year 3" in grad school), for the HUD. */
export function termLabel(game) {
  return `${termOf(game).name}, ${DEGREE_YEAR_PREFIX[game.school.level] ?? ''}Year ${yearOfStudy(game)}`;
}

/** "Computer Science student", "PhD student": the HUD title, and the title an ending at university carries. */
export function studentTitle(game) {
  const level = game.school.level;
  return level === 'undergrad' ? `${majorOf(game).name} student` : `${level === 'phd' ? 'PhD' : 'Master\'s'} student`;
}

/** The record so far, in words, for a story that ends at university: "a cumulative GPA of 3.42, one paper". */
export function transcriptText(game) {
  const school = game.school;
  const parts = [];
  if (school.gpa !== null) parts.push(`a cumulative GPA of ${school.gpa.toFixed(2)}`);
  if (school.papers) parts.push(`${school.papers} ${school.papers === 1 ? 'paper' : 'papers'}`);
  if (school.internships) parts.push(`${school.internships} ${school.internships === 1 ? 'internship' : 'internships'}`);
  return parts.join(', ');
}

/** How many terms a degree runs. */
export function degreeTerms(school) {
  return SCHOOL.degreeYears[school.level] * SCHOOL.terms.length;
}

/** Whether the degree is done: its terms, and for a PhD the qualifying exam passed. */
export function degreeComplete(game) {
  const school = game.school;
  if (!school || school.termsDone < degreeTerms(school)) return false;
  return school.level !== 'phd' || school.qualsPassed;
}

/** Whether this is the degree's last term: it opens with graduation. */
export function finalTerm(game) {
  const school = game.school;
  return Boolean(school) && school.termsDone === degreeTerms(school) - 1 && !school.masteredOut;
}

/** Whether the PhD's qualifying exam is due this term: from its year, every semester until it is passed. */
function qualsDue(game) {
  const school = game.school;
  return school.level === 'phd' && !school.qualsPassed && !school.masteredOut
    && termOf(game).semester && yearOfStudy(game) >= SCHOOL.grad.quals.year;
}

/** The card a term opens with, every time: graduation in the last term, the quals when due, else the summer choice. */
export function openingSchoolCard(game) {
  if (finalTerm(game)) return 'graduation';
  if (qualsDue(game)) return 'qualifyingExam';
  return termOf(game).id === 'summer' ? 'summerChoice' : null;
}

/** Whether this term is graded: semesters (and summer courses) in the years that have coursework. */
function termGraded(game) {
  const school = game.school;
  const term = termOf(game);
  if (!term.semester && school.summer !== 'courses') return false;
  return school.level === 'undergrad' || yearOfStudy(game) <= SCHOOL.grad.gradedYears[school.level];
}

/** The context a student's (or professor's) day runs under. */
export function departmentContext(game) {
  return { industry: STUDY_FIELD, employed: true, outputModifier: 1, learnRate: SCHOOL.skillLearnRate, ageSensitivity: 1 };
}

/**
 * The player's day context: the department's, plus what only the player
 * carries. A student is suited to the major as to its first field, so the
 * fit that lifts a worker's mood lifts a student's too.
 */
export function studentContext(game, base) {
  const context = { ...base, ...departmentContext(game), fitIndustry: majorOf(game).industries[0] };
  if (game.school.summer === 'internship') context.learnRate = SCHOOL.internshipLearnRate;
  return context;
}

/** Open a term: its length, and the department's plans for it. */
export function beginTerm(game) {
  game.termDays = termOf(game).days;
  game.school.summer = null;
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
  report.level = school.level;
  report.summer = school.summer;
  const graded = termGraded(game);
  report.termGpa = graded ? gradeSemester(game) : null;
  report.gpa = school.gpa;
  if (graded && term.semester) checkStanding(game, report);
  advanceResearch(game, report);
  updateDepartmentRelationships(game);
  clubSocial(game);
  payTerm(game, report);
  report.papers = school.papers;
  report.internships = school.internships;
  for (const person of school.people) person.age += 1 / SCHOOL.terms.length;
  school.termsDone += 1;
}

function gradeSemester(game) {
  const school = game.school;
  const random = game.random;
  const luck = () => Math.max(0.5, 1 + random.normal(0, SCHOOL.gradeLuck));
  const own = gradedWork(game) * (game.player.quarter.performanceMultiplier ?? 1) * luck();
  const classmates = school.people.filter((person) => person.role === 'classmate').map((person) => person.quarter.core * luck());
  const termGpa = Math.round(gradeFor(classPercentile(own, classmates)) * 100) / 100;
  school.termGpa = termGpa;
  school.semesters += 1;
  school.gradePoints += termGpa;
  school.gpa = Math.round(school.gradePoints / school.semesters * 100) / 100;
  // A transcript lands like a review: the term's grades set the mood they leave.
  game.player.moodFromRating = SCHOOL.gradeMood.find(([floor]) => termGpa >= floor)[1];
  record(game, 'termGrades', { gpa: termGpa, cumulative: school.gpa });
  return termGpa;
}

/** Study, plus lab research taken for credit. */
function gradedWork(game) {
  const quarter = game.player.quarter;
  return quarter.core + (game.school.lab ? SCHOOL.researchCredit * quarter.citizenship : 0);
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

/**
 * Academic standing after a semester: a cumulative GPA under the line is
 * probation (only a warning in the first semester); a second probation
 * semester in a row is expulsion.
 */
function checkStanding(game, report) {
  const school = game.school;
  if (school.gpa >= SCHOOL.probationGpa) {
    if (school.probation) report.notes.push('Off academic probation.');
    school.probation = 0;
    return;
  }
  if (school.semesters <= SCHOOL.warningOnlySemesters) {
    report.warning = true;
    report.notes.push(`Academic warning: a GPA of ${school.gpa.toFixed(2)}. From next semester, under ${SCHOOL.probationGpa.toFixed(1)} is probation.`);
    return;
  }
  school.probation += 1;
  if (school.probation >= SCHOOL.expelAfterProbations) {
    school.expelled = true;
    report.expelled = true;
    report.notes.push(`Expelled: a cumulative GPA of ${school.gpa.toFixed(2)}, a second semester on probation.`);
    return;
  }
  report.probation = true;
  report.notes.push(`Academic probation: a cumulative GPA of ${school.gpa.toFixed(2)}. Another semester under ${SCHOOL.probationGpa.toFixed(1)} and you are out.`);
  record(game, 'probation', { gpa: school.gpa });
  game.flags.scheduled.push({ id: 'probationMeeting', quarter: game.quarterIndex + 1, data: {} });
}

/** Whether the transcript shows a cumulative GPA near the probation line. */
export function gradesSlipping(game) {
  const gpa = game.school.gpa;
  return gpa !== null && gpa < SCHOOL.probationGpa + SCHOOL.catchUpMargin;
}

/** Lab time moves the project; a full bar is a paper. */
function advanceResearch(game, report) {
  const lab = game.school.lab;
  if (!lab) return;
  lab.progress += game.player.quarter.citizenship * SCHOOL.researchRate * (SCHOOL.grad.researchRate[game.school.level] ?? 1);
  while (lab.progress >= 1) publishPaper(game, report);
}

function publishPaper(game, report) {
  const school = game.school;
  const lab = school.lab;
  school.papers += 1;
  lab.progress -= 1;
  record(game, 'paper', { title: lab.project, area: lab.area });
  const byline = school.level === 'undergrad' ? 'Your name is third of five, and it counts.' : 'Your name is first.';
  report.notes.push(`Published: your paper on ${lab.project}. ${byline}`);
  lab.project = game.random.pick(SCHOOL.labAreas[lab.area].projects);
}

/** Join a professor's lab, with a project to start on. */
export function joinLab(game, professor) {
  const area = professor.area ?? majorOf(game).labs[0];
  game.school.lab = { professorId: professor.id, area, project: game.random.pick(SCHOOL.labAreas[area].projects), progress: 0 };
  record(game, 'joinedLab', { professor: professor.name, area });
}

/**
 * The chance a professor says yes to a cold email: GPA, the relationship,
 * and a major that fits the lab, scaled by the year of study.
 */
export function coldEmailChance(game, professor) {
  const dials = SCHOOL.coldEmail;
  const gpa = game.school.gpa ?? dials.assumedGpa;
  const fit = majorFits(game, professor.area) ? dials.majorFit : 0;
  const chance = dials.base + dials.perGpaPoint * (gpa - dials.referenceGpa) + dials.perRelationship * professor.relationship + fit;
  return clamp(chance * yearWeight(game, dials.byYear), dials.floor, dials.cap);
}

/** The chance an internship search ends in an offer. */
export function internshipChance(game) {
  const dials = SCHOOL.internship;
  const gpa = game.school.gpa ?? SCHOOL.coldEmail.assumedGpa;
  const byYear = inGradSchool(game) ? SCHOOL.grad.internshipChance : yearWeight(game, dials.chanceByYear);
  const chance = byYear + dials.perGpaPoint * (gpa - dials.referenceGpa) + game.school.internshipBoost;
  return clamp(chance, dials.floor, dials.cap);
}

/** Whether the summer can hold an internship: the year (any year in grad school) and the GPA. */
export function internshipOpen(game) {
  const year = inGradSchool(game) || yearOfStudy(game) >= SCHOOL.internship.fromYear;
  return year && (game.school.gpa ?? SCHOOL.coldEmail.assumedGpa) >= SCHOOL.internship.minGpa;
}

/** Land an internship for this summer. */
export function startInternship(game) {
  const school = game.school;
  school.internships += 1;
  school.internshipBoost = 0;
  record(game, 'internship', { year: yearOfStudy(game) });
}

/** Join a club, up to the limit. */
export function joinClub(game, clubId) {
  const clubs = game.school.clubs;
  if (clubs.includes(clubId) || clubs.length >= SCHOOL.maxClubs) return false;
  clubs.push(clubId);
  return true;
}

export function clubName(clubId) {
  return SCHOOL.clubs.find((club) => club.id === clubId)?.name ?? clubId;
}

function clubSocial(game) {
  const clubs = game.school.clubs.length;
  if (clubs) bumpSocial(game, SCHOOL.clubSocialGain * clubs * game.player.plan.shares[POLITICS]);
}

function updateDepartmentRelationships(game) {
  const plan = game.player.plan;
  const dials = SCHOOL.relationships;
  const effort = plan.hours / dials.standardHours;
  const bonus = game.player.traits.relationshipBonus ?? 1;
  const school = game.school;
  const clubLift = 1 + SCHOOL.clubRelationshipBonus * school.clubs.length;
  for (const person of school.people) {
    let change = -person.relationship * dials.decay;
    if (person.role === 'classmate') change += dials.classmateGain * plan.shares[POLITICS] * dials.perShare * effort * clubLift;
    if (person.role === 'advisor' || person.id === school.lab?.professorId) change += dials.advisorGain * plan.shares[CITIZENSHIP] * dials.perShare * effort;
    person.relationship = clamp(person.relationship + change * bonus, -100, 100);
  }
}

/** A term's money: costs, the family's share, loans for the rest, any pay. */
function payTerm(game, report) {
  const school = game.school;
  const terms = SCHOOL.terms.length;
  const support = familyShare(game);
  const cost = yearlyCost(school.level) / terms;
  const pay = summerPay(school) + (school.level === 'phd' ? SCHOOL.phdStipendPerYear / terms : 0);
  const owed = cost * (1 - support);
  const borrowed = Math.max(0, owed - pay);
  // A student's own household (a partner, children, payment plans) costs what it costs a worker; the family pays for school, not for those.
  const household = householdCosts(game).total / terms;
  const partnerIncome = settleHousehold(game);
  const loanInterest = studentLoanInterest(game);
  game.savings += pay + partnerIncome - owed - household + savingsReturns(game);
  settleStudentLoan(game, borrowed + loanInterest);
  earn(game, pay, false);
  report.income = pay;
  report.partnerIncome = partnerIncome;
  report.expenses = cost + household;
  report.familyPaid = cost * support;
  report.borrowed = borrowed;
  if (borrowed > 0 && school.termsDone % SCHOOL.terms.length === 0) report.notes.push(`Student loans: ${formatMoney(game.studentLoan)} owed so far.`);
}

/** The share of school costs the family pays: the character's, and none of a PhD's (the stipend covers it). */
export function familyShare(game) {
  return game.school?.level === 'phd' ? 0 : game.character.familySupport ?? 1;
}

/** Pay a student earns: into savings (unless already counted) and into the year's income. */
export function earn(game, amount, toSavings = true) {
  if (toSavings) game.savings += amount;
  game.lifetimeEarnings += amount;
  game.yearIncome += amount;
}

/** A year at university: tuition and living, by degree. A PhD pays no tuition. */
export function yearlyCost(level) {
  if (level === 'phd') return SCHOOL.grad.phdLivingPerYear;
  if (level === 'master') return SCHOOL.grad.masterTuitionPerYear + SCHOOL.livingPerYear;
  return SCHOOL.tuitionPerYear + SCHOOL.livingPerYear;
}

function summerPay(school) {
  const summer = school.summer;
  if (summer === 'internship') return SCHOOL.internshipPayPerTerm;
  if (summer === 'research') return school.level === 'phd' ? 0 : SCHOOL.summer.researchStipend;
  if (summer === 'job') return SCHOOL.summer.jobPay;
  return 0;
}


// ── Grad school ────────────────────────────────────────────────────────

/** The advisor: the professor who runs the student's lab, or the department's advisor. */
export function advisorOf(game) {
  const people = game.school.people;
  return people.find((person) => person.id === game.school.lab?.professorId) ?? people.find((person) => person.role === 'advisor');
}

/**
 * The chance a grad program admits the student: GPA above the median,
 * papers (heavily, for a PhD), the advisor's letter, and an application
 * sent in the fall of senior year rather than late.
 */
export function admissionChance(game, level) {
  const dials = SCHOOL.admission;
  const school = game.school;
  const degree = dials[level];
  const gpa = school.gpa ?? dials.medianGpa;
  const letter = dials.perAdvisorRelationship * advisorOf(game).relationship;
  const timing = school.gradApplied ? dials.appliedBonus : dials.lateApplication;
  const thesis = school.thesis ? dials.thesisBonus : 0;
  const chance = degree.base + degree.perGpaPoint * (gpa - dials.medianGpa) + degree.perPaper * school.papers + letter + timing + thesis;
  return clamp(chance, dials.floor, dials.cap);
}

/** The chance of passing the PhD qualifying exam: skill and grades, more for months of study. */
export function qualsChance(game, studied) {
  const dials = SCHOOL.grad.quals;
  const gpa = game.school.gpa ?? SCHOOL.admission.medianGpa;
  const chance = dials.base + dials.perSkillPoint * (game.player.skill - dials.referenceSkill) + dials.perGpaPoint * (gpa - SCHOOL.admission.medianGpa) + (studied ? dials.studyBonus : 0);
  return clamp(chance, dials.floor, dials.cap);
}

/**
 * Sit the qualifying exam. A pass makes a PhD candidate; a second fail
 * ends the PhD at the end of the year, with the master's earned on the way.
 *
 * Returns:
 *   true when passed
 */
export function sitQualifyingExam(game, random, studied) {
  const school = game.school;
  if (random.chance(qualsChance(game, studied))) {
    school.qualsPassed = true;
    record(game, 'qualsPassed', {});
    return true;
  }
  school.qualsFailed += 1;
  if (school.qualsFailed >= SCHOOL.grad.quals.attempts) {
    school.masteredOut = true;
    record(game, 'masteredOut', {});
  }
  return false;
}

/** The plan a grad student starts a year on: coursework first, research after. */
export function gradPlan(game) {
  const coursework = yearOfStudy(game) <= SCHOOL.grad.gradedYears[game.school.level];
  return SCHOOL.grad.plans[coursework ? 'coursework' : 'research'];
}

/**
 * Start grad school after a degree: the same department and professors, a
 * new cohort of classmates, the terms counted from the start again, and a
 * PhD student placed in a lab (the advisor's, unless they already have one).
 */
export function enterGradSchool(game, level) {
  const school = game.school;
  record(game, 'graduated', { level: school.level, gpa: school.gpa, choice: level, people: departmentMemory(school) });
  school.degrees.push(degreeRecord(school));
  Object.assign(school, { level, ...freshDegreeState() });
  school.people = [...faculty(game), ...createClassmates(game.random, game.player)];
  if (level === 'phd' && !school.lab) joinLab(game, school.people.find((person) => person.role === 'advisor'));
  game.termDays = termOf(game).days;
  game.player.plan = { ...game.player.plan, ...gradPlan(game) };
}

// ── Leaving school: the record and the first offers ────────────────────

/** The fields a graduate can enter in the workforce: every industry but academia, which needs a PhD. */
export function workforceFields() {
  return Object.keys(INDUSTRIES).filter((id) => id !== 'academia');
}

/** The field a graduate starts in unless they choose: the one picked at the start, else the major's. */
export function defaultField(game) {
  const fields = workforceFields();
  if (fields.includes(game.industry.id)) return game.industry.id;
  return majorOf(game).industries.find((id) => fields.includes(id)) ?? 'tech';
}

/**
 * What the student does when the degree ends, set by the graduation card or
 * the screens: { path: 'workforce' | 'academia' | 'grad', industryId, level, startTier }.
 */
export function chooseNextStep(game, next) {
  if (next.path === 'academia' && game.school.level !== 'phd') throw new Error('Only a PhD leads to academia.');
  // The offers are made when the choice is: the last summer does not change them.
  const field = next.path === 'academia' ? 'academia' : next.path === 'workforce' ? fieldFor(game, next.industryId) : null;
  game.school.next = field ? { ...next, industryId: field, offers: next.offers ?? offeredTiers(field, recordOf(game.school)) } : next;
}

function fieldFor(game, industryId) {
  return workforceFields().includes(industryId) ? industryId : defaultField(game);
}

function departmentMemory(school) {
  return school.people.map((person) => ({ name: person.name, role: person.role, relationship: Math.round(person.relationship) }));
}

function degreeRecord(school) {
  return { level: school.level, gpa: school.gpa, semesters: school.semesters, papers: school.papers };
}

/** The record employers see at the door: grades, internships, papers, the network, the job hunt. */
export function recordOf(school, expelled = false) {
  const people = school.people;
  const network = people.length ? people.reduce((sum, person) => sum + person.relationship, 0) / people.length : 0;
  return {
    level: school.level, majorId: school.majorId, gpa: school.gpa, semesters: school.semesters,
    expelled, internships: school.internships, papers: school.papers, clubs: school.clubs.length,
    network: Math.round(network), jobHunt: school.jobHunt ?? null,
  };
}

/** How far a record sits from the median graduate's, in offer steps' worth of points. */
export function recordScore(record) {
  const dials = SCHOOL.offers;
  const median = dials.medianRecord;
  return dials.perGpaPoint * ((record.gpa ?? median.gpa) - median.gpa)
    + dials.perInternship * (record.internships - median.internships)
    + dials.perPaper * (record.papers - median.papers)
    + dials.perNetworkPoint * (record.network - median.network)
    + (record.jobHunt === 'prepared' ? dials.preparedBonus : 0);
}

/** An industry's employer tiers, best-paying first. */
function tiersByPay(industryId) {
  return Object.keys(TIER_MIX[industryId] ?? TIER_MIX.tech).sort((a, b) => COMPANY_TIERS[b].pay - COMPANY_TIERS[a].pay);
}

/** The employer tier a dropout can get: the industry's lowest-paying. */
export function lowestTier(industryId) {
  const tiers = tiersByPay(industryId);
  return tiers[tiers.length - 1];
}

/**
 * The employer tiers on offer to a graduate with this record (a direct
 * start is the median record). A strong record adds the best-paying tier, a
 * weak one loses the next one too, and an expulsion leaves only the lowest.
 */
export function offeredTiers(industryId, record = SCHOOL.offers.medianRecord) {
  const tiers = tiersByPay(industryId);
  if (record.expelled) return [tiers[tiers.length - 1]];
  const score = recordScore(record);
  // Dismissed from grad school: the degree held still counts, but the record reads weak.
  const weak = record.dismissed || score <= SCHOOL.offers.weakScore;
  const skipped = weak ? 2 : score >= SCHOOL.offers.strongScore ? 0 : 1;
  return tiers.slice(Math.min(skipped, tiers.length - 1));
}

/** One of the offered tiers: the one asked for if it is on offer, else drawn by the industry's mix. */
export function pickOfferedTier(random, industryId, offered, wanted = null) {
  if (wanted && offered.includes(wanted)) return wanted;
  const mix = TIER_MIX[industryId] ?? TIER_MIX.tech;
  return random.weighted(offered, (tier) => mix[tier] ?? 1);
}

/**
 * After a term: an expulsion hands off at once, as a dropout at the lowest
 * tier, and the expulsion card follows in the first quarter of work. A
 * finished degree goes where the graduation card sent it: grad school, the
 * workforce, or (after a PhD) academia.
 */
export function leaveSchoolIfDone(game, report) {
  const school = game.school;
  if (!school) return;
  if (school.expelled && school.degrees.length) {
    leaveWithDegreeHeld(game, 'dismissed');
    return;
  }
  if (school.expelled) {
    graduate(game, 'dropout', { industryId: defaultField(game), provisional: true });
    game.flags.scheduled.push({ id: 'expelled', quarter: game.quarterIndex, data: {} });
    return;
  }
  // Mastering out: the PhD ends with the academic year, and a master's in hand.
  if (school.masteredOut && school.termsDone % SCHOOL.terms.length === 0) {
    report.graduated = true;
    school.level = 'master';
    graduate(game, 'workforce', { industryId: defaultField(game) });
    return;
  }
  if (!degreeComplete(game)) return;
  report.graduated = true;
  const next = school.next ?? { path: 'workforce' };
  if (next.path === 'grad') enterGradSchool(game, next.level);
  else graduate(game, next.path, next);
}

/**
 * A grad student dismissed leaves as a graduate of the highest degree they
 * completed, with a weak record: the degree counts, the dismissal shows.
 */
function leaveWithDegreeHeld(game, choice) {
  const school = game.school;
  const held = school.degrees[school.degrees.length - 1];
  const field = defaultField(game);
  const schoolRecord = { ...recordOf(school), level: held.level, gpa: held.gpa, semesters: held.semesters, dismissed: true };
  const offers = offeredTiers(field, schoolRecord);
  record(game, 'dismissed', { level: school.level, degree: held.level, gpa: school.gpa, people: departmentMemory(school) });
  handOff(game, { ...schoolRecord, degrees: [...school.degrees], choice, industryId: field, offers }, field, pickOfferedTier(game.random, field, offers, game.startTier));
}

function handOff(game, schoolRecord, field, startTier, provisional = false) {
  game.schoolRecord = schoolRecord;
  game.school = null;
  game.player.readiness = 0;
  startCareerStage(game, { industryId: field, startTier, provisional });
}

/**
 * Leave school for work. 'workforce' starts the career at this age in the
 * chosen field, keeping the person (stats, health, savings and debt, family,
 * journal, calendar); 'academia' (after a PhD) starts as a postdoc;
 * 'dropout' follows an expulsion. The record picks the employer tiers on
 * offer, once; the department stays only as a memory in the journal.
 *
 * Args:
 *   game: a game in the school stage
 *   choice: 'workforce', 'academia' or 'dropout'
 *   options: { industryId, startTier } — the field, and the tier wanted if it is on offer
 */
export function graduate(game, choice = 'workforce', { industryId = null, startTier = null, offers: frozen = null, provisional = false } = {}) {
  const school = game.school;
  if (choice === 'academia' && school.level !== 'phd') throw new Error('Only a PhD leads to academia.');
  const field = choice === 'academia' ? 'academia' : fieldFor(game, industryId);
  const schoolRecord = recordOf(school, choice === 'dropout');
  // Offers frozen when the graduation card was answered stand; otherwise they are made now.
  const offers = frozen ?? offeredTiers(field, schoolRecord);
  const degrees = choice === 'dropout' ? [...school.degrees] : [...school.degrees, degreeRecord(school)];
  record(game, choice === 'dropout' ? 'expelled' : 'graduated', { level: school.level, gpa: school.gpa, choice, people: departmentMemory(school) });
  handOff(game, { ...schoolRecord, degrees, choice, industryId: field, offers }, field, pickOfferedTier(game.random, field, offers, startTier ?? game.startTier), provisional);
}

/**
 * After an expulsion, the dropout settles the first job: the one on offer,
 * or the lowest tier in another field. The journal records it only now.
 */
export function settleFirstJob(game, industryId) {
  if (industryId === game.industry.id) {
    recordCareerStart(game);
    return;
  }
  game.schoolRecord = { ...game.schoolRecord, industryId, offers: [lowestTier(industryId)] };
  startCareerStage(game, { industryId, startTier: lowestTier(industryId) });
}
