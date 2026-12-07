// Every tuning value lives here with the reasoning it was set against.
// Units: health and motivation are 0–100; rates are per quarter (a turn of
// 60 workdays) unless the name says otherwise; money is US dollars a year.
// The balance targets these dials were tuned to are in tools/balance.js.

export const TIME = {
  daysPerQuarter: 60,
  startAge: 22,
  // 40 years, 160 quarters: a whole career in roughly half an hour of play
  // at the default speed.
  retirementAge: 60,
  // From this age the player is offered an ordinary retirement, once; saying no carries on to retirementAge.
  earlyRetirementAge: 50,
};

export const BANDWIDTH = {
  // Every hour past 8 is worth three quarters of one: tiredness within the
  // day, before any lasting cost to health.
  standardHours: 8,
  overtimeHourValue: 0.75,
  minHours: 6,
  maxHours: 16,
  // Burnout halves task execution speed, as the design asks.
  burnoutSpeed: 0.5,
};

export const HEALTH = {
  // Health drifts toward a target. Wear is slow, a tenth of the gap each
  // quarter, so years of long hours add up; recovery is three times faster,
  // so a flu or a brutal weekend is gone in a few quarters, not a decade.
  driftPerQuarter: 0.1,
  recoveryDriftPerQuarter: 0.3,
  // A healthy 22-year-old on standard hours.
  baseTarget: 95,
  // Strain is the share of the way from 8 to 16 hours, squared. 150 puts
  // the target near −55 at 16 hours (death in about four years), near 57 at
  // 12 hours, and costs almost nothing at 9.
  strainDamage: 150,
  // Rest share of bandwidth lifts the target: half the week protected is
  // worth 15 points.
  restBonus: 30,
  // Wear from age past 35, per year: 12 points by 60 on standard hours.
  // Knowledge work ages well: experience covers much of what the body loses.
  ageWearFrom: 35,
  ageWearPerYear: 0.5,
  // Below this, a heart scare can strike in any quarter.
  dangerLine: 25,
  scareChancePerQuarter: 0.25,
  scareDamage: 15,
};

// How age changes the body and the mind. Everything here scales with the
// employer's ageSensitivity (an industry's own, times its tier's): tech and
// finance grind people down, a university does not.
export const AGING = {
  from: 35,
  // Past `from`, each year makes the same hours cost more health and more
  // mood: at 50 a twelve-hour day costs 45% more than it did at 35.
  strainPerYear: 0.03,
  // Past `from`, the mood a person settles at falls this much a year: 15
  // points by 60. Enthusiasm for the job mellows.
  motivationFadePerYear: 0.5,
  // Past 30, bad news bounces off a little more each year: a blow to mood
  // lands at (1 − this × years past 30) of its size, down to the floor.
  resiliencePerYear: 0.012,
  resilienceFloor: 0.5,
};

export const MOTIVATION = {
  // A quarter of the gap each quarter: mood moves within a year.
  driftPerQuarter: 0.25,
  baseTarget: 72,
  // Exhaustion is the same squared strain as health: 16 hours alone pull the
  // target to −18, so motivation runs out; 12 hours cost 22 points.
  exhaustionDrain: 90,
  restBonus: 25,
  // Years at one level past the expected pace, each costing this much from
  // the target, up to the cap. Most people make peace with a plateau, so
  // the cap is a dent, not a slide.
  stagnationPerYear: 3,
  stagnationCap: 10,
  promotionLift: 25,
  highImpactLift: 10,
  projectFailureHit: 8,
  leapfrogHit: 15,
  pipHit: 12,
  firedHit: 18,
  laidOffHit: 15,
  // Stepping back from management after a failed PIP.
  stepBackHit: 12,
  // Below this the player is burned out: a grey screen, bandwidth halved,
  // and productivity falling from 0.4 at the line to nothing at zero.
  // Motivation at zero never ends a career; it leaves you unable to work,
  // which the reviews then punish.
  burnoutLine: 20,
  burnoutProductivity: 0.4,
  burnoutMinQuarters: 1,
  burnoutExitLine: 40,
  // Burned out, the motivation target sits this far below normal unless
  // at least fullRecoveryShare of bandwidth goes to Recovery, and the more
  // you rest the faster it climbs: full rest triples the pace.
  burnoutDrag: 30,
  fullRecoveryShare: 0.4,
  restSpeedup: 2,
  // Motivation per point of field fit above or below 1 (a 1.15 fit is +6): working in the field that
  // suits you is a pleasure, and the wrong one is a grind.
  fieldFitWeight: 40,
  // Motivation points per unit of (autonomy − 0.5) × autonomyNeed.
  autonomyWeight: 30,
  // Burned out with at least this much on Recovery counts as sick leave:
  // the quarter is not rated, so no PIP, and nothing is earned toward a
  // promotion either.
  burnoutRestShare: 0.35,
  // Motivation at zero is a breakdown and ends the career, but the last
  // stretch resists: any fall inside the bottom breakdownBuffer points,
  // day by day or in one blow, counts at bufferResistance of its size. A
  // grinder in burnout with no rest takes about a year and a half to slide
  // through it; a single firing near the bottom costs four points, not 18.
  breakdownBuffer: 10,
  bufferResistance: 0.25,
};

// The social network: an abstract stock of friends, contacts and goodwill
// outside the desk. It builds a little each quarter, from time spent with
// people, and fades when neglected, so it is accumulated, never set. It
// feeds motivation against a need that depends on temperament: extroverts
// need a bigger circle than introverts to feel the same.
export const SOCIAL = {
  start: 30,
  // Quarterly gain, before temperament: a floor, plus time put into people.
  baseGain: 1,
  // Per unit of bandwidth share on Politics (networking), of openness (the
  // Dedicated/Open slider), and of Recovery (free evenings).
  politicsGain: 12,
  opennessGain: 3,
  restGain: 3,
  // Each level up opens doors: a professional circle.
  levelGain: 0.4,
  // Extroverts fill up faster, introverts slower.
  extrovertGain: 1.25,
  introvertGain: 0.8,
  // Long days eat the evenings: gain falls by this much per hour past
  // nine, to a floor, and out of work the work circle goes quiet.
  hoursPenaltyPerHour: 0.06,
  gainFloor: 0.3,
  joblessGainShare: 0.5,
  // Neglected friendships fade: this share of the stock each quarter. With
  // the gains above, a balanced extrovert settles near 65 and an introvert
  // near 40, which is about what each needs.
  decayPerQuarter: 0.08,
  // Motivation per point of circle above or below the temperament's need,
  // capped either way.
  extrovertNeed: 62,
  introvertNeed: 38,
  motivationWeight: 0.25,
  motivationCap: 12,
  // Married, the circle still feeds mood, but family comes first.
  marriedShare: 0.3,
  // Chance weight of meeting someone: the circle is where people come from.
  meetBase: 0.15,
  meetPerPoint: 0.009,
  // Asking someone out: odds of a yes by the size of the circle.
  askBase: 0.3,
  askPerPoint: 0.005,
  askExtrovertBonus: 0.1,
};

// Relationships, marriage, children. A partner is a simulated person: a
// job, a body, a mood, and a temperament that sets how much work they
// tolerate and how long a marriage in trouble lasts.
export const FAMILY = {
  // Dating: closeness (0-100) drifts toward a target; below the breakup line
  // it can end, and a good one for long enough leads to a proposal.
  bondStart: 55,
  bondTarget: 68,
  bondDrift: 0.25,
  bondHoursPenalty: 5,
  breakupLine: 25,
  breakupChance: 0.4,
  proposalAfterQuarters: 4,
  proposalBond: 55,
  // Putting off a proposal wears on a partner; after this many it can end it.
  proposalPatience: 2,
  datingLift: 0.06,
  datingLiftCap: 5,
  // Marriage: quality (0-100) drifts toward a target made of the terms in
  // the family panel. Hours past what the partner tolerates are the big one.
  startQuality: 72,
  baseTarget: 72,
  driftPerQuarter: 0.25,
  hoursPenaltyPerHour: 7,
  hoursPenaltyCap: 45,
  // Young children stretch the evenings: the hours penalty grows this much
  // per child under five.
  youngChildHoursFactor: 0.15,
  restBonus: 14,
  warmthWeight: 16,
  debtStrain: 10,
  joblessStrain: 6,
  // Below the partner's own line for this many quarters in a row, the
  // marriage ends. A warning comes the first quarter it is near the line.
  divorceQuarters: 2,
  warnMargin: 10,
  // Mood against the family: per point of quality above or below this,
  // capped either way. Married is not automatically happier.
  moodReference: 60,
  moodWeight: 0.3,
  moodFloor: -15,
  moodCeiling: 8,
  // Money. A partner has their own income, and costs a household its share
  // of living; children cost a great deal, most of all before school.
  partnerLivingCost: 18000,
  childCostUnderFive: 30000,
  childCostSchoolAge: 18000,
  childCostTeen: 24000,
  childCostCollege: 12000,
  childLeavesHomeAge: 22,
  // After a divorce the children stay a cost, at this share.
  custodyCostShare: 0.65,
  // Children are a constant lift to mood while they are at home.
  kidMotivation: 3.5,
  kidMotivationCap: 10,
  // Parental leave, in workdays: the carrying parent gets twelve weeks, the
  // other six.
  leaveDays: { female: 60, male: 30 },
  partnerLeaveQuarters: 2,
  partnerLeaveIncomeShare: 0.5,
  // Divorce: the mood blow (before age softens it), the shadow it leaves,
  // fading by this share a quarter, and the friends who take sides.
  divorceMotivationHit: 22,
  divorceShadow: 15,
  divorceShadowFade: 0.8,
  divorceSocialLoss: 10,
  dateNightCost: 400,
  dateNightLift: 6,
  counsellingCost: 4000,
  counsellingLift: 20,
  // Partner career: salary by kind, growing until 55.
  partnerRaisePerYear: 0.03,
  partnerRaiseUntil: 55,
};

