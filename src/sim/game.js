// A whole career: the turn structure, money, the job market and the end.
// One turn is a quarter of 60 workdays. The player sets a plan, the days
// tick for everyone at once, and the quarter closes with reviews,
// departures, promotions and pay.

import {
  TIME, MONEY, JOBS, HEALTH, MOTIVATION, READINESS, RELATIONSHIP, EVENTS as EVENT_DIALS,
  INDUSTRIES, INDUSTRY_STATS, CHARACTERS, ORG, PROJECTS, FMLA, HOLIDAY, FIRE, COMPANY_TIERS, TIER_SHIFT, TIER_MIX, JOBLESS, AGING, BANDWIDTH, SOCIAL, FAMILY, ERA, SCHOOL } from '../config.js';
import { createRandom } from './random.js';
import {
  createAgent, stepDay, clamp, clampVitals, healthTarget, motivationTarget, blowResilience, strainAgeFactor, defaultPlan, payInBand, projectFor, projectSpec, defaultTrack, utilizationOf, RATING_LABELS,
  CORE, CITIZENSHIP, POLITICS, RECOVERY,
} from './agent.js';
import {
  createOrganization, hirePeer, choosePeerPlan, resolveProject, quarterPerformance, rateLevels,
  applyReviewRules, applyTenureReviews, rollDepartures, fillVacancies, decayUnusedReadiness,
  updateAlignment, runLayoffs, ageAgents, startQuarterFor, employedAgents, agentsAtLevel, performingAtLevel, reviewPay, payTarget,
  pickTier, tieredIndustry, companyNameFor, growOrganization, retierOrganization,
} from './org.js';
import { drawEvent, drawLifeEvent, eventById, offerEvent, fireEvent, trackEvent, retireEvent } from './events.js';
import { record } from './story.js';
import { validAdjustments, applyAdjustments } from './adjust.js';
import { clampBirthYear, industryForEra, startYearOf, sirQuarter, worldSirQuarter, sirWave, sirLayoffDue, sirLayoffShare, calendarYear } from './era.js';
import {
  closeLifeQuarter, lifeMoodTerms, childCostPerYear, partnerTakeHome, partnerCostPerYear, afterDivorce,
} from './family.js';
import { rollMisfortunes, illnessHealthCost } from './misfortune.js';
import { createSchool, beginTerm, schoolDay, closeTerm, leaveSchoolIfDone, studentContext, termOf, openingSchoolCard } from './school.js';

export const MARKET_STATES = ['boom', 'normal', 'recession'];
const MARKET_TRANSITIONS = {
  normal: { recession: 0.04, boom: 0.05 },
  boom: { normal: 0.15 },
  recession: { normal: 0.2 },
};

/**
 * Start a game: at university ('school') or straight into the career ('career').
 *
 * Args:
 *   options: { seed, characterId, industryId, playerName, startStage, majorId, ... }
 *
 * Returns:
 *   the game state, in the plan phase of the first quarter or term
 */
export function createGame({ startStage = 'career', majorId = undefined, ...options } = {}) {
  const game = createPerson(options, startStage);
  if (startStage === 'school') createSchool(game, { majorId });
  else startCareerStage(game);
  beginQuarter(game);
  return game;
}

/** The person and the life around them, before either stage begins. */
function createPerson({ seed = Date.now() % 1e9, characterId = 'simon', industryId = 'tech', playerName = null, tierLock = null, startTier = null, faceStyle = null, misfortune = true, adjust = null, birthYear = ERA.defaultBirthYear } = {}, startStage) {
  const random = createRandom(seed);
  const character = CHARACTERS.find((entry) => entry.id === characterId) ?? CHARACTERS[0];
  const born = clampBirthYear(birthYear);
  // Pay is in the money of the year the career starts (see era.js).
  const industry = industryForEra(INDUSTRIES[industryId] ?? INDUSTRIES.tech, born);
  // Small, paid-for tweaks chosen on the character screen (see adjust.js).
  const steps = adjust && validAdjustments(adjust) ? adjust : {};
  const adjusted = applyAdjustments(character, steps);
  const player = createAgent({
    name: playerName || character.name,
    isPlayer: true,
    mbti: character.mbti,
    iq: adjusted.iq,
    pol: adjusted.pol,
    traits: adjusted.traits,
    look: faceStyle ? { ...character.look, faceStyle } : character.look,
    characterId: character.id,
    level: 0,
    salary: industry.salaries[0],
    health: 95,
    motivation: 75,
    relationship: 0,
    personality: { ambition: 0.7, selfPreservation: 0.5, loyaltyRisk: 0.3 },
  });
  player.plan = defaultPlan();
  const game = {
    seed,
    random,
    industry,
    character,
    quarterIndex: 0,
    day: 0,
    phase: 'plan',
    player,
    org: null,
    employment: { employed: true, unemployedQuarters: 0, benefitQuartersLeft: 0, lastTakeHome: 0, firedFor: null },
    savings: MONEY.startSavings,
    homeEquity: 0,
    dependents: 0,
    married: false,
    // The life outside the office (see family.js): the circle of friends, a
    // partner and the marriage with them, the children, a past partner.
    adjust: steps,
    birthYear: born,
    startYear: startYearOf(born, startStage === 'school' ? SCHOOL.startAge : TIME.startAge),
    // 'school' or 'career'; turns since the stage began; the days the current turn runs.
    stage: startStage,
    stageQuarter: 0,
    termDays: TIME.daysPerQuarter,
    school: null,
    // Set when the Super Intelligence Revolution reaches the field: { quarter, year };
    // worldSir when a student met it at university, before choosing a field.
    sir: null,
    worldSir: null,
    social: SOCIAL.start,
    partner: null,
    family: null,
    children: [],
    exPartner: null,
    lifetimeEarnings: 0,
    yearIncome: 0,
    lastYearIncome: 0,
    market: 'normal',
    flags: { noMisfortune: !misfortune, scheduled: [], outputModifier: 1, pivotQuarters: 0, minHours: 0, layoffAt: null, mentor: null, revealed: [] },
    eventQueue: [],
    currentEvent: null,
    log: [],
    history: [],
    outcome: null,
    peakLevel: 0,
    promotions: 0,
    lastReport: null,
    weekDeltas: { health: 0, motivation: 0 },
    fmla: { daysLeft: 0, lastStartQuarter: null },
    holiday: { daysLeft: 0, unpaidLeft: 0, usedThisYear: 0, year: 0 },
    fireAskedQuarter: null,
    lifeEventDays: [],
    journal: [],
    vitalsLog: [],
    eventLast: {},
    // When set, every employer is this tier (for the per-tier report).
    tierLock,
    // The kind of employer the career opened at, when the player chose one.
    startTier: startTier && TIER_MIX[industry.id]?.[startTier] ? startTier : null,
    equity: null,
  };
  return game;
}

/**
 * Open the career: the employer, the first job, at the player's age now.
 * A school graduate keeps everything they bring; options can name the
 * industry and employer tier chosen at graduation.
 */
export function startCareerStage(game, { industryId = null, startTier = undefined } = {}) {
  const player = game.player;
  if (industryId) game.industry = industryForEra(INDUSTRIES[industryId] ?? INDUSTRIES.tech, game.birthYear);
  if (startTier !== undefined) game.startTier = startTier && TIER_MIX[game.industry.id]?.[startTier] ? startTier : null;
  const industry = game.industry;
  const fromSchool = Boolean(game.schoolRecord);
  if (game.stage === 'school') {
    game.stage = 'career';
    game.stageQuarter = 0;
    game.termDays = TIME.daysPerQuarter;
    player.plan = defaultPlan();
  }
  if (fromSchool) alignRevolutionWithField(game);
  player.plan.project = projectFor(industry, 'safe').id;
  // A graduate's new colleagues are as much older as the graduate is (a postdoc at 27, not 22).
  const ageOffset = fromSchool ? Math.max(0, player.age - TIME.startAge) : 0;
  joinOrganization(game, createOrganization(game.random, industry, { tier: game.tierLock ?? game.startTier, ageOffset }), 0);
  // A new graduate starts at the bottom of this employer's band.
  player.salary = game.org.industry.salaries[0];
}

// ── Employment ─────────────────────────────────────────────────────────

/** Put the player into an organisation at a level, displacing one peer. */
export function joinOrganization(game, org, level) {
  const player = game.player;
  const seated = agentsAtLevel(org, level);
  if (seated.length > 0) {
    const displaced = game.random.pick(seated);
    org.agents = org.agents.filter((agent) => agent !== displaced);
  }
  if (player.level !== level) player.quartersInGrade = 0;
  player.level = level;
  player.quartersAtLevel = 0;
  player.departed = null;
  player.pip = { active: false, quarters: 0 };
  player.teamId = game.random.int(0, 8);
  player.tenured = Boolean(game.industry.tenureFromLevel !== null && level >= game.industry.tenureFromLevel);
  player.salary = payInBand(org.industry, level, player.salary);
  player.periodSum = 0;
  player.periodCount = 0;
  // A startup pays partly in equity, worth something only if it sells.
  game.equity = org.tier === 'startup' ? { company: org.companyName } : null;
  if (game.industry.trackFromLevel && level > game.industry.trackFromLevel && !player.track) player.track = defaultTrack(player);
  for (const peer of org.agents) peer.relationship = Math.round(game.random.normal(0, 10));
  org.agents.push(player);
  game.org = org;
  if (game.journal) record(game, 'joined', { company: org.companyName, title: game.industry.titles[level], tier: org.tier });
  game.employment.employed = true;
  game.employment.unemployedQuarters = 0;
  game.flags.revealed = [];
  player.informants = 0;
  pickManager(game);
}

function pickManager(game) {
  const org = game.org;
  const above = agentsAtLevel(org, game.player.level + 1);
  const sameTeam = above.filter((agent) => agent.teamId === game.player.teamId);
  const manager = sameTeam[0] ?? above[0] ?? null;
  org.managerId = manager ? manager.id : null;
}

export function managerOf(game) {
  if (!game.org) return null;
  return game.org.agents.find((agent) => agent.id === game.org.managerId && !agent.departed) ?? null;
}

function loseJob(game, reason) {
  const player = game.player;
  const employment = game.employment;
  record(game, 'lostJob', { reason, company: game.org.companyName, title: titleOf(game, player.level) });
  player.departed = reason;
  game.org.agents = game.org.agents.filter((agent) => agent !== player);
  game.lastOrg = game.org;
  game.org = null;
  employment.employed = false;
  employment.unemployedQuarters = 0;
  employment.firedFor = reason;
  game.flags.cobraDecided = false;
  game.flags.cobra = false;
  game.fmla.daysLeft = 0;
  employment.benefitQuartersLeft = reason === 'quit' ? 0 : MONEY.benefitQuarters;
  employment.lastLevel = player.level;
  player.pip = { active: false, quarters: 0 };
  player.readiness *= 0.5;
  if (reason === 'laid off' || reason === 'counselled out') {
    const severance = player.salary / 4 * MONEY.severanceQuarters;
    game.savings += severance;
    log(game, `Severance: ${formatMoney(severance)}.`);
  }
  const hit = reason === 'laid off' ? MOTIVATION.laidOffHit : reason === 'quit' ? 0 : MOTIVATION.firedHit;
  const felt = hit * blowResilience(player.age);
  player.motivation -= felt;
  noteVitals(game, `Lost the job (${reason})`, 0, -felt);
}

/** What the player's body and mood run under today: the job, the strain of a long search, age. */
function dayContext(game, employed) {
  const context = {
    industry: game.industry,
    employed,
    outputModifier: game.flags.outputModifier,
    moodModifier: game.flags.moodModifier ?? 0,
    ageSensitivity: ageSensitivityOf(game),
    lifeTerms: lifeMoodTerms(game),
    illness: illnessHealthCost(game),
  };
  if (game.stage === 'school') return studentContext(game, context);
  if (!employed) {
    const quartersOut = game.employment.unemployedQuarters;
    context.unemployedMood = Math.min(JOBLESS.moodCap, JOBLESS.moodBase + JOBLESS.moodPerQuarter * quartersOut);
    context.joblessStress = Math.min(JOBLESS.stressCap, JOBLESS.stressPerQuarter * quartersOut);
  }
  return context;
}

/**
 * Remember what an event did to the bars, for the vitals popup. Small
 * changes are not worth a line.
 */
export function noteVitals(game, label, healthChange, motivationChange) {
  if (Math.abs(healthChange) < 1 && Math.abs(motivationChange) < 1) return;
  game.vitalsLog.push({
    quarter: game.quarterIndex, age: game.player.age, label, health: Math.round(healthChange), motivation: Math.round(motivationChange),
  });
  if (game.vitalsLog.length > 40) game.vitalsLog.shift();
}

/** The rules the player's body and mood run under right now: the employer's age sensitivity. */
export function ageSensitivityOf(game) {
  return (game.org?.industry ?? game.industry).ageSensitivity ?? 1;
}

/**
 * Everything the vitals popup shows: each bar's value, where it is headed
 * and why, how age changes the picture, and the events that moved them.
 */
export function vitalsBreakdown(game) {
  const player = game.player;
  const sensitivity = ageSensitivityOf(game);
  const employed = game.employment.employed;
  const context = dayContext(game, employed);
  const healthTerms = [];
  const motivationTerms = [];
  const healthAim = healthTarget(player, context, healthTerms);
  const motivationAim = motivationTarget(player, context, motivationTerms);
  const youngPlayer = { ...player, age: AGING.from };
  const healthYoung = healthTarget(youngPlayer, { ...context, ageSensitivity: 0 });
  const motivationYoung = motivationTarget(youngPlayer, { ...context, ageSensitivity: 0 });
  return {
    age: player.age,
    sensitivity,
    health: { value: player.health, target: healthAim, terms: healthTerms, ageCost: healthYoung - healthAim },
    motivation: { value: player.motivation, target: motivationAim, terms: motivationTerms, ageCost: motivationYoung - motivationAim },
    resilience: blowResilience(player.age),
    strainFactor: strainAgeFactor(player, sensitivity),
    // Hours at which the health target stays at 80: how long a day this body can sustain.
    comfortableHours: comfortableHours(player, context),
    log: game.vitalsLog.slice(-8).reverse(),
  };
}

/** The longest day that still leaves the health target at 80 or better. */
export function comfortableHours(agent, context) {
  let best = BANDWIDTH.standardHours;
  for (let hours = BANDWIDTH.standardHours; hours <= BANDWIDTH.maxHours; hours += 0.5) {
    const trial = { ...agent, plan: { ...agent.plan, hours } };
    if (healthTarget(trial, context) >= 80) best = hours;
  }
  return best;
}

/** The player resigns. Without an offer in hand this starts unemployment. */
export function quitJob(game) {
  if (!game.employment.employed) return;
  log(game, 'You resign. The badge stops working on Monday.');
  loseJob(game, 'quit');
}

/** Take a job at a new company. */
export function acceptOffer(game, offer) {
  if (!game.employment.employed) record(game, 'rehired', { quartersOut: game.employment.unemployedQuarters });
  if (game.org) {
    game.org.agents = game.org.agents.filter((agent) => agent !== game.player);
  }
  const org = createOrganization(game.random, game.industry, { tier: offer.tier });
  org.companyName = offer.company;
  game.player.salary = offer.salary;
  game.player.readiness *= 0.3;
  game.player.alignment = 1;
  joinOrganization(game, org, offer.level);
  log(game, `You start at ${offer.company} as ${titleOf(game, offer.level)}.`);
}

/** A level's title, in the player's track once past the fork. */
export function titleOf(game, level, track = game.player?.track) {
  const industry = game.industry;
  const index = clamp(level, 0, industry.titles.length - 1);
  if (track === 'expert' && industry.trackFromLevel !== undefined && index > industry.trackFromLevel) {
    return industry.expertTitles[index - industry.trackFromLevel - 1] ?? industry.titles[index];
  }
  return industry.titles[index];
}

/** Choose the management or the expert track. */
export function chooseTrack(game, track) {
  game.player.track = track;
  record(game, 'track', { track });
}

// ── Turn structure ─────────────────────────────────────────────────────

/** Open a quarter: peers plan, events are drawn, accumulators reset. */
export function beginQuarter(game) {
  if (game.outcome) return;
  game.phase = 'plan';
  game.day = 0;
  const random = game.random;
  const player = game.player;
  startQuarterFor(player);
  const inSchool = game.stage === 'school';
  if (inSchool) beginTerm(game);
  const opening = inSchool ? openingSchoolCard(game) : null;
  if (opening) game.eventQueue.push({ event: eventById(opening), data: {} });
  if (game.org) {
    const pressure = game.flags.layoffAt !== null ? 0.3 : 0;
    for (const agent of employedAgents(game.org)) {
      if (agent === player) continue;
      startQuarterFor(agent);
      choosePeerPlan(agent, game.industry, random, pressure);
      agent.quarter.projectId = agent.plan.project;
    }
  }
  const due = game.flags.scheduled.filter((entry) => entry.quarter <= game.quarterIndex);
  game.flags.scheduled = game.flags.scheduled.filter((entry) => entry.quarter > game.quarterIndex);
  for (const entry of due) {
    const event = eventById(entry.id);
    if (inSchool ? event?.scope === 'work' : event?.scope === 'school') continue;
    if (event && (!event.eligible || event.eligible(game, entry.data))) game.eventQueue.push({ event, data: entry.data });
  }
  if (game.pendingOffer && !inSchool) {
    game.eventQueue.push({ event: offerEvent(), data: game.pendingOffer });
    game.pendingOffer = null;
  }
  if (game.employment.employed && !game.player.track && game.player.level === game.industry.trackFromLevel
    && game.player.readiness >= 50 && !game.eventQueue.some((entry) => entry.event.id === 'trackChoice')) {
    game.eventQueue.unshift({ event: trackEvent(), data: {} });
  }
  if (inSchool) meetRevolutionAtSchool(game);
  else reachRevolution(game);
  // At fifty, an ordinary retirement is offered once; saying no carries on to sixty.
  if (!game.flags.retireAsked && game.player.age >= TIME.earlyRetirementAge && game.player.age < TIME.retirementAge) {
    game.flags.retireAsked = true;
    game.eventQueue.unshift({ event: retireEvent(), data: {} });
  }
  if (!inSchool && fireReady(game)) {
    game.fireAskedQuarter = game.quarterIndex;
    game.eventQueue.unshift({ event: fireEvent(), data: { number: fireNumber(game) } });
  }
  // The first quarter is quiet: a new hire gets to find their desk first.
  // Out of work, the quarter opens with the job hunt instead of the office.
  const chance = inSchool ? termOf(game).eventChance : game.employment.employed ? EVENT_DIALS.chancePerQuarter : EVENT_DIALS.joblessChancePerQuarter;
  if (game.stageQuarter > 0 && random.chance(chance)) {
    const drawn = drawEvent(game, random);
    if (drawn) {
      const data = drawn.onDraw ? drawn.onDraw(game, random) ?? {} : {};
      game.eventQueue.push({ event: drawn, data });
    }
  }
  // Misfortune is rolled against age, so it can come in any quarter, work or not.
  for (const rolled of rollMisfortunes(game)) {
    const event = eventById(rolled.id);
    if (event) game.eventQueue.push({ event, data: rolled.data });
  }
  game.lifeEventDays = [];
  const lastLifeDay = Math.min(EVENT_DIALS.lastLifeDay, game.termDays - EVENT_DIALS.firstLifeDay);
  const lifeChance = inSchool ? termOf(game).lifeEventChance : EVENT_DIALS.lifeEventChance;
  if (game.stageQuarter > 0 && random.chance(lifeChance)) {
    game.lifeEventDays.push(random.int(EVENT_DIALS.firstLifeDay, lastLifeDay));
    if (random.chance(EVENT_DIALS.secondLifeEventChance)) game.lifeEventDays.push(random.int(EVENT_DIALS.firstLifeDay, lastLifeDay));
  }
  nextEvent(game);
}