// Misfortune: the things that happen to nearly everyone once, or never.
// Each is rolled at the start of a quarter against a hazard that follows
// age, so a career sees them at plausible times and in plausible numbers:
// relatives and friends pass often (four to eight times a career), a car
// crash is rare (none to three), a house fire or a cancer may never come.
export const MISFORTUNE = {
  // Loss of someone close: a floor, plus more each year past twenty-four as
  // the generation above ages and friends begin to go. About six a career.
  lossBase: 0.012,
  lossPerYear: 0.0013,
  lossCap: 0.065,
  // How many times a career loses someone close, before it ends: the hazard above decides when.
  lossesPerLife: [5, 9],
  // Who is there to lose: grandparents, parents, a partner's parents, aunts
  // and uncles, close friends, each with the ages at which they are most
  // likely to go (low, peak, high of the player's age).
  loved: {
    grandparent: { count: 4, window: [24, 36, 52], hit: 8, inherits: [5000, 20000, 0.35], label: 'grandparent' },
    parent: { count: 2, window: [42, 58, 76], hit: 18, inherits: [30000, 150000, 0.7], label: 'parent' },
    inlaw: { count: 2, window: [44, 58, 76], hit: 6, inherits: [0, 0, 0], label: 'parent-in-law' },
    relative: { count: 3, window: [30, 50, 70], hit: 8, inherits: [0, 8000, 0.15], label: 'aunt or uncle' },
    friend: { count: 3, window: [28, 46, 68], hit: 12, inherits: [0, 0, 0], label: 'close friend' },
  },
  // A car crash, per quarter for someone who drives: young drivers and
  // tired ones crash more. At most `crashMax` in a lifetime.
  crash: { perQuarter: 0.0085, youngBefore: 28, youngFactor: 1.6, tiredHours: 11, tiredFactor: 1.5, max: 3, cooldown: 16, severity: { minor: 0.5, moderate: 0.35, severe: 0.15 } },
  // A fire at home, per quarter. Some people have no cover.
  fire: { perQuarter: 0.0014, uninsured: 0.2, cooldown: 60 },
  // Cancer, for the player or a married partner: a hazard that starts at
  // thirty and climbs. Treatment takes quarters; the chance of coming out
  // clear falls with the stage and rises with proper treatment.
  cancer: { fromAge: 30, perQuarterPerYear: 0.00012, treatmentQuarters: { aggressive: 6, standard: 8, wait: 10 }, healthTarget: 14, moodWhileIll: 10, careMood: 8, careFamily: 8 },
  // Odds of surviving, before stage: proper treatment helps.
  survival: { base: 0.88, perStage: 0.14, aggressive: 0.07, wait: -0.2, care: 0.05, floor: 0.12, ceiling: 0.97 },
};

// A moment away from the desk (see office-life.js), once a quarter.
export const OFFICE_LIFE = {
  coffeeRelationship: 6, coffeeMotivation: 3, coffeeSocial: 1.5,
  pairRelationship: 4, pairPerformance: 1.5, pairSkill: 0.4,
  meetingReadiness: 1.5, meetingRelationship: 3,
  loungeHealth: 2, loungeMotivation: 2.5,
  chatRelationship: 4, intelReadiness: 0.5, adviceSkill: 0.5, pitchPolitical: 0.4, friendSocial: 4,
};

// The calendar and the Super Intelligence Revolution (see era.js). A career
// starts the year the player turns startAge; the birth year is chosen on the
// character screen. Pay is in the money of the start year: later starters
// earn a little more, and meet the revolution sooner.
export const ERA = {
  birthYears: [1980, 2010],
  defaultBirthYear: 2004,
  // Starting pay scales by this much per year of birth after 1995 (1980 is about 0.88, 2010 about 1.12).
  payPerYear: 0.008,
  payReferenceYear: 1995,
  // When the revolution reaches each field; a career that starts after it meets it two quarters in.
  sirYear: { tech: 2030, consulting: 2032, privateEquity: 2034, academia: 2038 },
  lateStarterDelayQuarters: 2,
  // Every this many years after it, the pressure steps up a wave.
  waveYears: 5,
  maxWave: 5,
  // A round of layoffs every year after the revolution: this share of each level, more at the bottom.
  layoffBase: 0.07,
  layoffPerWave: 0.04,
  // Lower levels are hit harder: the share is multiplied by (1 + lowLevelBias × levels below the middle).
  lowLevelBias: 0.35,
  middleLevel: 4,
  // The bottom rating comes sooner: the PIP bar rises this much per wave at levels below the middle, a third of it above.
  pipBarPerWave: 0.05,
  // Searching for a job below the middle level gets this much harder per wave (a third of it above).
  juniorHiringPerWave: 0.14,
  // The ordinary layoff card comes this much more often per wave.
  layoffCardPerWave: 0.6,
  // Share of a quarter's work card that is one of the revolution's own (demos, workshops, pilots).
  eraCardShare: 0.6,
  // The quarter of the revolution itself: AI stocks soar.
  savingsJump: 0.12,
};

// Working the weekend: more output than the weekday ceiling allows, at a steep
// price in health and mood. Christopher's resistances make it bearable.
export const WEEKEND = {
  outputBoost: 1.3,
  // The hours that tire are multiplied by this (seven days' work over five), and a flat cost sits on top.
  strainFactor: 1.4,
  healthCost: 6,
  motivationCost: 8,
  familyCost: 8,
  socialShare: 0.5,
};

export const PERFORMANCE = {
  // Raw daily output is scaled so a typical quarter scores near 100, which
  // makes the noise a share of a score. The design's N(0, 5) is widened a
  // little: a review is partly luck.
  quarterScale: 12,
  noiseDeviation: 7,
  politicalWeight: 0.5,
  // Health and motivation multipliers on top of their effect on bandwidth.
  healthFloor: 0.7,
  motivationFloor: 0.85,
  motivationCeiling: 1.1,
  // Skill from 0 to 100 moves output from 0.7× to 1.3×.
  skillFloor: 0.7,
  skillRange: 0.6,
  // Percentile brackets, as the design states them.
  greatlyExceedsTop: 0.05,
  exceedsTop: 0.2,
  meetAllTop: 0.5,
  meetSomeBottom: 0.15,
  // A bottom-bracket rating only becomes a PIP when it is also clearly
  // behind the pack, so a tight team does not fire someone every quarter.
  pipBelowMedian: 0.85,
};

export const SKILL = {
  // Learning by doing, and faster by deliberate upskilling; both slow as
  // skill nears its ceiling.
  learnFromWork: 4,
  learnFromRest: 7,
  startMean: 20,
  // A hire's skill comes from their years of experience, on the curve a
  // typical plan learns at: the gap to the ceiling shrinks this share a year
  // (about 4 a quarter at a normal core and rest split, times what is left).
  experienceRate: 0.13,
  hireDeviation: 7,
};

export const READINESS = {
  threshold: 100,
  // Readiness per quarter from a day's average citizenship and politics
  // bandwidth, plus the quarter's rating. Each level up divides the gain by
  // another 0.7: a steady "meets all" earns the first rung in about three
  // years, while the upper rungs need extra work as well as results.
  citizenshipWeight: 1.8,
  politicsWeight: 2.2,
  levelDifficulty: 0.7,
  // Politics counts for more the higher the chair: +15% a level.
  politicsPerLevel: 0.15,
  // From this level up, a character's leadership multiplies readiness.
  leadershipFromLevel: 3,
  ratingBonus: { greatlyExceeds: 14, exceeds: 10, meetAll: 6, meetMost: 3, meetSome: -15 },
  // With no chair open, readiness past the line fades back toward it, and
  // it never banks beyond the cap: being over-ready does not stack.
  decayWithoutChair: 8,
  cap: 130,
};

export const RELATIONSHIP = {
  mentoringGain: 3,
  helpingGain: 4,
  networkingGain: 2,
  leapfrogLoss: 12,
  // Ledger values that turn a peer into a friend or an enemy.
  loyalLine: 40,
  hostileLine: -40,
  sabotageHit: 0.08,
};

export const ORG = {
  // Chance an open chair also gets an outside candidate, by level: the
  // more senior the chair, the more likely a search. The outsider's standing
  // is drawn from externalStanding (proven people), so an average insider
  // usually loses to one, and a strong insider usually wins.
  externalSearchChance: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.95],
  externalStanding: [0.45, 0.9],
  // How many outsiders compete when there is a search: the top chairs draw
  // a field (other divisions' leaders, sitting executives elsewhere).
  outsideCandidates: [1, 1, 1, 1, 1, 2, 3, 4],
  // Some senior searches are external from the start: new blood wanted.
  externalOnlyChance: [0, 0, 0, 0, 0.1, 0.2, 0.35, 0.6],
  // Points an outsider adds per level of the chair: what a seasoned
  // candidate's politics and leadership are worth to a committee.
  outsiderSeniorityPerLevel: 4,
  // Promotion-score cost per year past plateauAfterYears at one level, and
  // per year of age past latePromotionAge.
  plateauAfterYears: 4,
  plateauPerYear: 10,
  latePromotionAge: 50,
  latePerYear: 6,
  // How much political skill weighs when choosing between ready
  // candidates, per level of the chair: nothing at the bottom, a lot at
  // the top.
  promotionPoliticsPerLevel: 0.06,
  quitBase: 0.015,
  quitUnhappy: 0.06,
  quitOpen: 0.03,
  // Expected years at each level before stagnation starts to bite.
  expectedYearsAtLevel: [2, 2.5, 3, 3.5, 4, 5, 6, 8],
  managementFromLevel: 4,
  // Growth stops once the division has grown this much.
  maxSeatGrowth: 2,
  // Levels from here up (VP, the top chair) do not grow with the company.
  growthStopsAtLevel: 6,
  // A promotion needs a track record: standing (the smoothed stack rank, 1
  // at the top of the level) at or above this, and a top-half latest rating.
  // 0.6 is the top 40% over about a year; an average performer's standing
  // hovers near 0.5 and only now and then clears it.
  promotionStanding: 0.6,
  // Above the expert fork (principal, distinguished): the top quarter.
  expertPromotionStanding: 0.78,
  // Promotion-score points per unit of standing: the best record wins.
  standingPromotionWeight: 150,
  // Quarters at a new level or job before a PIP can start.
  rampUpQuarters: 2,
  // Promotion-score points per unit of leadership above average, for
  // manager chairs.
  leadershipPromotionWeight: 40,
};

export const MONEY = {
  startSavings: 12000,
  // Effective tax rises from 18% toward 30% as pay approaches $500k.
  taxBase: 0.18,
  taxRise: 0.12,
  taxRiseSalary: 500000,
  // Living costs: a floor plus lifestyle that grows with take-home pay.
  livingFloor: 32000,
  lifestyleShare: 0.8,
  // Spending does not keep pace with a high income: past this much spare
  // take-home, only the smaller share is spent, so a high earner saves a
  // larger share than a modest one (as real high earners do).
  lifestyleCap: 100000,
  lifestyleShareAbove: 0.3,
  // Out of work the lifestyle shrinks, but not to nothing.
  unemployedLifestyleShare: 0.2,
  unemploymentBenefitPerQuarter: 7000,
  // The full premium to keep an employer plan after leaving: about $700 a month.
  cobraPerQuarter: 2100,
  benefitQuarters: 2,
  severanceQuarters: 1,
  // Real return on savings a year, by market mood.
  returns: { boom: 0.09, normal: 0.05, recession: -0.06 },
  // Pay follows standing. Each quarter's stack rank (1 at the top of the
  // level, 0 at the bottom) feeds a smoothed standing; the standing sets a
  // target salary across the level's band (base to bandTop × base), and at
  // each year-end review pay closes payCatchUpPerYear of the gap to it, so a
  // run of top ratings takes about three years to show fully in pay. Pay is
  // never cut: a slump leaves someone paid above their current value.
  standingSmoothing: 0.25,
  payCatchUpPerYear: 0.35,
  // Pay at a level runs from its base to this multiple of it. Raises,
  // counter-offers and job hops stop at the top of the band: past it, the
  // only way up is a bigger title.
  bandTop: 1.5,
  // Out of work and out of savings, people borrow before they lose the
  // apartment: credit cards, family, a friend's couch. Debt costs interest
  // each quarter; past the cushion, the lease goes.
  debtCushion: 45000,
  debtInterestPerQuarter: 0.05,
};

// The unemployment spiral. The longer the search, the more it costs beyond
// money: mood sinks, stress wears the body down and makes illness likelier,
// and a marriage under strain can break.
export const JOBLESS = {
  // Mood: the base hit, plus more each quarter of searching, to a cap.
  moodBase: 15,
  moodPerQuarter: 4,
  moodCap: 35,
  // Health target lost to stress each quarter out of work, to a cap.
  stressPerQuarter: 2,
  stressCap: 12,
  // Divorce, while married: no risk in the first quarter out, then this much
  // per quarter for each quarter past the first, to a cap. About a quarter of
  // marriages break by a year out of work and half by two years.
  divorceFromQuarter: 2,
  divorcePerQuarter: 0.04,
  divorceCap: 0.15,
  divorceLegalFees: 18000,
  // Illness and medical cards weigh this much more per quarter out of work.
  illnessWeightPerQuarter: 0.25,
  illnessWeightCap: 2.5,
};

export const JOBS = {
  // Counselled out, the chance the next offer is from a steady employer.
  exitToSteadyChance: 0.6,
  headhunterBase: 0.02,
  headhunterOpen: 0.22,
  // Distraction from keeping every door open.
  openFocusCost: 0.1,
  searchBase: 0.25,
  searchOpen: 0.45,
  searchStigmaPerQuarter: 0.06,
  searchAgePenaltyFrom: 50,
  reentryDemoteAfterQuarters: 3,
};

// FMLA: twelve weeks of unpaid, job-protected leave, open after a year
// with the employer and once a year after that. No work, no pay, no
// rating; health and motivation recover half again as fast as resting at
// work: a burned-out player comes back near 70%, not fully restored.
export const FMLA = {
  leaveDays: 60,
  eligibleAfterQuarters: 4,
  cooldownQuarters: 4,
  recoveryBoost: 1.5,
};

export const EVENTS = {
  // One work event at the start of a quarter, from the design's split; the
  // last share is the industry's own. Out of work, the job-search deck.
  chancePerQuarter: 0.7,
  categoryWeights: { macro: 15, interpersonal: 40, industry: 25 },
  joblessChancePerQuarter: 0.8,
  // A card that has just been drawn waits before it can come up again, so a
  // career does not meet the same moment every few years. A card may set its
  // own `cooldown`. A deck with nothing else eligible ignores the wait.
  cooldownQuarters: { start: 14, life: 24 },
  // Life does not wait for quarter boundaries: up to two personal events
  // land on random days, employed or not.
  lifeEventChance: 0.5,
  secondLifeEventChance: 0.15,
  firstLifeDay: 5,
  lastLifeDay: 55,
};

// Projects are measured in standard days: what an average worker at the
// level puts out in a day of core work (a 9-hour, 55%-delivery quarter is
// about 60). Citizenship projects run on Mentoring bandwidth instead.
// Every industry has its own list; each project has a role the bots and
// peers choose by (safe, visible, big, risky, citizenship, special), and
// effects on the industry meter when it lands.
export const PROJECTS = {
  standardDayOutput: 5,
  // A risky project that is fully done still only lands this often.
  riskyLanding: 0.6,
};

const TECH_PROJECTS = [
  { id: 'oncall', role: 'safe', name: 'On-call rotation and bug queue', effort: 25, impact: 'low', successBonus: 4, failurePenalty: 6, effects: { techDebt: -4 },
    blurb: 'Close tickets, carry the pager. Hard to fail, easy to overlook.' },
  { id: 'feature', role: 'visible', name: 'Ship a feature behind a flag', effort: 42, impact: 'high', successBonus: 10, failurePenalty: 10, readiness: 8, effects: { techDebt: 6 },
    blurb: 'Spec, build, dogfood, ramp to 100%. Leadership sees launches; debt grows.' },
  { id: 'designDoc', role: 'special', name: 'Write the design doc and RFC', effort: 30, impact: 'medium', successBonus: 5, failurePenalty: 4, readiness: 10,
    blurb: 'Survive the review with three principal engineers. Readiness for the next rung.' },
  { id: 'migration', role: 'big', name: 'Lead a platform migration', effort: 58, impact: 'high', successBonus: 14, failurePenalty: 12, readiness: 12, unlockLevel: 2, effects: { techDebt: -20 },
    blurb: 'Move forty services off the legacy stack without an outage.' },
  { id: 'refactor', role: 'repair', name: 'Refactoring sprint', effort: 28, impact: 'low', successBonus: 2, failurePenalty: 4, effects: { techDebt: -45 },
    blurb: 'Pay down tech debt: fewer 2 AM pages. Product will grumble.' },
  { id: 'techTalk', role: 'citizenship', name: 'Give an internal tech talk series', effort: 60, impact: 'medium', successBonus: 2, failurePenalty: 2, readiness: 10, usesCitizenship: true,
    blurb: 'Runs on Mentoring bandwidth. Goodwill and readiness.' },
  { id: 'launch', role: 'risky', name: 'Launch a new product line', effort: 64, impact: 'high', successBonus: 25, failurePenalty: 15, readiness: 25, risky: true, unlockLevel: 3, effects: { techDebt: 12 },
    blurb: 'Zero to GA in a quarter. Careers are made here, when it lands.' },
];

const CONSULTING_PROJECTS = [
  { id: 'research', role: 'safe', name: 'Benchmarking and market sizing', effort: 25, impact: 'low', successBonus: 4, failurePenalty: 6,
    blurb: 'Spreadsheets, expert calls, a clean appendix.' },
  { id: 'diligence', role: 'visible', name: 'Commercial due diligence sprint', effort: 42, impact: 'high', successBonus: 10, failurePenalty: 10, readiness: 6, effects: { clientScore: 8 },
    blurb: 'Four weeks, one buyer, forty interviews, a red-flag memo.' },
  { id: 'proposal', role: 'special', name: 'Write an RFP response', effort: 30, impact: 'high', successBonus: 8, failurePenalty: 8, readiness: 8, effects: { clientScore: 5 },
    blurb: 'Business development: sell the next engagement.' },
  { id: 'costProgram', role: 'big', name: 'Run a cost-reduction program', effort: 58, impact: 'high', successBonus: 14, failurePenalty: 12, readiness: 12, unlockLevel: 2, effects: { clientScore: 12 },
    blurb: 'Find 15% of opex, then help the client defend it.' },
  { id: 'article', role: 'repair', name: 'Publish a thought-leadership piece', effort: 28, impact: 'medium', successBonus: 4, failurePenalty: 3, readiness: 6,
    blurb: 'A byline in the firm journal. Partners read it on planes.' },
  { id: 'analystTraining', role: 'citizenship', name: 'Train the new analyst class', effort: 60, impact: 'medium', successBonus: 2, failurePenalty: 2, readiness: 10, usesCitizenship: true,
    blurb: 'Runs on Mentoring bandwidth. The juniors remember who taught them.' },
  { id: 'transformation', role: 'risky', name: 'Lead a digital transformation', effort: 66, impact: 'high', successBonus: 25, failurePenalty: 15, readiness: 25, risky: true, unlockLevel: 3, effects: { clientScore: 15 },
    blurb: 'A three-year program sold in a quarter. Partner-making, if it lands.' },
];