// ── The Super Intelligence Revolution ─────────────────────────────────

function revolutionShock(game, year) {
  game.market = 'boom';
  if (game.savings > 0) game.savings *= 1 + ERA.savingsJump;
  record(game, 'sir', { year });
}

/** At university it comes with the first field it reaches: the market and the news, no field yet. */
function meetRevolutionAtSchool(game) {
  if (game.worldSir || game.quarterIndex < worldSirQuarter(game)) return;
  game.worldSir = { quarter: game.quarterIndex, year: calendarYear(game) };
  revolutionShock(game, game.worldSir.year);
  game.eventQueue.unshift({ event: eventById('superIntelligenceSchool'), data: { year: game.worldSir.year } });
}

/**
 * The revolution reaches the career's field: once, at its year (or two
 * quarters in for a late starter). Met already at university, the market
 * shock is not repeated.
 */
function reachRevolution(game) {
  if (game.sir || game.quarterIndex < sirQuarter(game)) return;
  game.sir = { quarter: game.quarterIndex, year: calendarYear(game) };
  if (game.worldSir) record(game, 'sirField', { year: game.sir.year });
  else revolutionShock(game, game.sir.year);
  game.eventQueue.unshift({ event: eventById('superIntelligence'), data: { year: game.sir.year } });
}

/** A graduate's field may have met the revolution while they studied: it dates from its year, with no card. */
function alignRevolutionWithField(game) {
  const quarter = sirQuarter(game);
  game.sir = null;
  if (game.quarterIndex <= quarter) return;
  game.sir = { quarter, year: calendarYear(game, quarter) };
  record(game, 'sirField', { year: game.sir.year, age: game.player.age - (game.quarterIndex - quarter) / 4 });
}

// ── FIRE ───────────────────────────────────────────────────────────────

/** Net worth that covers this many years of today's spending: the 4% rule. */
export function fireNumber(game) {
  const yearsEarly = Math.max(0, FIRE.fullRuleAge - game.player.age);
  return quarterlyExpenses(game) * 4 * FIRE.retiredSpendingShare * (FIRE.yearsOfSpending + FIRE.extraYearsPerYearEarly * yearsEarly);
}

/**
 * Where the player stands against their FIRE number, and when, at the pace
 * of the last two years, they would reach it (null when they are not on a
 * pace to by 70).
 */
export function fireProgress(game) {
  const number = fireNumber(game);
  const worth = netWorth(game);
  const history = game.history;
  const past = history[Math.max(0, history.length - 9)];
  const years = past ? (game.player.age - past.age) : 0;
  const annualGain = years > 0.5 ? (worth - past.netWorth) / years : 0;
  let projectedAge = null;
  if (worth >= number) projectedAge = game.player.age;
  else if (annualGain > 0) {
    const age = game.player.age + (number - worth) / annualGain;
    if (age <= 70) projectedAge = age;
  }
  return { number, worth, share: number > 0 ? Math.min(1, Math.max(0, worth / number)) : 0, annualGain, projectedAge };
}

/** Financially independent, old enough, and not asked recently. */
export function fireReady(game) {
  const age = game.player.age;
  const asked = game.fireAskedQuarter;
  return age >= FIRE.minimumAge && age < TIME.retirementAge - 1
    && netWorth(game) >= fireNumber(game)
    && (asked === null || asked === undefined || game.quarterIndex - asked >= FIRE.askEveryQuarters);
}

/** An ordinary retirement, taken at the offer at fifty. */
export function retireNow(game) {
  record(game, 'retiredEarly');
  endGame(game, 'retired');
  game.outcome.early = true;
}

/** Retire early, on your own terms. */
export function retireEarly(game) {
  record(game, 'fire');
  endGame(game, 'fire');
}

// ── Holidays ───────────────────────────────────────────────────────────

/**
 * Whether a holiday can start now, and what it would cost.
 *
 * Returns:
 *   { allowed, reason, paidLeft }
 */
export function holidayStatus(game) {
  const year = Math.floor(game.quarterIndex / 4);
  const used = game.holiday.year === year ? game.holiday.usedThisYear : 0;
  const paidLeft = Math.max(0, HOLIDAY.ptoDaysPerYear - used);
  if (game.holiday.daysLeft > 0) return { allowed: false, reason: `On holiday: ${game.holiday.daysLeft} days left.`, paidLeft };
  if (game.fmla.daysLeft > 0) return { allowed: false, reason: 'You are already on FMLA leave.', paidLeft };
  if (game.stage === 'school') return { allowed: true, reason: 'Between classes: a trip costs money, and the coursework waits for you.', paidLeft: 0 };
  if (!game.employment.employed) return { allowed: true, reason: 'Between jobs: a trip costs money and pauses the search a little.', paidLeft: 0 };
  return { allowed: true, reason: `${paidLeft} paid days left this year; anything past that is unpaid.`, paidLeft };
}

/** Go away for a while: recovery with a price. Returns the message. */
export function takeHoliday(game, days) {
  const status = holidayStatus(game);
  if (!status.allowed) return status.reason;
  const year = Math.floor(game.quarterIndex / 4);
  if (game.holiday.year !== year) {
    game.holiday.year = year;
    game.holiday.usedThisYear = 0;
  }
  const unpaid = game.employment.employed ? Math.max(0, days - status.paidLeft) : 0;
  game.holiday.daysLeft = days;
  game.holiday.unpaidLeft = unpaid;
  game.holiday.usedThisYear += days;
  const cost = days * HOLIDAY.costPerDay;
  game.savings -= cost;
  const weeksPastTwo = Math.max(0, days - 10) / 5;
  if (game.employment.employed) game.player.alignment -= HOLIDAY.alignmentCostPerWeekPastTwo * weeksPastTwo;
  if (!game.employment.employed && game.stage !== 'school') game.flags.searchBoost = (game.flags.searchBoost ?? 0) - 0.02 * days / 5;
  record(game, 'holiday', { days });
  log(game, `You take ${days} days off.`);
  return `${days} days away${unpaid ? `, ${unpaid} of them unpaid` : ''}. Travel: ${formatMoney(cost)}. The laptop stays home.`;
}

// ── FMLA ───────────────────────────────────────────────────────────────

/**
 * Whether the player can take FMLA leave now, and if not, why not.
 *
 * Returns:
 *   { eligible, reason, daysLeft }
 */
export function fmlaStatus(game) {
  const fmla = game.fmla;
  if (fmla.daysLeft > 0) return { eligible: false, reason: `On leave: ${fmla.daysLeft} days left.`, daysLeft: fmla.daysLeft };
  if (game.holiday.daysLeft > 0) return { eligible: false, reason: 'You are on holiday.' };
  if (game.stage === 'school') return { eligible: false, reason: 'FMLA protects a job. Students take a holiday instead.' };
  if (!game.employment.employed) return { eligible: false, reason: 'FMLA protects a job you have. You are between jobs.' };
  if (game.player.quartersEmployed < FMLA.eligibleAfterQuarters) {
    const quarters = FMLA.eligibleAfterQuarters - game.player.quartersEmployed;
    return { eligible: false, reason: `Eligible after a year with your employer: ${quarters} more quarter${quarters === 1 ? '' : 's'}.` };
  }
  if (fmla.lastStartQuarter !== null && game.quarterIndex - fmla.lastStartQuarter < FMLA.cooldownQuarters) {
    return { eligible: false, reason: 'FMLA allows twelve weeks in any twelve months; yours are used.' };
  }
  return { eligible: true, reason: 'Twelve weeks off, unpaid, with your job protected: no rating, no PIP, no layoff.' };
}