const PE_PROJECTS = [
  { id: 'lbo', role: 'safe', name: 'Build the LBO model', effort: 25, impact: 'low', successBonus: 4, failurePenalty: 6, effects: { dealFlow: 4 },
    blurb: 'Three statements, a debt schedule, returns at five exit multiples.' },
  { id: 'confirmatory', role: 'visible', name: 'Run confirmatory diligence', effort: 42, impact: 'high', successBonus: 10, failurePenalty: 10, readiness: 6, effects: { dealFlow: 12 },
    blurb: 'Quality of earnings, legal, IT, management references.' },
  { id: 'icMemo', role: 'special', name: 'Write the investment committee memo', effort: 32, impact: 'high', successBonus: 8, failurePenalty: 8, readiness: 10,
    blurb: 'Sixty pages that the IC will tear apart in ninety minutes.' },
  { id: 'valueCreation', role: 'big', name: 'Portfolio value-creation plan', effort: 56, impact: 'high', successBonus: 14, failurePenalty: 12, readiness: 12, unlockLevel: 2,
    blurb: 'Pricing, procurement, a new CFO. EBITDA is the scoreboard.' },
  { id: 'lpDeck', role: 'repair', name: 'Prepare the LP update deck', effort: 28, impact: 'medium', successBonus: 4, failurePenalty: 4, readiness: 4, effects: { dealFlow: 20 },
    blurb: 'Keep the investors warm. Feeds deal flow and the next fund.' },
  { id: 'analystClass', role: 'citizenship', name: 'Recruit and train the analyst class', effort: 60, impact: 'medium', successBonus: 2, failurePenalty: 2, readiness: 10, usesCitizenship: true,
    blurb: 'Runs on Mentoring bandwidth. Superdays, then modelling boot camp.' },
  { id: 'proprietary', role: 'risky', name: 'Source a proprietary deal', effort: 64, impact: 'high', successBonus: 25, failurePenalty: 15, readiness: 25, risky: true, unlockLevel: 3, effects: { dealFlow: 40 },
    blurb: 'A founder who will not talk to bankers. If it closes, it is yours.' },
];

const ACADEMIA_PROJECTS = [
  { id: 'teaching', role: 'safe', name: 'Teach your course load', effort: 25, impact: 'low', successBonus: 4, failurePenalty: 6,
    blurb: 'Lectures, office hours, 180 midterms to grade.' },
  { id: 'paper', role: 'visible', name: 'Write a journal paper', effort: 42, impact: 'high', successBonus: 8, failurePenalty: 8, readiness: 6, effects: { researchProgress: 60 },
    blurb: 'Draft, co-author fights, submit. Moves you a paper closer.' },
  { id: 'grant', role: 'special', name: 'Write a grant proposal', effort: 34, impact: 'high', successBonus: 6, failurePenalty: 4, readiness: 8, grant: true,
    blurb: 'If it is in on time, a chance at two years of funding.' },
  { id: 'labSeries', role: 'big', name: 'Run a lab experiment series', effort: 56, impact: 'high', successBonus: 12, failurePenalty: 10, readiness: 10, unlockLevel: 1, effects: { researchProgress: 90 },
    blurb: 'Six months of data in three. The paper writes itself, almost.' },
  { id: 'committee', role: 'repair', name: 'Serve on the hiring committee', effort: 20, impact: 'low', successBonus: 3, failurePenalty: 2, readiness: 8,
    blurb: 'Read 300 applications. The department notices who does service.' },
  { id: 'phdStudents', role: 'citizenship', name: 'Supervise PhD students', effort: 60, impact: 'medium', successBonus: 2, failurePenalty: 2, readiness: 10, usesCitizenship: true, effects: { researchProgress: 30 },
    blurb: 'Runs on Mentoring bandwidth. Their papers carry your name.' },
  { id: 'monograph', role: 'risky', name: 'Write a monograph', effort: 70, impact: 'high', successBonus: 22, failurePenalty: 12, readiness: 25, risky: true, unlockLevel: 2, effects: { citations: 40 },
    blurb: 'The book that defines a field, or a manuscript in a drawer.' },
];

// Levels and money per industry. Industries are patches over the default:
// a variant states only what differs.
const DEFAULT_INDUSTRY = {
  id: 'tech',
  name: 'Technology',
  titles: ['Junior Engineer', 'Software Engineer', 'Senior Engineer', 'Staff Engineer', 'Engineering Manager', 'Director', 'VP Engineering', 'CTO'],
  salaries: [115000, 150000, 200000, 270000, 350000, 450000, 650000, 1200000],
  // Seats in the division by level. Senior is the biggest rung: the level
  // most engineers make and many stay at for good.
  seats: [10, 15, 16, 7, 5, 3, 2, 1],
  // How hard the typical peer works here, in hours a day.
  peerHours: 9,
  // Face time: the review credit for being seen working late, per hour
  // past 8, as a share of the score. Some cultures reward it more than the
  // work it produces.
  faceTimePerHour: 0.01,
  // How much say people have over their own work, 0..1. Characters who need
  // autonomy gain or lose motivation by it (see autonomyNeed).
  autonomy: 0.55,
  // How hard age bites the body and the mood here (see AGING), and when a
  // workplace starts to push older people out: from ageOutFrom, each year of
  // age adds ageOutPerYear to a colleague's chance of leaving each quarter,
  // and to someone's place on a layoff list. Tiers scale both.
  ageSensitivity: 1,
  ageOutFrom: 38,
  ageOutPerYear: 0.002,
  upOrOutQuarters: null,
  upOrOutBelowLevel: null,
  tenureFromLevel: null,
  contractQuarters: null,
  subStat: 'techDebt',
  projects: TECH_PROJECTS,
  // The dual ladder: at trackFromLevel you choose management or the expert
  // track; levels above it carry the track's titles. Same pay, same seats.
  trackFromLevel: 3,
  expertTitles: ['Senior Staff Engineer', 'Principal Engineer', 'Distinguished Engineer', 'Fellow'],
  // Bonuses and, in tech, stock grants.
  bonusShare: [0, 0.05, 0.12, 0.2, 0.25, 0.3, 0.4, 0.6],
};

export const INDUSTRIES = {
  tech: DEFAULT_INDUSTRY,
  consulting: {
    ...DEFAULT_INDUSTRY,
    id: 'consulting',
    name: 'Management Consulting',
    titles: ['Analyst', 'Consultant', 'Senior Consultant', 'Manager', 'Senior Manager', 'Principal', 'Partner', 'Managing Partner'],
    salaries: [95000, 130000, 180000, 250000, 350000, 500000, 800000, 1500000],
    seats: [18, 14, 10, 7, 5, 3, 2, 1],
    peerHours: 10.5,
    faceTimePerHour: 0.03,
    autonomy: 0.25,
    ageSensitivity: 1.2,
    ageOutFrom: 40,
    ageOutPerYear: 0.003,
    // Up or out: 16 quarters at a level below Principal and you are
    // counselled out.
    upOrOutQuarters: 16,
    upOrOutBelowLevel: 5,
    subStat: 'utilization',
    projects: CONSULTING_PROJECTS,
    expertTitles: ['Senior Expert', 'Distinguished Expert', 'Expert Partner', 'Senior Expert Partner'],
    bonusShare: [0.05, 0.1, 0.15, 0.2, 0.25, 0.35, 0.6, 1],
  },
  privateEquity: {
    ...DEFAULT_INDUSTRY,
    id: 'privateEquity',
    name: 'Private Equity',
    titles: ['Analyst', 'Associate', 'Senior Associate', 'Vice President', 'Principal', 'Director', 'Managing Director', 'Founding Partner'],
    salaries: [150000, 220000, 320000, 450000, 650000, 1000000, 1800000, 3500000],
    seats: [10, 8, 6, 4, 3, 2, 2, 1],
    peerHours: 12,
    faceTimePerHour: 0.045,
    autonomy: 0.15,
    ageSensitivity: 1.3,
    ageOutFrom: 42,
    ageOutPerYear: 0.003,
    upOrOutQuarters: 16,
    upOrOutBelowLevel: 4,
    subStat: 'dealFlow',
    projects: PE_PROJECTS,
    expertTitles: ['Operating Principal', 'Operating Director', 'Operating Partner', 'Senior Operating Partner'],
    bonusShare: [0.1, 0.2, 0.3, 0.5, 0.7, 1, 1.5, 2.5],
  },
  academia: {
    ...DEFAULT_INDUSTRY,
    id: 'academia',
    name: 'Education & Academia',
    titles: ['Postdoc', 'Assistant Professor', 'Associate Professor', 'Professor', 'Endowed Chair', 'Department Chair', 'Dean', 'Provost'],
    salaries: [55000, 85000, 110000, 150000, 180000, 230000, 300000, 450000],
    seats: [12, 10, 8, 7, 3, 2, 1, 1],
    peerHours: 9.5,
    faceTimePerHour: 0,
    // A university is full of the old: little age wear, and no age-out.
    autonomy: 0.9,
    ageSensitivity: 0.5,
    ageOutFrom: 99,
    ageOutPerYear: 0,
    upOrOutQuarters: null,
    // The tenure clock: an assistant professor gets 24 quarters, then
    // either tenure (no PIPs, no layoffs) or the door.
    tenureClockQuarters: 24,
    tenureFromLevel: 2,
    // Postdoc contracts end after 12 quarters.
    contractQuarters: 12,
    subStat: 'citations',
    projects: ACADEMIA_PROJECTS,
    // Academia: administration (chair, dean, provost) or research chairs.
    expertTitles: ['Endowed Chair', 'Distinguished Professor', 'University Professor', 'Institute Professor'],
    bonusShare: [0, 0, 0, 0, 0, 0, 0, 0],
  },
};