/** Whether the player can step away for a new baby now. */
export function parentalLeaveStatus(game) {
  if (!game.employment.employed) return { eligible: false, reason: 'No job to take leave from.' };
  if (game.fmla.daysLeft > 0 || game.holiday.daysLeft > 0) return { eligible: false, reason: 'Already on leave.' };
  return { eligible: true, reason: 'Unpaid and job-protected.' };
}

/**
 * Maternity or paternity leave: the same job-protected, unpaid leave as FMLA
 * (no rating, no PIP), twelve weeks for the carrying parent and six for the
 * other (see FAMILY.leaveDays).
 */
export function startParentalLeave(game) {
  const days = FAMILY.leaveDays[game.character?.gender] ?? FAMILY.leaveDays.male;
  game.fmla.daysLeft = days;
  game.fmla.kind = 'parental';
  game.fmla.lastStartQuarter = game.quarterIndex;
  game.player.pip.active = false;
  record(game, 'parentalLeave', { days });
  log(game, `You start ${Math.round(days / 5)} weeks of ${game.character?.gender === 'female' ? 'maternity' : 'paternity'} leave.`);
  return days;
}

/** Medical leave: the same job-protected, unpaid leave, for a crash or for treatment. */
export function startMedicalLeave(game, days, reason = 'medical') {
  if (!game.employment.employed || game.fmla.daysLeft > 0) return false;
  game.fmla.daysLeft = days;
  game.fmla.kind = reason;
  game.fmla.lastStartQuarter = game.quarterIndex;
  game.player.pip.active = false;
  log(game, `You start ${Math.round(days / 5)} weeks of medical leave.`);
  return true;
}

/** Start twelve weeks of FMLA leave. Returns the status message. */
export function takeFmla(game) {
  const status = fmlaStatus(game);
  if (!status.eligible) return status.reason;
  game.fmla.daysLeft = FMLA.leaveDays;
  game.fmla.lastStartQuarter = game.quarterIndex;
  game.player.pip.active = false;
  record(game, 'fmla');
  log(game, 'You start twelve weeks of FMLA leave.');
  return 'Twelve weeks of FMLA leave start now. The laptop stays closed.';
}

/** Open the next queued card; a school card left over after school is dropped. */
function nextEvent(game) {
  let next = game.eventQueue.shift() ?? null;
  while (next && next.event.scope === 'school' && game.stage !== 'school') next = game.eventQueue.shift() ?? null;
  game.currentEvent = next;
  prepareCurrentEvent(game);
}

/** Work out the current event's text and the choices open right now. */
export function prepareCurrentEvent(game) {
  if (game.currentEvent) {
    const { event, data } = game.currentEvent;
    game.currentEvent.text = typeof event.text === 'function' ? event.text(game, data) : event.text;
    game.currentEvent.choices = (typeof event.choices === 'function' ? event.choices(game, data) : event.choices)
      .filter((choice) => !choice.available || choice.available(game, data));
  }
}

/**
 * Answer the current event.
 *
 * Returns:
 *   the result text of the chosen option
 */
export function chooseEventOption(game, choiceIndex) {
  const current = game.currentEvent;
  if (!current) return null;
  const choice = current.choices[clamp(choiceIndex, 0, current.choices.length - 1)];
  const player = game.player;
  const healthBefore = player.health;
  const motivationBefore = player.motivation;
  const result = choice.apply ? choice.apply(game, current.data, game.random) : null;
  if (result) log(game, result);
  // With age, bad news lands softer: a blow to mood is cut to its resilient share.
  if (player.motivation < motivationBefore) {
    player.motivation = motivationBefore - (motivationBefore - player.motivation) * blowResilience(player.age);
  }
  noteVitals(game, current.event.title, player.health - healthBefore, player.motivation - motivationBefore);
  clampVitals(player);
  game.lastEventResult = { title: current.event.title, choice: choice.label, result };
  nextEvent(game);
  return result;
}

/** Change any part of the player's plan; bandwidth shares are renormalised. */
export function setPlan(game, changes) {
  const plan = game.player.plan;
  Object.assign(plan, changes);
  if (game.flags.lockedProject) plan.project = game.flags.lockedProject;
  if (changes.shares) plan.shares = normaliseShares(changes.shares);
  // An event can hold the hours up, but never against burnout: resting has
  // to stay possible, or burnout would be a sentence rather than a warning.
  const floor = game.player.burnout.active ? 6 : Math.max(6, game.flags.minHours || 0);
  plan.hours = clamp(plan.hours, floor, 16);
  if (changes.project && game.phase === 'plan') game.player.quarter.projectId = changes.project;
}

export function normaliseShares(shares) {
  const cleaned = shares.map((share) => Math.max(0, share));
  const total = cleaned.reduce((sum, share) => sum + share, 0);
  if (total <= 0) return [0.25, 0.25, 0.25, 0.25];
  return cleaned.map((share) => share / total);
}

/**
 * Move one bandwidth bucket to a new share and spread the difference over
 * the other three in proportion, so the four always add to 100%.
 */
export function rebalanceShares(shares, index, newShare) {
  const target = clamp(newShare, 0, 1);
  const others = shares.reduce((sum, share, position) => (position === index ? sum : sum + share), 0);
  const result = shares.slice();
  result[index] = target;
  const remaining = 1 - target;
  for (let position = 0; position < result.length; position += 1) {
    if (position === index) continue;
    result[position] = others > 0 ? shares[position] / others * remaining : remaining / (shares.length - 1);
  }
  return result;
}

export function startRunning(game) {
  if (game.currentEvent || game.outcome) return false;
  game.phase = 'running';
  return true;
}

/**
 * Advance every worker by one day.
 *
 * Returns:
 *   notes for the player from today, and whether the quarter is over
 */
export function runDay(game) {
  if (game.phase !== 'running' || game.currentEvent) return { notes: [], quarterOver: false };
  const random = game.random;
  // Life does not wait for the quarter to end.
  if (game.lifeEventDays.includes(game.day)) {
    game.lifeEventDays = game.lifeEventDays.filter((day) => day !== game.day);
    const drawn = drawLifeEvent(game, random);
    if (drawn) {
      const data = drawn.onDraw ? drawn.onDraw(game, random) ?? {} : {};
      game.currentEvent = { event: drawn, data };
      prepareCurrentEvent(game);
      return { notes: [{ kind: 'event', text: drawn.title }], quarterOver: false };
    }
  }
  const employed = game.employment.employed;
  const player = game.player;
  const healthBefore = player.health;
  const motivationBefore = player.motivation;
  const onFmla = employed && game.fmla.daysLeft > 0;
  const onHoliday = game.holiday.daysLeft > 0;
  const onLeave = onFmla || onHoliday;
  const context = { ...dayContext(game, employed), random, onLeave };
  context.leaveBoost = onFmla ? FMLA.recoveryBoost : HOLIDAY.recoveryBoost;
  const notes = game.stage === 'school' ? schoolDay(game, context) : stepDay(player, context);
  if (onFmla) {
    player.quarter.unpaidDays = (player.quarter.unpaidDays ?? 0) + 1;
    game.fmla.daysLeft -= 1;
    if (game.fmla.daysLeft === 0) {
      notes.push({ kind: 'leaveOver', text: game.fmla.kind === 'medical' ? 'Medical leave is over. You are not who you were, but you are back.' : game.fmla.kind === 'parental' ? 'Parental leave is over. The baby has a routine; you do not, yet.' : 'Your FMLA leave is over. Back to your desk on Monday.' });
      game.fmla.kind = null;
    }
  } else if (onHoliday) {
    if (game.holiday.daysLeft <= game.holiday.unpaidLeft) player.quarter.unpaidDays = (player.quarter.unpaidDays ?? 0) + 1;
    game.holiday.daysLeft -= 1;
    if (game.holiday.daysLeft === 0) notes.push({ kind: 'leaveOver', text: 'Holiday over. The inbox has 1,400 unread messages.' });
  }
  if (notes.some((note) => note.kind === 'burnout')) record(game, 'burnout');
  if (game.org) {
    const peerContext = { industry: game.industry, random, employed: true, outputModifier: 1, ageSensitivity: ageSensitivityOf(game) };
    for (const agent of employedAgents(game.org)) {
      if (agent !== player) stepDay(agent, peerContext);
    }
  }
  game.day += 1;
  trackWeek(game, player.health - healthBefore, player.motivation - motivationBefore);
  if (player.health <= 0) endGame(game, 'death');
  else if (player.motivation <= 0) endGame(game, 'breakdown');
  else if (player.motivation <= 0) endGame(game, 'breakdown');
  const quarterOver = game.day >= game.termDays || Boolean(game.outcome);
  if (quarterOver && !game.outcome) game.phase = 'review';
  return { notes, quarterOver };
}

function trackWeek(game, healthChange, motivationChange) {
  const week = game.weekDeltas;
  week.health = week.health * 0.8 + healthChange * 5 * 0.2;
  week.motivation = week.motivation * 0.8 + motivationChange * 5 * 0.2;
}

/**
 * Run the rest of the quarter without stopping, answering any event that
 * lands mid-quarter with the given chooser (the first option by default).
 */
export function finishQuarterDays(game, choose = () => 0) {
  if (game.phase === 'plan') startRunning(game);
  while (game.phase === 'running') {
    if (game.currentEvent) chooseEventOption(game, choose(game, game.currentEvent.choices));
    else runDay(game);
  }
}

// ── Quarter close ──────────────────────────────────────────────────────

/**
 * Close the quarter: reviews, departures, promotions, pay, the end checks.
 *
 * Returns:
 *   a report of what happened to the player
 */
export function closeQuarter(game) {
  if (game.phase !== 'review' && !game.outcome) return null;
  const random = game.random;
  const player = game.player;
  const report = {
    quarterIndex: game.quarterIndex,
    year: Math.floor(game.quarterIndex / 4) + 1,
    quarterOfYear: (game.quarterIndex % 4) + 1,
    notes: [],
    promoted: false,
    rating: null,
    project: null,
  };
  if (game.outcome) {
    game.lastReport = report;
    return report;
  }

  if (game.stage === 'school') closeTerm(game, report);
  else {
    if (game.employment.employed) closeEmployedQuarter(game, report);
    else closeUnemployedQuarter(game, report);
    payQuarter(game, report);
  }
  if (closeLifeQuarter(game, report) === 'divorce') divorce(game, report, 'strain');
  if (!game.employment.employed) ageOutsideOrganization(player);
  rollHealthScare(game, report);
  advanceMarket(game, report);
  if (game.flags.pivotQuarters > 0) {
    game.flags.pivotQuarters -= 1;
    if (game.flags.pivotQuarters === 0) game.flags.outputModifier = 1;
  }
  game.flags.minHoursQuarters = Math.max(0, (game.flags.minHoursQuarters ?? 0) - 1);
  if (game.flags.minHoursQuarters === 0) game.flags.minHours = 0;
  game.flags.moodModifier = 0;
  game.flags.lockedProject = null;

  clampVitals(player);
  game.peakLevel = Math.max(game.peakLevel, player.level);
  checkOutcome(game, report);
  snapshot(game, report);
  game.lastReport = report;
  game.quarterIndex += 1;
  game.stageQuarter += 1;
  // Graduation (or expulsion) hands off to the workforce for now; the cards come with grad school.
  if (!game.outcome) leaveSchoolIfDone(game, report);
  if (!game.outcome) beginQuarter(game);
  else game.phase = 'over';
  return report;
}

function closeEmployedQuarter(game, report) {
  const random = game.random;
  const player = game.player;
  const org = game.org;
  const industry = org.industry;

  org.sirWave = sirWave(game);
  peerSocialActions(game, report);
  for (const agent of employedAgents(org)) {
    const projectResult = resolveProject(agent, industry, random);
    closeIndustryQuarter(game, agent, agent === player ? report : null);
    if (agent === player) {
      report.project = projectResult ? { name: projectResult.project.name, success: projectResult.success, progress: player.quarter.projectProgress } : null;
      applyManagementStyle(game, report);
    }
    quarterPerformance(agent, random, industry);
    agent.periodSum = (agent.periodSum ?? 0) + agent.quarter.performance;
    agent.periodCount = (agent.periodCount ?? 0) + 1;
  }
  // Formal reviews come every reviewEvery quarters and judge the period's
  // average; in between there is only a check-in.
  org.quartersSinceReview = (org.quartersSinceReview ?? 0) + 1;
  const review = org.quartersSinceReview >= (industry.reviewEvery ?? 1);
  report.review = review;
  report.nextReviewIn = review ? industry.reviewEvery : industry.reviewEvery - org.quartersSinceReview;
  if (review) {
    org.quartersSinceReview = 0;
    for (const agent of employedAgents(org)) {
      if (agent.periodCount) agent.quarter.performance = agent.periodSum / agent.periodCount;
      agent.periodSum = 0;
      agent.periodCount = 0;
    }
    rateLevels(org, industry.seats.length);
  } else {
    const pool = agentsAtLevel(org, player.level).map((agent) => agent.quarter.performance).sort((a, b) => b - a);
    report.checkInRank = pool.indexOf(player.quarter.performance) + 1;
    report.checkInPool = pool.length;
  }
  report.rating = review ? player.quarter.rating : null;
  report.hours = player.plan.hours;
  report.readinessGain = player.quarter.readinessGain;
  report.readinessFromPolitics = player.quarter.readinessFromPolitics ?? 0;
  report.performance = player.quarter.performance;
  report.rank = player.quarter.rank;
  report.poolSize = player.quarter.poolSize;
  report.median = player.quarter.median;

  if (review) applyReviewRules(org, industry);
  const tenureResults = review ? applyTenureReviews(org, industry, INDUSTRY_STATS.citations.tenureCitationBar) : [];
  for (const entry of tenureResults) {
    if (entry.agent === player) {
      report.notes.push(entry.granted ? 'Tenure granted. Nobody can PIP you now.' : 'Tenure denied. You have a year to find somewhere else... starting now.');
      record(game, entry.granted ? 'promoted' : 'tenureDenied', { title: titleOf(game, player.level) });
      if (entry.granted) {
        report.promoted = true;
        game.promotions += 1;
      }
    }
  }
  const leaveDays = player.quarter.leaveDays ?? 0;
  if (leaveDays >= 30) report.notes.push(`On leave for ${leaveDays} days: no rating, no PIP, and your job is waiting.`);
  else if (leaveDays > 0) report.notes.push(`${leaveDays} days away. Rated on the days you worked.`);
  report.pipStarted = Boolean(player.quarter.pipStarted);
  if (report.pipStarted) record(game, 'pip');
  if (player.quarter.pipStarted) report.notes.push('You are on a Performance Improvement Plan. One quarter to climb out of the bottom bracket.');
  if (player.quarter.pipCleared) report.notes.push('PIP cleared. Breathe.');
  if (player.quarter.steppedBack) {
    report.notes.push(`Management was not working out. You step back to ${titleOf(game, player.level)}, keeping your pay.`);
    record(game, 'steppedBack', { title: titleOf(game, player.level) });
    report.steppedBack = true;
  }

  closeStartupQuarter(game, report);
  // After the revolution, a round of layoffs every year, harder at the bottom and harder every five years.
  if (sirLayoffDue(game)) {
    const wave = sirWave(game);
    const cut = runLayoffs(org, industry, (level) => sirLayoffShare(wave, level), random);
    report.layoffs = (report.layoffs ?? 0) + cut.length;
    report.notes.push(`An AI restructuring: ${cut.length} roles in the division are automated away${wave > 1 ? ` (wave ${wave})` : ''}.`);
    report.stinger = 'layoff';
    if (!player.quarter.terminated) record(game, 'layoffSurvived', { cut: cut.length, ai: true });
  }
  if (game.flags.layoffAt !== null && game.flags.layoffAt <= game.quarterIndex) {
    const share = game.market === 'recession' ? 0.18 : 0.12;
    const cut = runLayoffs(org, industry, share, random);
    game.flags.layoffAt = null;
    report.layoffs = cut.length;
    report.notes.push(`Layoffs: ${cut.length} people in the division are cut.`);
    report.stinger = 'layoff';
    if (!player.quarter.terminated) record(game, 'layoffSurvived', { cut: cut.length });
  }

  if (player.quarter.terminated) {
    const reason = player.quarter.terminated;
    const messages = {
      fired: 'The PIP ends the way PIPs do. You are let go.',
      'laid off': 'Your name is on the list. You are laid off.',
      'counselled out': 'Up or out: you have been at this level too long, and you are counselled out.',
      'contract ended': 'Your postdoc contract ends with no renewal.',
      'denied tenure': 'Your terminal year is over.',
      'company folded': `${org.companyName} has run out of runway. Everyone is let go on a Friday afternoon.`,
    };
    report.notes.push(messages[reason] ?? 'You lose your job.');
    report.lostJob = reason;
    loseJob(game, reason);
  }

  const departures = rollDepartures(org, random, game.market, player.id);
  report.departures = departures.length;
  const managerBefore = org.managerId;

  const readinessBefore = player.readiness;
  const levelBefore = player.level;
  const promotions = review ? fillVacancies(org, industry, random, { playerId: game.employment.employed ? player.id : null }) : [];
  for (const promotion of promotions) {
    if (promotion.agent === player) {
      report.promoted = true;
      game.promotions += 1;
      report.notes.push(`Promoted to ${titleOf(game, player.level)}.`);
      record(game, 'promoted', { title: titleOf(game, player.level) });
      report.chime = true;
      for (const passed of promotion.passedOver) passed.relationship -= RELATIONSHIP.leapfrogLoss;
      pickManager(game);
    } else if (game.employment.employed && !report.leapfrogged && !report.promoted
      && promotion.level === levelBefore + 1 && readinessBefore >= READINESS.threshold) {
      // A leapfrog is someone junior to you jumping past: less time at your
      // level than you. It stings once a quarter, however many chairs went.
      // Losing a chair to a senior colleague or an outside hire is only news.
      const jumper = promotion.agent;
      if (jumper && promotion.quartersAtFormerLevel < player.quartersAtLevel) {
        player.motivation -= MOTIVATION.leapfrogHit;
        record(game, 'leapfrogged', { by: jumper.name });
        report.notes.push(`Leapfrogged: ${jumper.name}, junior to you, takes the ${titleOf(game, promotion.level)} chair you were ready for.`);
        report.leapfrogged = true;
      } else if (!report.passedOver) {
        report.notes.push(`${jumper ? jumper.name : 'An outside hire'} takes the ${titleOf(game, promotion.level)} chair. You were in the running.`);
        report.passedOver = true;
      }
    }
  }
  if (review) decayUnusedReadiness(org);
  if (game.quarterIndex % 4 === 3) closeCompanyYear(game, report);
  if (game.quarterIndex % 4 === 3 && game.employment.employed) {
    const before = player.salary;
    reviewPay(org, industry);
    if (player.salary > before + 500) report.notes.push(`Pay review: ${formatMoney(before)} → ${formatMoney(player.salary)}.`);
    else if (payTarget(player, industry) < player.salary * 0.95) report.notes.push('Pay review: no raise. You are paid above what your recent work says you are worth.');
  }
  if (game.employment.employed && (!managerOf(game) || managerBefore !== org.managerId)) {
    pickManager(game);
    if (managerOf(game) && managerBefore && managerBefore !== org.managerId && !report.promoted) {
      report.notes.push(`New manager: ${managerOf(game).name}.`);
      player.alignment = 0.5 * player.alignment + 0.5;
    }
  }
  for (const agent of employedAgents(org)) updateAlignment(agent, agent === player ? managerOf(game) : null);
  updateRelationships(game);
  ageAgents(org);
  if (game.employment.employed) rollHeadhunter(game, report);
}