export const INDUSTRY_STATS = {
  techDebt: {
    label: 'Tech debt index',
    // Debt rises with delivery, faster when tired, and is paid down by
    // refactoring. At 100 a pager goes off on roughly one night in ten.
    growthPerCoreShare: 12,
    tiredGrowth: 1.5,
    naturalPaydown: 4,
    incidentChancePerDayAtFull: 0.1,
    // At full debt (6 incidents a quarter) this pulls the long-run health
    // level down ~15 points: a real cost of never refactoring, not a death.
    incidentHealth: 0.25,
    incidentMotivation: 0.15,
  },
  utilization: {
    label: 'Client utilization',
    // Billable hours over a standard week. Travel grows with it.
    travelHealthPerUtilization: 14,
    sweetSpotLow: 0.75,
    sweetSpotHigh: 1.05,
    // Where a sensible consultant aims: safely inside the sweet spot.
    target: 0.9,
    failedClientPenalty: 0.15,
  },
  dealFlow: {
    label: 'Deal flow velocity',
    sourcingWeight: 6,
    modellingWeight: 2,
    dealPerformance: 22,
    dealCarry: 0.15,
  },
  citations: {
    label: 'Citation index',
    // Research becomes papers through a pipeline; papers earn citations
    // for years after.
    researchPerPaper: 120,
    citationsPerPaperPerQuarter: 1.5,
    grantChancePerProposal: 0.35,
    grantOutputBoost: 0.15,
    tenureCitationBar: 60,
  },
};

// How the difficulty index (see tools/difficulty.js) is built and cut into
// ratings. Re-run the tool after changing a character and copy the new
// index and rating onto their card.
export const DIFFICULTY = {
  weights: { climb: 0.35, peak: 0.2, freedom: 0.15, strain: 0.1, ruin: 0.2 },
  // Breakdown + homeless share of careers, played at a fixed nine-hour pace without adapting, at which
  // ruin counts in full: how fragile the character is when the player is not careful.
  ruinSpan: 0.3,
  // Director + VP reach at which the climb counts as easy (1 or more of every career).
  easyReach: 1.2,
  lowPeak: 3.5,
  peakSpan: 3.5,
  earlyFire: 33,
  fireSpan: 15,
  strainSpan: 2,
  // Index cut-offs between ratings 1|2, 2|3, 3|4 and 4|5.
  bands: [0.25, 0.4, 0.58, 0.78],
  labels: { 1: 'Easy', 2: 'Fair', 3: 'Tough', 4: 'Hard', 5: 'Brutal' },
};

// The characters. Everyone in the game goes by first name and last
// initial. They differ only in these numbers; every mechanic is shared.
//   iq, pol              — the design's two stats
//   strainResistance     — share of long-hours health damage taken (1 = average)
//   exhaustionResistance — share of long-hours motivation drain taken
//   steadiness           — share of every motivation blow shrugged off
//   leadership           — readiness and promotion pull at manager levels (1 = average)
//   eventSavvy           — odds multiplier on political gambles in events
//   autonomyNeed         — how much motivation tracks the industry's autonomy
//   noveltyLift          — multiplier on the lift from landing a high-impact project
//   coreBonus, politicsBonus, relationshipBonus, networkingDrain,
//   networkingHealthDrain, deskWorkDrain/Limit, moonshot*, rigidManagerClash
//   difficulty           — 1 (easiest) to 5 (hardest) and difficultyIndex (0 to 1): from the
//                           simulation in tools/difficulty.js, which folds how rarely they reach
//                           Director/VP, how high they peak, how late they could retire and how
//                           much strain they take. Older note, the first measure: set from the
//                           outcome report's Director-or-higher rates across all
//                           industries (1 above ~55%, 2 around 35-45%, 3 under 10%)
//   gender               — 'female' or 'male': a few event cards speak to one or the other
// faceStyle: which toy face the character has (a key of FACE_STYLES below).
//   faceTweaks may override any field of the style for this one character.
// look: colours plus the features the portrait, office and cut scenes draw.
// The toy faces. Each is a recipe the 3D model reads: how big the head is
// (1 is a realistic head), the eyes (glossy | dot | bean | oval | sleepy),
// the mouth (smile | line | cat | dot), the nose (small | dot | none) and
// whether the eyes sit low on the face. Add one here and name it in a
// character's `faceStyle`; override single fields with `faceTweaks`.
export const FACE_STYLES = {
  glossy: { label: 'Big glossy', head: 1.22, eyes: 'glossy', mouth: 'smile', nose: 'small', lowEyes: true },
  dots: { label: 'Dots and a line', head: 1.18, eyes: 'dot', mouth: 'line', nose: 'none', lowEyes: false },
  beans: { label: 'Beans and a cat mouth', head: 1.2, eyes: 'bean', mouth: 'cat', nose: 'dot', lowEyes: true },
  anime: { label: 'Anime ovals', head: 1.05, eyes: 'oval', mouth: 'smile', nose: 'small', lowEyes: true },
  sleepy: { label: 'Sleepy lids', head: 1.1, eyes: 'sleepy', mouth: 'line', nose: 'small', lowEyes: false },
  small: { label: 'Small head', head: 0.95, eyes: 'dot', mouth: 'dot', nose: 'dot', lowEyes: false },
};