// The org ages its own workers; out of work the player ages alone.
function ageOutsideOrganization(player) {
  player.age += 0.25;
  if (player.burnout.active) {
    player.burnout.quarters += 1;
    if (player.burnout.quarters >= MOTIVATION.burnoutMinQuarters && player.motivation >= MOTIVATION.burnoutExitLine) {
      player.burnout.active = false;
    }
  }
}

// ── Startups and company years ─────────────────────────────────────────

/** A startup each quarter: it may fold, or be bought (the equity pays). */
function closeStartupQuarter(game, report) {
  const org = game.org;
  if (org.tier !== 'startup') return;
  const startup = COMPANY_TIERS.startup;
  const random = game.random;
  if (random.chance(startup.failPerQuarter)) {
    for (const agent of employedAgents(org)) agent.quarter.terminated = 'company folded';
    report.notes.push(`${org.companyName} folds. The equity is worth nothing.`);
    record(game, 'startupFolded', { company: org.companyName });
    game.equity = null;
  } else if (random.chance(startup.exitPerQuarter)) {
    const unicorn = random.chance(startup.unicornChance);
    const [low, high] = unicorn ? startup.unicornMultiple : startup.equityMultiple;
    const multiple = random.between(low, high);
    const payout = game.equity ? game.player.salary * multiple : 0;
    game.savings += payout * 0.8;
    game.lifetimeEarnings += payout;
    report.notes.push(`${org.companyName} is acquired.${payout ? ` Your equity pays ${formatMoney(payout)}.` : ''} You stay on at the buyer.`);
    record(game, 'startupExit', { company: org.companyName, payout });
    retierOrganization(org, 'mid');
    org.companyName = `${org.companyName} (acquired)`;
    game.equity = null;
  }
}

/** Year-end for the company: it grows, and now and then changes character. */
function closeCompanyYear(game, report) {
  const org = game.org;
  if (!org) return;
  growOrganization(org);
  if (game.tierLock || org.tier === 'startup' || !game.random.chance(TIER_SHIFT.chancePerYear)) return;
  const order = ['stable', 'mid', 'aggressive'];
  const index = order.indexOf(org.tier);
  const tilt = game.market === 'boom' ? 1 : game.market === 'recession' ? -1 : game.random.chance(0.5) ? 1 : -1;
  const next = order[clamp(index + tilt, 0, order.length - 1)];
  if (next === org.tier) return;
  retierOrganization(org, next);
  report.notes.push({
    aggressive: `${org.companyName} is in growth mode: quarterly reviews, bigger targets, faster promotions.`,
    mid: `${org.companyName} settles down: reviews twice a year now.`,
    stable: `${org.companyName} turns conservative: annual reviews, fewer new roles.`,
  }[next]);
}

function closeUnemployedQuarter(game, report) {
  const random = game.random;
  const player = game.player;
  const employment = game.employment;
  employment.unemployedQuarters += 1;
  report.unemployed = true;
  const ratingBoost = { greatlyExceeds: 0.15, exceeds: 0.1, meetAll: 0.05, meetMost: 0, meetSome: -0.1 }[player.lastRating] ?? 0;
  const marketFactor = game.market === 'boom' ? 1.3 : game.market === 'recession' ? 0.6 : 1;
  const agePenalty = Math.max(0, player.age - (game.industry.ageOutFrom < 90 ? game.industry.ageOutFrom + 2 : JOBS.searchAgePenaltyFrom)) * 0.02;
  const boost = game.flags.searchBoost ?? 0;
  game.flags.searchBoost = 0;
  const chance = clamp((JOBS.searchBase + JOBS.searchOpen * player.plan.openness + ratingBoost + boost
    - JOBS.searchStigmaPerQuarter * (employment.unemployedQuarters - 1) - agePenalty) * marketFactor * aiHiringFactor(game), 0.03, 0.95);
  report.searchChance = chance;
  if (random.chance(chance)) {
    const demote = employment.unemployedQuarters >= JOBS.reentryDemoteAfterQuarters || employment.firedFor === 'fired' ? 1 : 0;
    const level = clamp((employment.lastLevel ?? player.level) - demote, 0, game.industry.seats.length - 2);
    game.pendingOffer = makeOffer(game, level, 0.95, 'search');
    report.notes.push('A company calls back with an offer.');
  } else {
    report.notes.push(`Another quarter of applications, and nothing. (${Math.round(chance * 100)}% chance this quarter)`);
  }
  if (game.savings < 0) report.notes.push(`Living on credit: ${formatMoney(-game.savings)} owed. Past ${formatMoney(MONEY.debtCushion)}, the lease goes.`);
  rollDivorce(game, report);
}

/** After the revolution, junior roles are the ones agents fill: searching at a low level gets harder every wave. */
function aiHiringFactor(game) {
  const wave = sirWave(game);
  if (!wave) return 1;
  const level = game.employment.lastLevel ?? game.player.level;
  return level < ERA.middleLevel ? Math.max(0.35, 1 - ERA.juniorHiringPerWave * wave) : Math.max(0.6, 1 - ERA.juniorHiringPerWave * wave / 3);
}

/** Divorce odds under the strain of a long search. */
export function divorceChance(game) {
  const quartersOut = game.employment.employed ? 0 : game.employment.unemployedQuarters;
  if (!game.married || quartersOut < JOBLESS.divorceFromQuarter) return 0;
  return Math.min(JOBLESS.divorceCap, JOBLESS.divorcePerQuarter * (quartersOut - 1));
}

function rollDivorce(game, report) {
  if (!game.random.chance(divorceChance(game))) return;
  divorce(game, report);
}

/**
 * The marriage ends: savings and home equity are split down the middle,
 * the lawyers take their fees, and the mood takes a long time to recover.
 * Children stay a cost, at a share (see FAMILY.custodyCostShare).
 * `reason` is 'unemployment' (a long search broke it) or 'strain' (the
 * family bar sat under the partner's line: too many hours, too little home).
 */
export function divorce(game, report = null, reason = 'unemployment') {
  const halfSavings = Math.max(0, game.savings) / 2;
  const halfHome = game.homeEquity / 2;
  const partnerName = game.partner?.name.split(' ')[0] ?? null;
  game.savings -= halfSavings + JOBLESS.divorceLegalFees;
  game.homeEquity -= halfHome;
  game.married = false;
  const hit = FAMILY.divorceMotivationHit * blowResilience(game.player.age);
  game.player.motivation -= hit;
  game.player.health -= 4;
  noteVitals(game, 'Divorce', -4, -hit);
  afterDivorce(game, reason);
  if (report) {
    report.divorced = true;
    const why = reason === 'strain'
      ? `${partnerName ?? 'Your partner'} has been unhappy for a long time: the hours left no home to come back to.`
      : 'The long search broke it.';
    report.notes.push(`Divorce. ${why} Half of everything, ${formatMoney(halfSavings + halfHome)}, and ${formatMoney(JOBLESS.divorceLegalFees)} to the lawyers.`);
  }
}

const TIER_RANK = { startup: 1, stable: 0, mid: 1, aggressive: 2 };

/**
 * An offer from another employer. It names its tier; moving up a tier often
 * means taking a title one level lower (down-levelling), moving down often
 * comes with a title one level higher. Pay is in the new employer's band.
 */
export function makeOffer(game, level, payFactor, source, { tier: namedTier = null } = {}) {
  const random = game.random;
  // Counselled out of an up-or-out firm, most people land at a steadier one:
  // the classic exit to a corporate job.
  const exiting = !game.employment.employed && game.employment.firedFor === 'counselled out' && random.chance(JOBS.exitToSteadyChance);
  const tier = game.tierLock ?? namedTier ?? (exiting ? 'stable' : pickTier(random, game.industry.id));
  const fromTier = game.org?.tier ?? game.lastOrg?.tier ?? 'mid';
  let climb = TIER_RANK[tier] - TIER_RANK[fromTier];
  const top = game.industry.seats.length - 2;
  let offeredLevel = level;
  // A named move (a founding role, a chair) states its own title.
  if (namedTier) climb = 0;
  if (climb > 0 && random.chance(0.4)) offeredLevel = level - 1;
  // A smaller employer will round a title up, but only below the fork: no
  // company hires a stranger as a director because a bigger one made them a
  // manager.
  if (climb < 0 && level < (game.industry.trackFromLevel ?? 3) && random.chance(0.3)) offeredLevel = level + 1;
  offeredLevel = clamp(offeredLevel, 0, top);
  const industry = tieredIndustry(game.industry, tier);
  const company = companyNameFor(random, game.industry.id, tier, game.org?.companyName);
  const salary = Math.round(payInBand(industry, offeredLevel, game.player.salary * payFactor) / 1000) * 1000;
  return { company, level: offeredLevel, salary, source, tier };
}

/** The rules of the current (or last) employer: its tier's pay and review. */
export function employerIndustry(game) {
  return game.org?.industry ?? game.industry;
}

function rollHeadhunter(game, report) {
  const player = game.player;
  const marketFactor = game.market === 'boom' ? 1.4 : game.market === 'recession' ? 0.5 : 1;
  const standing = { greatlyExceeds: 1.5, exceeds: 1.3, meetAll: 1, meetMost: 0.8, meetSome: 0.3 }[player.lastRating] ?? 1;
  const chance = (JOBS.headhunterBase + JOBS.headhunterOpen * player.plan.openness) * marketFactor * standing;
  if (!game.random.chance(chance)) return;
  const topLevel = game.industry.seats.length - 1;
  // Recruiters sell a step up only to the nearly-ready, and only up to the
  // fork: a first management or principal role needs a record inside.
  const bump = player.readiness >= 80 && performingAtLevel(player) && player.level < (game.industry.trackFromLevel ?? 3)
    && player.level < topLevel - 1 && game.random.chance(0.35);
  const level = player.level + (bump ? 1 : 0);
  game.pendingOffer = makeOffer(game, level, bump ? 1.1 : game.random.between(1.12, 1.3), 'headhunter');
  report.notes.push('A recruiter has been leaving voicemails.');
}

function peerSocialActions(game, report) {
  const player = game.player;
  const org = game.org;
  for (const peer of employedAgents(org)) {
    if (peer === player || Math.abs(peer.level - player.level) > 1) continue;
    const competing = peer.level === player.level && peer.readiness > 60 && player.readiness > 60;
    // ActionUtility = w1·Ambition + w2·SelfPreservation − w3·LoyaltyRisk + RelationshipModifier,
    // read for the act of undermining the player.
    const sabotageUtility = 0.9 * peer.personality.ambition * (competing ? 1 : 0.3)
      - 0.6 * peer.personality.selfPreservation
      - 0.3 * (1 - peer.personality.loyaltyRisk)
      - peer.relationship / 50;
    if (peer.relationship <= RELATIONSHIP.hostileLine && sabotageUtility > 0.5 && game.random.chance(0.5)) {
      player.quarter.performanceMultiplier = (player.quarter.performanceMultiplier ?? 1) * (1 - RELATIONSHIP.sabotageHit);
      player.alignment -= 0.04;
      report.notes.push(`${peer.name} undercuts you in calibration.`);
      peer.relationship -= 5;
    } else if (peer.relationship >= RELATIONSHIP.loyalLine && peer.level > player.level && player.readiness >= 70 && game.random.chance(0.4)) {
      player.readiness += 6;
      report.notes.push(`${peer.name} puts in a good word for you.`);
    }
  }
}

function updateRelationships(game) {
  const player = game.player;
  if (!game.org || !game.employment.employed) return;
  const shares = player.plan.shares;
  const bonus = player.traits.relationshipBonus ?? 1;
  const effort = player.plan.hours / 8;
  for (const peer of employedAgents(game.org)) {
    if (peer === player) continue;
    let change = -peer.relationship * 0.05;
    if (player.plan.citizenshipFocus === 'mentor' && peer.level < player.level) change += RELATIONSHIP.mentoringGain * shares[CITIZENSHIP] * 10 * effort;
    if (player.plan.citizenshipFocus === 'help' && peer.level === player.level) change += RELATIONSHIP.helpingGain * shares[CITIZENSHIP] * 10 * effort;
    if (player.plan.politicsFocus === 'peers' && Math.abs(peer.level - player.level) <= 1) change += RELATIONSHIP.networkingGain * shares[POLITICS] * 10 * effort;
    if (player.plan.politicsFocus === 'upward' && peer.id === game.org.managerId) change += RELATIONSHIP.networkingGain * shares[POLITICS] * 20 * effort;
    if (player.level >= ORG.managementFromLevel && peer.level < player.level) change += (0.5 - player.plan.managementStyle) * 4;
    peer.relationship = clamp(peer.relationship + change * bonus, -100, 100);
  }
  if (player.plan.politicsFocus === 'crossTeam') {
    player.informants += shares[POLITICS] * 2.2 * effort * bonus;
  }
}

function applyManagementStyle(game, report) {
  const player = game.player;
  if (player.level < ORG.managementFromLevel) return;
  const style = player.plan.managementStyle;
  // Demanding leaders get more out of a team for a while, and pay for it in
  // churn; supportive ones are recognised as people leaders.
  player.quarter.performanceMultiplier = (player.quarter.performanceMultiplier ?? 1) * (1 + 0.15 * (style - 0.5));
  player.readiness += 6 * (0.5 - style);
  for (const peer of employedAgents(game.org)) {
    if (peer.level < player.level && peer.teamId === player.teamId) peer.motivation -= 6 * (style - 0.5);
  }
  report.teamHappiness = teamHappiness(game);
}

export function teamHappiness(game) {
  if (!game.org) return null;
  const team = employedAgents(game.org).filter((agent) => agent.level < game.player.level && agent.teamId === game.player.teamId);
  if (team.length === 0) return null;
  return team.reduce((sum, agent) => sum + agent.motivation, 0) / team.length;
}

function closeIndustryQuarter(game, agent, report) {
  const industry = game.industry;
  const state = agent.industry;
  const random = game.random;
  const quarter = agent.quarter;
  if (industry.subStat === 'techDebt') {
    if (report && quarter.incidents > 0) report.notes.push(`${quarter.incidents} pager incident${quarter.incidents > 1 ? 's' : ''} this quarter (tech debt ${Math.round(state.techDebt)}).`);
  } else if (industry.subStat === 'utilization') {
    const dials = INDUSTRY_STATS.utilization;
    state.utilization = state.utilizationSum / Math.max(1, quarter.days);
    state.utilizationSum = 0;
    const inSweetSpot = state.utilization >= dials.sweetSpotLow && state.utilization <= dials.sweetSpotHigh;
    state.clientScore += inSweetSpot ? 8 : state.utilization < dials.sweetSpotLow ? -12 : 2;
    state.clientScore = clamp(state.clientScore, 0, 100);
    if (state.clientScore < 40) {
      quarter.performanceMultiplier = (quarter.performanceMultiplier ?? 1) * (1 - dials.failedClientPenalty);
      if (report) report.notes.push('The client scores you poorly. It shows in your review.');
    }
  } else if (industry.subStat === 'dealFlow') {
    const dials = INDUSTRY_STATS.dealFlow;
    const canClose = game.org && dryPowder(game) > 10;
    if (canClose && random.chance(state.dealFlow / 100)) {
      quarter.performanceBonus = (quarter.performanceBonus ?? 0) + dials.dealPerformance;
      state.dealFlow = Math.max(0, state.dealFlow - 60);
      if (agent.isPlayer) {
        game.fundDryPowder = Math.max(0, dryPowder(game) - 20);
        const carry = agent.level >= 3 ? agent.salary * dials.dealCarry : 0;
        game.savings += carry * 0.7;
        game.lifetimeEarnings += carry;
        if (report) report.notes.push(`A deal closes.${carry ? ` Carry: ${formatMoney(carry)}.` : ''}`);
        record(game, 'deal');
      }
    }
  } else if (industry.subStat === 'citations') {
    const dials = INDUSTRY_STATS.citations;
    state.paperAges += state.papers;
    state.citations += dials.citationsPerPaperPerQuarter * state.papers;
    quarter.performanceBonus = (quarter.performanceBonus ?? 0) + 8 * quarter.papers;
    if (projectSpec(quarter.projectId, industry)?.grant && quarter.projectSuccess) {
      if (random.chance(dials.grantChancePerProposal * agent.pol / 100 + 0.1)) {
        state.grants += 1;
        state.grantQuarters = 8;
        agent.readiness += 10;
        if (report) report.notes.push('Grant funded: two years of extra hands in the lab.');
      } else if (report) {
        report.notes.push('The grant panel passes on your proposal.');
      }
    }
    if (report && quarter.papers > 0) report.notes.push(`${quarter.papers} paper${quarter.papers > 1 ? 's' : ''} published.`);
  }
}