export const CHARACTERS = [
  {
    id: 'simon',
    // Share of university tuition and living costs the family pays; the rest is student loans.
    familySupport: 1,
    gender: 'male',
    difficulty: 3,
    difficultyIndex: 0.48,
    name: 'Simon C',
    mbti: 'INTP',
    iq: 145,
    pol: 100,
    archetype: 'Systems Thinker',
    blurb: 'Brilliant at solitary technical work and takes long hours well, but every hour of networking costs him health and mood. Climbs on output, if he can stand the politics up top.',
    traits: { coreBonus: 1.1, leadership: 0.8, industryFit: { tech: 1.15, academia: 1, consulting: 0.9, privateEquity: 0.9 }, networkingDrain: 45, networkingHealthDrain: 10, strainResistance: 0.6, exhaustionResistance: 0.65 },
    look: {
      faceStyle: 'dots',
      skin: '#f1d2b0', hair: '#121212', suit: '#2f3a4a', shirt: '#ffffff',
      face: 'narrow', hairStyle: 'sideSwept', brows: 'thickCurved', eyes: 'monolid', nose: 'soft', mouth: 'gentle',
    },
  },
  {
    id: 'jennifer',
    familySupport: 0.8,
    gender: 'female',
    difficulty: 3,
    difficultyIndex: 0.43,
    name: 'Jennifer B',
    mbti: 'ENFP',
    iq: 140,
    pol: 110,
    archetype: 'Charismatic Catalyst',
    blurb: 'Builds alliances fast and keeps going on long days, but long stretches of solo desk work sap her motivation. Climbs through people, if she keeps her spark.',
    traits: { relationshipBonus: 1.5, politicsBonus: 1.1, deskWorkDrain: 50, deskWorkLimit: 0.45, strainResistance: 0.6, exhaustionResistance: 0.65, industryFit: { privateEquity: 1.25, consulting: 1, tech: 0.95, academia: 0.85 } },
    look: {
      faceStyle: 'glossy',
      skin: '#f4d6b8', hair: '#0e0e0e', suit: '#4a3260', shirt: '#f3e8ee',
      face: 'soft', hairStyle: 'shoulderStraight', brows: 'soft', eyes: 'innerDouble', nose: 'delicate', mouth: 'smileTeeth',
    },
  },
  {
    id: 'chloe',
    familySupport: 1,
    gender: 'female',
    difficulty: 3,
    difficultyIndex: 0.5,
    name: 'Chloe C',
    mbti: 'ENTP',
    iq: 150,
    pol: 90,
    archetype: 'Disruptive Innovator',
    blurb: 'Huge capability, but she needs freedom and fun: long hours and rigid cultures drain her fast. Thrives in academia; corporate works if she guards her happiness.',
    traits: {
      moonshotUnlocked: true, moonshotLanding: 1.25, rigidManagerClash: 0.25, strainResistance: 1.35, exhaustionResistance: 1.4,
      autonomyNeed: 1, noveltyLift: 1.6, coreBonus: 1.05, industryFit: { academia: 1.35, tech: 0.9, consulting: 0.9, privateEquity: 0.85 },
    },
    look: {
      faceStyle: 'glossy',
      skin: '#f0cdaa', hair: '#1b1512', suit: '#25505a', shirt: '#fff6e8',
      face: 'round', hairStyle: 'ponytail', brows: 'soft', eyes: 'large', nose: 'soft', mouth: 'animated', glasses: 'thickBlack', cheeks: 'flushed',
    },
  },
  {
    id: 'joseph',
    familySupport: 0.25,
    gender: 'male',
    difficulty: 4,
    difficultyIndex: 0.75,
    name: 'Joseph J',
    mbti: 'ISTJ',
    iq: 130,
    pol: 95,
    archetype: 'The Average Joe',
    blurb: 'No special talents and no special weaknesses, but an even temper: setbacks sting him less than most. A steady, drama-free career is his to lose.',
    traits: { steadiness: 0.35 },
    look: {
      faceStyle: 'dots',
      skin: '#e2b893', hair: '#0e0e0e', suit: '#3b3b3b', shirt: '#dfe7f0',
      face: 'square', hairStyle: 'cleanShort', brows: 'straight', eyes: 'focused', nose: 'bridge', mouth: 'composed', glasses: 'aviator', stubble: true,
    },
  },
  {
    id: 'richard',
    familySupport: 1,
    gender: 'male',
    difficulty: 3,
    difficultyIndex: 0.48,
    name: 'Richard K',
    mbti: 'ENFJ',
    iq: 130,
    pol: 125,
    archetype: 'The Operator',
    blurb: 'Not the sharpest in the room, but he works the room: networking pays him back more than anyone, he plays office politics well, takes bad news in his stride, and works long hours like Simon.',
    traits: { strainResistance: 0.6, exhaustionResistance: 0.65, politicsBonus: 1.1, eventSavvy: 1.25, steadiness: 0.25 },
    look: {
      faceStyle: 'anime',
      skin: '#f4d6b8', hair: '#d4a73a', suit: '#1f3550', shirt: '#ffffff',
      face: 'square', hairStyle: 'sideSwept', brows: 'straight', eyes: 'focused', nose: 'bridge', mouth: 'smileTeeth',
    },
  },
  {
    id: 'christian',
    familySupport: 0.85,
    gender: 'male',
    difficulty: 2,
    difficultyIndex: 0.27,
    name: 'Christopher C',
    mbti: 'INTJ',
    iq: 150,
    pol: 80,
    archetype: 'The Machine',
    blurb: 'Can work brutal hours for years without burning out, and out-produces everyone. But output is not leadership: management doors open for him no faster than for anyone.',
    traits: { strainResistance: 0.3, exhaustionResistance: 0.3, coreBonus: 1.1, leadership: 0.6 },
    look: {
      faceStyle: 'dots',
      skin: '#f4d1b8', hair: '#2a1d14', suit: '#2e3a2e', shirt: '#e6eef8',
      face: 'narrow', build: 'thin', hairStyle: 'long', brows: 'thickCurved', eyes: 'focused', nose: 'soft', mouth: 'composed',
    },
  },
  {
    id: 'adam',
    familySupport: 0.9,
    gender: 'male',
    difficulty: 1,
    difficultyIndex: 0.17,
    name: 'Adam W',
    mbti: 'ENTJ',
    iq: 145,
    pol: 145,
    archetype: 'The Natural Leader',
    blurb: 'Sharp, political, and made for leadership: people follow him and promotion committees like him. The best shot at the top chair, if he keeps his health.',
    traits: { leadership: 1.2, politicsBonus: 1.15, relationshipBonus: 1.25, eventSavvy: 1.2, coreBonus: 1.3, industryFit: { privateEquity: 1.25, consulting: 1.1, tech: 0.9, academia: 0.9 } },
    look: {
      faceStyle: 'sleepy',
      skin: '#f2d1b3', hair: '#7a4a2a', suit: '#202a44', shirt: '#ffffff',
      face: 'structured', hairStyle: 'cleanShort', brows: 'thickCurved', eyes: 'large', nose: 'bridge', mouth: 'gentle',
    },
  },
  {
    id: 'eve',
    familySupport: 0.3,
    gender: 'female',
    difficulty: 4,
    difficultyIndex: 0.76,
    name: 'Eve M',
    mbti: 'ISFJ',
    iq: 125,
    pol: 100,
    archetype: 'The Steady Hand',
    blurb: 'Much like an average Joe, calm when things go wrong, but long hours wear her down quickly. A good career at a sane pace.',
    traits: { steadiness: 0.45, strainResistance: 1.35, exhaustionResistance: 1.35, industryFit: { academia: 1.15, consulting: 1.05 } },
    look: {
      faceStyle: 'beans',
      skin: '#c99a76', hair: '#151515', suit: '#5a3f4e', shirt: '#fbf3f6',
      face: 'soft', hairStyle: 'long', brows: 'soft', eyes: 'innerDouble', nose: 'delicate', mouth: 'gentle',
    },
  },
  {
    id: 'chaitravi',
    familySupport: 0.8,
    gender: 'female',
    difficulty: 2,
    difficultyIndex: 0.32,
    name: 'Chaitravi D',
    mbti: 'ESFJ',
    iq: 140,
    pol: 150,
    archetype: 'The People Leader',
    blurb: 'Warm, magnetic and very good at politics. She keeps sane hours and builds the relationships that carry a whole organisation. Her ladder is management: people follow her up it.',
    traits: { politicsBonus: 1.08, relationshipBonus: 1.6, eventSavvy: 1.35, leadership: 1.15, coreBonus: 0.75, strainResistance: 0.7, exhaustionResistance: 0.8, industryFit: { consulting: 1.15, privateEquity: 1.1, tech: 1, academia: 0.95 } },
    look: {
      faceStyle: 'glossy',
      skin: '#9a6a46', hair: '#1b1512', suit: '#5a2f55', shirt: '#fbf3f6',
      face: 'round', hairStyle: 'ponytail', brows: 'soft', eyes: 'large', nose: 'delicate', mouth: 'smileTeeth',
    },
  },
  {
    id: 'bill',
    familySupport: 0.7,
    gender: 'male',
    difficulty: 5,
    difficultyIndex: 0.88,
    name: 'Bill M',
    mbti: 'ISTP',
    iq: 145,
    pol: 70,
    archetype: 'The Grumpy Nerd',
    blurb: 'Blunt, honest and brilliant at the hard technical thing. A moonshot to principal engineer is within reach, but he will not play politics and cannot stand networking. Without rest and the right job, he burns out and loses everything.',
    traits: { moonshotUnlocked: true, moonshotLanding: 1.35, coreBonus: 1.1, baseMood: -24, politicsBonus: 0.5, relationshipBonus: 0.4, eventSavvy: 0.5, networkingDrain: 70, networkingHealthDrain: 14, rigidManagerClash: 0.8, exhaustionResistance: 0.4, steadiness: -0.4, autonomyNeed: 1.3, industryFit: { tech: 1.05, academia: 0.95, consulting: 0.85, privateEquity: 0.8 } },
    look: {
      faceStyle: 'dots',
      skin: '#f4d6b8', hair: '#6b4a2e', suit: '#4a4f58', shirt: '#e6eef8', glasses: 'thickBlack',
      face: 'square', hairStyle: 'cleanShort', brows: 'thickCurved', eyes: 'focused', nose: 'bridge', mouth: 'composed',
    },
  },
];

// Company tiers. Every employer has one; it sets how the shared rules run
// there. Values are multipliers on the industry's own numbers unless noted.
//   reviewEvery      — quarters between formal reviews (ratings, PIPs,
//                      promotions, decisions use the period's average)
//   pipBelowMedian   — how far behind the median a bottom rating must be to
//                      become a PIP (higher means more PIPs)
//   growthPerYear    — seats added a year (more chairs, more promotions)
//   quitMultiplier   — how often people leave (more chairs open above)
//   politicsWeight   — how much politics counts in output, readiness and
//                      promotion
//   pay, bonus       — multipliers on salary bands and bonuses
//   payCatchUp       — multiplier on how fast pay closes on its target
//   layoffMultiplier — how often layoffs come
//   peerHoursOffset  — the culture's hours relative to the industry's
//   seatScale        — the division's size relative to the industry's
//   ageSensitivity   — multiplier on how hard age bites body and mood
//   ageOut           — multiplier on how fast older people are pushed out
//   upOrOut          — multiplier on the industry's up-or-out clock, or 0
//                      for none: elite firms enforce it, steady ones do not
export const COMPANY_TIERS = {
  aggressive: {
    name: 'High-growth', reviewEvery: 1, pipBelowMedian: 0.9, growthPerYear: 0.04, quitMultiplier: 1.4,
    politicsWeight: 0.8, pay: 1.35, bonus: 3, payCatchUp: 1.4, layoffMultiplier: 1.3, peerHoursOffset: 0.75, seatScale: 1, upOrOut: 1, ageSensitivity: 1.25, ageOut: 2,
    blurb: 'Quarterly reviews, the most PIPs, fast promotions as it grows, and the best pay.',
  },
  mid: {
    name: 'Established', reviewEvery: 2, pipBelowMedian: 0.85, growthPerYear: 0.015, quitMultiplier: 1,
    politicsWeight: 1, pay: 1, bonus: 1, payCatchUp: 1, layoffMultiplier: 1, peerHoursOffset: 0, seatScale: 1, upOrOut: 1.5, ageSensitivity: 1, ageOut: 1,
    blurb: 'Reviews twice a year, some growth, some politics.',
  },
  stable: {
    name: 'Steady', reviewEvery: 4, pipBelowMedian: 0.78, growthPerYear: 0, quitMultiplier: 0.6,
    politicsWeight: 1.4, pay: 0.85, bonus: 0.3, payCatchUp: 0.7, layoffMultiplier: 0.7, peerHoursOffset: -0.5, seatScale: 1, upOrOut: 0, ageSensitivity: 0.75, ageOut: 0.25,
    blurb: 'Annual reviews, few PIPs, slow promotions, and politics that count.',
  },
  startup: {
    name: 'Startup', reviewEvery: 2, pipBelowMedian: 0.85, growthPerYear: 0.1, quitMultiplier: 1.3,
    politicsWeight: 0.4, pay: 0.8, bonus: 0, payCatchUp: 1, layoffMultiplier: 1.6, peerHoursOffset: 1, seatScale: 0.35, upOrOut: 0, ageSensitivity: 1.2, ageOut: 1.5,
    blurb: 'Below-market pay plus equity, little politics, and a real chance it folds.',
    // Each quarter: chance the startup folds (about half within five years),
    // or is acquired (the equity pays out salary × equityMultiple).
    failPerQuarter: 0.03,
    exitPerQuarter: 0.012,
    equityMultiple: [1, 10],
    // One exit in this many is a unicorn: equity worth this many years of salary.
    unicornChance: 0.12,
    unicornMultiple: [35, 120],
  },
};