export function dryPowder(game) {
  if (game.fundDryPowder === undefined) game.fundDryPowder = 100;
  return game.fundDryPowder;
}

// ── Money ──────────────────────────────────────────────────────────────

export function taxRate(salary) {
  return MONEY.taxBase + MONEY.taxRise * Math.min(1, salary / MONEY.taxRiseSalary);
}

export function quarterlyExpenses(game) {
  const employment = game.employment;
  const takeHome = employment.employed
    ? game.player.salary * (1 - taxRate(game.player.salary))
    : employment.lastTakeHome;
  const share = employment.employed ? MONEY.lifestyleShare : MONEY.unemployedLifestyleShare;
  // Committed costs come first: the floor, family, housing, bills, cover.
  // Lifestyle is a share of whatever is left, so a family on a modest salary
  // squeezes its spending rather than borrowing for it.
  const family = childCostPerYear(game) + partnerCostPerYear(game);
  const mortgage = game.homeEquity > 0 ? 9000 : 0;
  const rent = game.homeEquity > 0 ? 0 : game.rentPremium ?? 0;
  const plans = (game.paymentPlans ?? []).reduce((sum, plan) => sum + plan.perQuarter * 4, 0);
  const cobra = !employment.employed && game.flags.cobra ? MONEY.cobraPerQuarter * 4 : 0;
  const committed = MONEY.livingFloor + family + mortgage + rent + plans + cobra;
  // A working partner's pay is the household's: it lifts what can be spent.
  const spare = Math.max(0, takeHome + partnerTakeHome(game) - committed);
  const lifestyle = share * Math.min(spare, MONEY.lifestyleCap) + share * (MONEY.lifestyleShareAbove / MONEY.lifestyleShare) * Math.max(0, spare - MONEY.lifestyleCap);
  return (committed + lifestyle) / 4;
}

function payQuarter(game, report) {
  const player = game.player;
  const employment = game.employment;
  let income = 0;
  let takeHome = 0;
  if (employment.employed) {
    // FMLA is unpaid: leave days earn nothing.
    const leaveShare = Math.min(1, (player.quarter.unpaidDays ?? 0) / game.termDays);
    income = player.salary / 4 * (1 - leaveShare);
    takeHome = income * (1 - taxRate(player.salary));
    employment.lastTakeHome = player.salary * (1 - taxRate(player.salary));
    if (game.quarterIndex % 4 === 3) {
      const ratingFactor = { greatlyExceeds: 1.5, exceeds: 1.2, meetAll: 1, meetMost: 0.8, meetSome: 0, onLeave: 0.5 }[player.lastRating] ?? 1;
      const bonus = player.salary * (employerIndustry(game).bonusShare[player.level] ?? 0) * ratingFactor;
      if (bonus > 0) {
        income += bonus;
        takeHome += bonus * (1 - taxRate(player.salary + bonus));
        report.notes.push(`Year-end bonus: ${formatMoney(bonus)}.`);
      }

    }
  } else if (employment.benefitQuartersLeft > 0) {
    takeHome = MONEY.unemploymentBenefitPerQuarter;
    employment.benefitQuartersLeft -= 1;
  }
  const expenses = quarterlyExpenses(game);
  game.paymentPlans = (game.paymentPlans ?? []).map((plan) => ({ ...plan, quartersLeft: plan.quartersLeft - 1 }))
    .filter((plan) => plan.quartersLeft > 0);
  const returns = savingsReturns(game);
  const loanInterest = studentLoanInterest(game);
  game.homeEquity *= 1.0075;
  game.savings += takeHome + partnerTakeHome(game) / 4 - expenses + returns;
  if (game.studentLoan) settleStudentLoan(game, loanInterest);
  game.lifetimeEarnings += income;
  report.partnerIncome = partnerTakeHome(game) / 4;
  game.yearIncome += income;
  if (game.quarterIndex % 4 === 3) {
    game.lastYearIncome = game.yearIncome;
    game.yearIncome = 0;
  }
  report.income = income;
  report.expenses = expenses;
  report.returns = returns;
  if (!employment.employed && game.savings <= 0 && game.homeEquity > 0) {
    game.savings += game.homeEquity * 0.9;
    game.homeEquity = 0;
    report.notes.push('You sell the house to keep afloat.');
  }
}

/**
 * A quarter's return on savings, or the interest on debt: student loans at
 * their own rate, any other debt at the credit rate.
 */
export function savingsReturns(game) {
  if (game.savings > 0) return game.savings * MONEY.returns[game.market] / 4;
  const loan = Math.min(game.studentLoan ?? 0, -game.savings);
  return (game.savings + loan) * MONEY.debtInterestPerQuarter - loan * SCHOOL.loanInterestPerQuarter;
}

/** This quarter's interest on the student-loan part of the debt. */
export function studentLoanInterest(game) {
  return Math.min(game.studentLoan ?? 0, Math.max(0, -game.savings)) * SCHOOL.loanInterestPerQuarter;
}

/**
 * Add new borrowing to the student loan, then hold it to the debt that is
 * left: whatever the savings have paid back is paid off.
 */
export function settleStudentLoan(game, added) {
  game.studentLoan = Math.min((game.studentLoan ?? 0) + added, Math.max(0, -game.savings));
}

export function netWorth(game) {
  return game.savings + game.homeEquity;
}

export function formatMoney(amount) {
  const sign = amount < 0 ? '−' : '';
  const value = Math.abs(amount);
  if (value >= 1e6) return `${sign}$${(value / 1e6).toFixed(value >= 1e7 ? 1 : 2)}M`;
  if (value >= 1e3) return `${sign}$${Math.round(value / 1e3)}k`;
  return `${sign}$${Math.round(value)}`;
}

// ── Health, market, the end ────────────────────────────────────────────

function rollHealthScare(game, report) {
  const player = game.player;
  if (player.health < HEALTH.dangerLine && game.random.chance(HEALTH.scareChancePerQuarter)) {
    player.health -= HEALTH.scareDamage;
    report.notes.push('Chest pains on the train home. A night in the ER.');
    record(game, 'healthScare');
    report.healthScare = true;
  }
}

function advanceMarket(game, report) {
  const transitions = MARKET_TRANSITIONS[game.market];
  for (const [next, chance] of Object.entries(transitions)) {
    if (game.random.chance(chance)) {
      game.market = next;
      report.notes.push({ recession: 'The economy tips into recession.', boom: 'The market is booming.', normal: 'The market settles.' }[next]);
      break;
    }
  }
}

function checkOutcome(game, report) {
  const player = game.player;
  if (game.outcome) return;
  if (player.health <= 0) endGame(game, 'death');
  else if (game.flags.cancerDeath) {
    endGame(game, 'death');
    game.outcome.cause = 'cancer';
  } else if (!game.employment.employed && game.stage !== 'school' && game.savings + (game.studentLoan ?? 0) <= -MONEY.debtCushion) endGame(game, 'homeless');
  else if (player.age >= TIME.retirementAge) endGame(game, 'retired');
}

export function endGame(game, kind) {
  if (game.outcome) return;
  const player = game.player;
  game.outcome = {
    kind,
    age: player.age,
    level: player.level,
    peakLevel: Math.max(game.peakLevel, player.level),
    title: titleOf(game, Math.max(game.peakLevel, player.level)),
    netWorth: netWorth(game),
    lifetimeEarnings: game.lifetimeEarnings,
    quarters: game.quarterIndex + 1,
  };
  game.phase = 'over';
  game.outcome.score = careerScore(game);
}

/**
 * Prestige from the highest chair reached plus wealth, for the final screen.
 * Wealth counts by its order of magnitude, so a private equity fortune
 * does not drown out the title: $50k is 0, $500k is 2,000, $5M is 4,000.
 */
export function careerScore(game) {
  const peak = Math.max(game.peakLevel, game.player.level);
  const prestige = (peak + 1) * 1000;
  // Retiring early is its own prize: a year of freedom is worth 150 points.
  const freedom = game.outcome?.kind === 'fire' ? Math.max(0, TIME.retirementAge - game.player.age) * 150 : 0;
  const wealth = 2000 * Math.log10(Math.max(1, netWorth(game) / 50000));
  return Math.round(prestige + wealth + freedom);
}

function snapshot(game, report) {
  const player = game.player;
  game.history.push({
    quarter: game.quarterIndex,
    age: player.age,
    health: player.health,
    motivation: player.motivation,
    level: player.level,
    netWorth: netWorth(game),
    fire: fireNumber(game),
    salary: game.employment.employed ? player.salary : 0,
    income: report.income ?? 0,
    rating: report.rating,
    employed: game.employment.employed,
    burnout: player.burnout.active,
    readiness: player.readiness,
  });
}

export function log(game, text) {
  game.log.push({ quarter: game.quarterIndex, text });
  if (game.log.length > 200) game.log.shift();
}

export { RATING_LABELS, utilizationOf };