// Which tiers each industry's employers come in, by weight.
export const TIER_MIX = {
  tech: { startup: 20, aggressive: 25, mid: 35, stable: 20 },
  consulting: { aggressive: 30, mid: 50, stable: 20 },
  privateEquity: { aggressive: 30, mid: 50, stable: 20 },
  academia: { aggressive: 30, mid: 40, stable: 30 },
};

// Each year a company may move one tier: high-growth firms mature, steady
// ones get shaken up; the market tilts it.
export const TIER_SHIFT = {
  chancePerYear: 0.06,
};

// How the two tracks are judged above the fork. Management's weight moves
// from individual output to influence and people as the chair rises
// (mix 0 at the fork, 1 four levels above it); experts are judged on output.
export const TRACKS = {
  management: {
    name: 'Management',
    coreWeightDrop: 0.4,
    politicalWeightGain: 2,
    peopleWeight: 0.6,
    readinessPolitics: 1.3,
    promotionPolitics: 1.5,
  },
  expert: {
    name: 'Expert',
    coreWeightDrop: 0,
    politicalWeightGain: -0.5,
    peopleWeight: 0,
    readinessPolitics: 0.6,
    promotionPolitics: 0.3,
  },
};

// Holidays: paid time off covers the first fifteen days a year; anything
// longer is unpaid. A day away recovers half again as fast as resting at
// work, and travel costs money. Past two weeks, your manager notices.
export const HOLIDAY = {
  ptoDaysPerYear: 15,
  options: [5, 10, 20],
  recoveryBoost: 1.5,
  costPerDay: 220,
  alignmentCostPerWeekPastTwo: 0.03,
};

// FIRE: financially independent once net worth covers 25 years of spending
// (the 4% rule). The game asks, at most once every two years.
export const FIRE = {
  // The 4% rule (25 years of spending) holds for a retirement starting near
  // fullRuleAge; a longer one needs a safer withdrawal rate, so each year
  // earlier adds to the multiple: about 33 years of spending at 40.
  yearsOfSpending: 25,
  fullRuleAge: 60,
  extraYearsPerYearEarly: 0.25,
  // Retired, the commute, the work wardrobe, the childcare of a two-career
  // household and the lifestyle that went with the job fall away: a FIRE
  // budget is this share of what the working life spent.
  retiredSpendingShare: 0.75,
  askEveryQuarters: 8,
  minimumAge: 24,
};

// What a peer's personality looks like, drawn per agent.
export const PEERS = {
  // The average colleague is Joseph: IQ 130, political sense about 100.
  // Each level up is a further filter.
  iqMean: 130,
  iqPerLevel: 1,
  iqDeviation: 10,
  polMean: 100,
  polDeviation: 20,
  rigidManagerChance: 0.35,
  // Ambition, 0..1. Colleagues competing for promotions are career-minded:
  // few coast, so a focused player is average among them, not a star.
  ambitionRange: [0.45, 0.95],
};

// University, the stage before the career (see src/sim/school.js). Four
// turns a year on the academic calendar; a term's drift on the body and mood
// scales with its length, because a day costs the same wherever it falls.
export const SCHOOL = {
  // Freshmen arrive at 18; four undergraduate years end at the career's start age.
  startAge: 18,
  // Fall and spring are full semesters; winter break is short; summer sits between.
  // Each term's chance of an opening card and of a mid-term card: semesters
  // are dense, winter break is quiet, summer opens with its own choice.
  terms: [
    { id: 'fall', name: 'Fall Semester', days: 60, semester: true, eventChance: 0.85, lifeEventChance: 0.6 },
    { id: 'winter', name: 'Winter Break', days: 20, semester: false, eventChance: 0.3, lifeEventChance: 0.15 },
    { id: 'spring', name: 'Spring Semester', days: 60, semester: true, eventChance: 0.85, lifeEventChance: 0.6 },
    { id: 'summer', name: 'Summer', days: 40, semester: false, eventChance: 0.3, lifeEventChance: 0.35 },
  ],
  degreeYears: { undergrad: 4, master: 2, phd: 5 },
  // Life cards from the rest of the deck still come at university, at this
  // share of their weight, so the school's own cards dominate.
  otherLifeCardShare: 0.35,
  // Majors: a small nudge to what school can change (skill, or the circle of
  // friends, never IQ or politics, which would be a head start for life), the
  // industries whose employers read the degree, and the department's fields:
  // its professors all work in these.
  majors: {
    computerScience: { id: 'computerScience', name: 'Computer Science', modifiers: { skill: 2 }, industries: ['tech'], labs: ['ai', 'systems', 'theory'] },
    economics: { id: 'economics', name: 'Economics', modifiers: { social: 5 }, industries: ['consulting', 'privateEquity'], labs: ['markets', 'development', 'finance'] },
    physics: { id: 'physics', name: 'Physics', modifiers: { skill: 2 }, industries: ['academia', 'tech'], labs: ['condensedMatter', 'astro', 'particles'] },
    biology: { id: 'biology', name: 'Biology', modifiers: { skill: 1, social: 2 }, industries: ['academia'], labs: ['genomics', 'neuroscience', 'ecology'] },
    english: { id: 'english', name: 'English', modifiers: { social: 5 }, industries: ['consulting'], labs: ['humanities', 'literature', 'linguistics'] },
  },
  // The default industry is tech, so the default major is the one that feeds it.
  defaultMajor: 'computerScience',
  // What the department's professors research, and the projects a lab hands a student.
  labAreas: {
    ai: { name: 'machine learning', projects: ['a benchmark nobody has gamed yet', 'pruning a model to fit on a phone', 'why the loss spikes at step 40,000'] },
    systems: { name: 'distributed systems', projects: ['a cache that survives a datacenter fire', 'tail latency in a toy database'] },
    theory: { name: 'theory of computation', projects: ['a lower bound nobody believes yet', 'a faster algorithm for a problem nobody has'] },
    markets: { name: 'behavioural economics', projects: ['how tipping screens change tips', 'a field experiment on late fees'] },
    development: { name: 'development economics', projects: ['cash transfers in forty villages', 'what a new road does to a market town'] },
    finance: { name: 'financial economics', projects: ['why small stocks beat big ones, sometimes', 'a century of bank runs in one spreadsheet'] },
    condensedMatter: { name: 'condensed matter physics', projects: ['a thin film that should not superconduct', 'calibrating a cryostat, mostly'] },
    astro: { name: 'astrophysics', projects: ['a hundred nights of a star that flickers', 'simulating a galaxy on a borrowed cluster'] },
    particles: { name: 'particle physics', projects: ['a detector calibration with three thousand authors', 'searching for a bump that is probably noise'] },
    genomics: { name: 'genomics', projects: ['a gene that only matters in fruit flies at night', 'cleaning ten years of sequencing data'] },
    neuroscience: { name: 'neuroscience', projects: ['how mice decide to stop exploring', 'sleep spindles in a hundred hours of EEG'] },
    ecology: { name: 'ecology', projects: ['counting beetles in a meadow, every week, for a year', 'why one pond has frogs and the next has none'] },
    humanities: { name: 'digital humanities', projects: ['counting who speaks in Victorian novels', 'a database of lost letters'] },
    literature: { name: 'modern literature', projects: ['the editor who cut a famous novel in half', 'a poet nobody has read since 1931'] },
    linguistics: { name: 'linguistics', projects: ['how a city\'s accent moved in fifty years', 'a grammar of a language with forty speakers'] },
  },
  // Year-of-study gates: a card's weight in years 1..4 (later years use the last).
  // Freshmen settle in and find clubs; recruiting opens sophomore year; labs
  // mostly from junior year; senior year is the job hunt and applications.
  yearWeights: {
    settling: [3, 0.3, 0, 0],
    clubs: [2.5, 1, 0.4, 0.2],
    recruiting: [0, 0.6, 1.5, 1.2],
    lab: [0.05, 0.2, 1.5, 1.2],
    senior: [0, 0, 0.15, 2.5],
  },
  // Internships open the summer after sophomore year (yearOfStudy 2); the
  // chance of landing one by year, plus this much per GPA point above 3.0,
  // plus any lift from the career fair. Below the GPA floor nobody calls back.
  internship: { fromYear: 2, minGpa: 2.5, chanceByYear: [0, 0.35, 0.6, 0.7], referenceGpa: 3.0, perGpaPoint: 0.25, fairBoost: 0.15, floor: 0.05, cap: 0.92 },
  // An internship teaches the job itself, near the job's learning rate.
  internshipLearnRate: 0.8,
  // Summer: each choice sets the term's plan. Courses cost a public
  // university's summer tuition for two classes and are graded; a research
  // summer pays a stipend like an REU's; a summer job pays a little.
  summer: {
    plans: {
      internship: { hours: 9, shares: [0.65, 0, 0.2, 0.15] },
      courses: { hours: 8, shares: [0.7, 0, 0.1, 0.2] },
      research: { hours: 8.5, shares: [0.15, 0.6, 0.1, 0.15] },
      break: { hours: 6, shares: [0.1, 0, 0.4, 0.5] },
      job: { hours: 8, shares: [0.5, 0, 0.2, 0.3] },
    },
    coursesCost: 3000,
    researchStipend: 5000,
    jobPay: 4000,
    breakMotivation: 8,
    // A summer research program takes students who could not get a lab by email.
    programBonus: 0.1,
    researchFromYear: 3,
  },
  // Cold-emailing a professor: a base chance, plus GPA above 3.0, the
  // relationship, and a major that fits the lab, scaled by year (professors
  // rarely take freshmen) and kept within bounds.
  coldEmail: { base: 0.2, referenceGpa: 3.0, perGpaPoint: 0.3, perRelationship: 0.004, majorFit: 0.2, byYear: [0.25, 0.5, 1, 1], floor: 0.03, cap: 0.85, assumedGpa: 3.0 },
  // Research: progress per unit of research output in a lab; a full bar
  // publishes a paper. A research summer (~0.6) plus two semesters at a
  // fifth of the day (~0.3 each) is about one paper; a tenth of the day
  // alone takes most of two years.
  researchRate: 0.0028,
  // Lab work is taken for credit, as independent study: in a lab, this share
  // of research output counts toward the term's grade as well.
  researchCredit: 0.5,
  // Clubs: up to three; each lifts classmate relationships and the social
  // circle by Clubs/Social time (SOCIAL.politicsGain is 12 for comparison).
  clubs: [
    { id: 'debate', name: 'the debate society' },
    { id: 'consulting', name: 'the consulting club' },
    { id: 'hackers', name: 'the hackathon team' },
    { id: 'rowing', name: 'the rowing club' },
    { id: 'acappella', name: 'an a cappella group' },
    { id: 'paper', name: 'the student newspaper' },
    { id: 'chess', name: 'the chess club' },
    { id: 'volunteers', name: 'a tutoring volunteers group' },
  ],
  maxClubs: 3,
  clubRelationshipBonus: 0.5,
  clubSocialGain: 8,
  // Academic standing: cumulative GPA under this puts a student on
  // probation; a second probation semester in a row is expulsion. A
  // freshman's first semester under the line is only an academic warning,
  // as at most universities.
  probationGpa: 2.0,
  // A steady student whose cumulative GPA is within this of the probation
  // line sees it on the transcript and studies harder (the bots do too).
  catchUpMargin: 0.4,
  warningOnlySemesters: 1,
  expelAfterProbations: 2,
  // The department the player knows by name; the rest of the student body is never simulated.
  department: { professors: 4, classmates: 6 },
  // Students go to a school that fits them, so classmates are drawn around
  // the player's own IQ: the curve then ranks effort and luck, not the
  // character card (at a fixed mean of 130, the 125-150 cast all graded 3.9).
  classmateIq: { offsetFromPlayer: 0, deviation: 10 },
  // Most students spend a little over a standard day on school, 45 to 75% of
  // it studying by ambition: about two thirds on average, as a steady
  // student does, so steady study sits at the class median (a GPA near 3.3).
  classmateHours: { mean: 8.5, deviation: 1 },
  classmateStudyShare: [0.45, 0.75],
  professorAge: [34, 66],
  professorIq: { mean: 140, deviation: 8 },
  // Grades are curved against the whole class, which the classmates sample;
  // the spread never falls under this share of the class mean.
  gradeSpreadFloor: 0.1,
  // Luck on exam day: a term's study score is scaled by a normal draw of this spread.
  gradeLuck: 0.08,
  // Class percentile to grade points, linear between points. The median US
  // college GPA is about 3.2; the top tenth of a class earns straight As.
  gradeCurve: [[0, 1.7], [0.1, 2.3], [0.3, 3.0], [0.5, 3.3], [0.75, 3.7], [0.92, 4.0]],
  // Coursework teaches the field, not the job: school learning counts at this
  // share, from a freshman skill of 2, so a steady graduate arrives with about
  // the skill a direct starter has (SKILL.startMean: a CS major, +2, at ~20.7;
  // a major that lifts the social circle instead at ~19) and nobody who skips
  // school is behind.
  startSkill: 2,
  skillLearnRate: 0.4,
  // Relationships at school: clubs and social time win classmates, research
  // time wins the advisor (same 5% decay a term as colleagues). A gain counts
  // per tenth of the day (perShare) and scales with hours against a standard
  // eight-hour day.
  relationships: { classmateGain: 2, advisorGain: 3, decay: 0.05, perShare: 10, standardHours: 8 },
  // A freshman's first plan: half the day studying, a little research
  // reading, the rest friends and rest. A standard day plus a half hour.
  startPlan: { hours: 8.5, shares: [0.5, 0.1, 0.2, 0.2] },
  // A student sets their own hours and picks their classes: as much freedom
  // as an academic has (INDUSTRIES.academia.autonomy), for those who need it.
  autonomy: 0.7,
  // A semester's transcript lands like a review (the career's moodFromRating):
  // [lowest term GPA, mood]. Straight As feel a little short of "exceeds" (a transcript is not a raise); under a C, like a bad review.
  gradeMood: [[3.7, 2], [3.0, 1], [2.0, 0], [0, -6]],
  // The family cushion a direct starter has (MONEY.startSavings), held from 18.
  startSavings: 12000,
  // Net price after grants at a public university: tuition, then room,
  // board and books beyond what a campus job covers. Spread evenly over the
  // four terms; the family pays its share (familySupport on the character).
  tuitionPerYear: 8000,
  livingPerYear: 8000,
  // Federal student loans, about 5.5% a year, not the credit rate on other debt.
  loanInterestPerQuarter: 0.014,
  // A paid internship summer: about $20 an hour for ten weeks, after tax.
  internshipPayPerTerm: 12000,
  // Term-time pay: a library desk job (ten hours a week at $15 for ten weeks)
  // and grading for a course (a grader's flat stipend).
  campusJobPay: 1500,
  graderPay: 2000,
  // A competition (hackathon, case competition, poster prize): a base chance,
  // plus skill above a sophomore's (10) and IQ above a strong student's
  // (120); the rest of the field is strong too, so even the best win at most 60%.
  competition: { base: 0.15, referenceSkill: 10, perSkillPoint: 1 / 60, referenceIq: 120, perIqPoint: 1 / 200, floor: 0.05, cap: 0.6 },
  // The campus-job card comes up more for students who pay more of their own way.
  campusJobWeight: { base: 0.8, perLoanShare: 1 },
  // Grad school (a master's or a PhD) runs on the same terms. Its own year
  // shifts, by degree: coursework, then qualifying exams (PhD), research and
  // the thesis. A card's weight in each year; later years use the last.
  gradYearWeights: {
    master: { coursework: [2.5, 1], quals: [0, 0], research: [0.6, 1.2], thesis: [0.2, 2.5], conference: [0.3, 0.8] },
    phd: { coursework: [2.5, 1, 0, 0, 0], quals: [0.2, 2.5, 0.5, 0, 0], research: [0.5, 1, 2, 2, 1.5], thesis: [0, 0, 0.3, 1.2, 3], conference: [0.1, 0.5, 1.2, 1.5, 1.2] },
  },
  grad: {
    // Grades only in the coursework years; a PhD is judged by quals and papers after that.
    gradedYears: { master: 2, phd: 2 },
    // A grad student's day: coursework years study first, with lab work for
    // credit; research years live in the lab.
    plans: {
      coursework: { hours: 9, shares: [0.5, 0.3, 0.1, 0.1] },
      research: { hours: 9, shares: [0.15, 0.6, 0.1, 0.15] },
    },
    // A grad paper is first-author work: a full bar takes this much longer than an undergraduate's.
    researchRate: { master: 0.6, phd: 0.5 },
    // Net tuition for a public master's; living as an undergraduate's, shared
    // with the family the same way. A PhD waives tuition, the department pays
    // a stipend that covers a grad student's full living costs, and the family pays nothing.
    masterTuitionPerYear: 16000,
    phdLivingPerYear: 34000,
    // Internships open from the first summer of grad school at this chance (plus GPA, as undergrad).
    internshipChance: 0.6,
    // The qualifying exam: sat from the second year, every semester until
    // passed; a second fail ends the PhD with a master's ("mastering out").
    // The chance is a base, plus skill above a new graduate's (SKILL.startMean),
    // plus grades above the median, plus months of study.
    quals: { year: 2, attempts: 2, base: 0.45, perSkillPoint: 0.01, referenceSkill: 20, perGpaPoint: 0.25, studyBonus: 0.2, floor: 0.15, cap: 0.95 },
  },
  // Admission: a base chance by degree, plus GPA above the median, papers
  // (which count heavily for a PhD), the advisor's letter, and whether the
  // student applied in the fall of senior year (late applications fare worse).
  // Calibrated so a strong record (a paper, a GPA near 3.5) is more likely
  // admitted than not, and most academia-minded steady students reach a PhD.
  admission: {
    master: { base: 0.55, perGpaPoint: 0.35, perPaper: 0.1 },
    phd: { base: 0.3, perGpaPoint: 0.35, perPaper: 0.25 },
    medianGpa: 3.3,
    perAdvisorRelationship: 0.002,
    appliedBonus: 0.1,
    lateApplication: -0.1,
    // A senior thesis is a writing sample a committee can read.
    thesisBonus: 0.1,
    floor: 0.02,
    cap: 0.95,
  },
  // A PhD pays no tuition and a stipend that covers living.
  phdStipendPerYear: 36000,
  // The first offers. The record moves the employer tiers on offer, a step
  // at most: the median record (and a direct start) gets every tier but the
  // best-paying one; a strong record adds it; a weak one loses the next one
  // too; an expelled student gets the lowest-paying tier only. Nothing after
  // the first job reads the record. medianRecord is the steady bots' median
  // graduate (GPA ~3.3, an internship half the time, no papers, a department that likes them
  // at about 30: network is the mean relationship across the department).
  offers: {
    medianRecord: { gpa: 3.3, internships: 0.5, papers: 0, network: 30, jobHunt: null, expelled: false },
    perGpaPoint: 0.8,
    perInternship: 0.3,
    perPaper: 0.35,
    perNetworkPoint: 0.01,
    preparedBonus: 0.2,
    strongScore: 0.6,
    weakScore: -0.6,
  },
};
