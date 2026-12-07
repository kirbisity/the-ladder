// University: the cards of a student's year. What a card offers depends on
// the term (semesters are busy, winter is quiet, summer opens with a big
// choice) and on the year of study (SCHOOL.yearWeights): freshmen settle in,
// sophomores start recruiting, juniors find labs, seniors hunt for jobs and
// apply to grad school. Grades feel a card through the term's
// performanceMultiplier (scaleQuarter), which gradeSemester reads.

import { SCHOOL, INDUSTRIES, COMPANY_TIERS } from '../../config.js';
import { spend, scaleQuarter, bumpRelationship, setPlan, formatMoney, clamp, record } from './helpers.js';
import { bumpSocial } from '../family.js';
import {
  termOf, yearOfStudy, yearWeight, majorOf, majorFits, faculty, coldEmailChance, internshipChance, internshipOpen,
  startInternship, joinLab, joinClub, clubName, inGradSchool, advisorOf, admissionChance, qualsChance, sitQualifyingExam, familyShare, earn,
  workforceFields, defaultField, chooseNextStep, settleFirstJob, lowestTier,
} from '../school.js';

const termIs = (game, id) => termOf(game).id === id;
const semester = (game) => termOf(game).semester;
const gpaOf = (game) => game.school.gpa ?? SCHOOL.coldEmail.assumedGpa;
const classmates = (game) => game.school.people.filter((person) => person.role === 'classmate');
const personById = (game, id) => game.school.people.find((person) => person.id === id);
const surname = (person) => person.name.split(' ').slice(-1)[0];
const professorName = (person) => `Professor ${surname(person)}`;
const firstName = (person) => person.name.split(' ')[0];
const areaName = (area) => SCHOOL.labAreas[area]?.name ?? 'their field';
const percent = (chance) => `${Math.round(chance * 100)}%`;
/** "A Physics degree", "An Economics degree". */
const withArticle = (word) => `${/^[AEIOU]/i.test(word) ? 'An' : 'A'} ${word}`;

/** A card weight that is zero outside school, or outside the degrees named. */
const atLevels = (levels) => (weigh) => (game) => (game.school && levels.includes(game.school.level) ? weigh(game) : 0);
const inSchool = atLevels(['undergrad', 'master', 'phd']);
const inUndergrad = atLevels(['undergrad']);
const inGrad = atLevels(['master', 'phd']);
/** Whether the student is taking classes: every undergraduate year, and grad school's coursework years. */
const inClass = (game) => !inGradSchool(game) || yearOfStudy(game) <= SCHOOL.grad.gradedYears[game.school.level];

function bumpAll(game, people, amount) {
  for (const person of people) bumpRelationship(person, amount, game);
}

function setSummer(game, kind) {
  game.school.summer = kind;
  setPlan(game, { ...SCHOOL.summer.plans[kind] });
}

/** A professor to write to: one whose lab fits the major, if any. */
function likelyProfessor(game, random) {
  const fitting = faculty(game).filter((person) => majorFits(game, person.area));
  return random.pick(fitting.length ? fitting : faculty(game));
}

function summerJob(game, why) {
  setSummer(game, 'job');
  return `${why} You spend the summer at a frozen-yogurt counter for ${formatMoney(SCHOOL.summer.jobPay)}. You learn a lot about people.`;
}

/** What summer courses cost the student: the family pays its share, as for the rest of school. */
const coursesCost = (game) => SCHOOL.summer.coursesCost * (1 - familyShare(game));

const summerCourses = (game) => ({
  label: coursesCost(game) > 0 ? `Take summer courses (${formatMoney(coursesCost(game))})` : 'Take summer courses (your family pays)', tag: 'safe', apply: (innerGame) => {
    spend(innerGame, coursesCost(innerGame));
    setSummer(innerGame, 'courses');
    return 'Two classes in eight weeks, in a half-empty lecture hall with the air conditioning on full.';
  },
});

const summerInternship = {
  label: 'Apply for internships', tag: 'ambitious', available: internshipOpen, apply: (game, data, random) => {
    const chance = internshipChance(game);
    if (!random.chance(chance)) return summerJob(game, `Forty applications, three phone screens, no offer. (${percent(chance)} chance.)`);
    startInternship(game);
    setSummer(game, 'internship');
    return `An offer: a paid summer internship, ${formatMoney(SCHOOL.internshipPayPerTerm)} after tax, and a badge with your photo on it. (${percent(chance)} chance.)`;
  },
};

const summerResearch = (game, tag) => ({
  label: game.school.lab ? 'Research full time in the lab' : 'Apply to a summer research program', tag,
  available: (innerGame) => Boolean(innerGame.school.lab) || yearOfStudy(innerGame) >= SCHOOL.summer.researchFromYear,
  apply: (innerGame, data, random) => {
    if (innerGame.school.lab) {
      setSummer(innerGame, 'research');
      const pay = innerGame.school.level === 'phd' ? 'your stipend' : `a ${formatMoney(SCHOOL.summer.researchStipend)} stipend`;
      return `Full days on ${innerGame.school.lab.project}, ${pay}, and a desk by the broken centrifuge.`;
    }
    const professor = likelyProfessor(innerGame, random);
    const chance = clamp(coldEmailChance(innerGame, professor) + SCHOOL.summer.programBonus, 0, SCHOOL.coldEmail.cap);
    if (!random.chance(chance)) return summerJob(innerGame, `The program takes twelve students from four hundred. You are not one of them. (${percent(chance)} chance.)`);
    joinLab(innerGame, professor);
    setSummer(innerGame, 'research');
    return `${professorName(professor)} takes you for the summer in ${areaName(professor.area)}. Your project: ${innerGame.school.lab.project}. (${percent(chance)} chance.)`;
  },
});

const summerBreak = {
  label: 'Take a real break', tag: 'rest', apply: (game) => {
    game.player.motivation += SCHOOL.summer.breakMotivation;
    game.player.health += 3;
    setSummer(game, 'break');
    return 'Home, old friends, long afternoons. You read a novel nobody assigned.';
  },
};

const SUMMER_CHOICE = {
  id: 'summerChoice',
  category: 'arc',
  scope: 'school',
  title: 'The summer',
  text: (game) => `Ten weeks with no classes. Year ${yearOfStudy(game)}, cumulative GPA ${game.school.gpa?.toFixed(2) ?? 'not yet'}. Everyone on your floor has a plan, or says they do.`,
  // A PhD student's summer is the lab's by default; everyone else's starts with courses.
  choices: (game) => (game.school.level === 'phd'
    ? [summerResearch(game, 'safe'), summerInternship, summerBreak]
    : [summerCourses(game), summerInternship, summerResearch(game, 'bold'), summerBreak]),
};

const DEGREE_NAMES = { undergrad: 'bachelor\'s degree', master: 'master\'s', phd: 'PhD' };
const fieldName = (id) => INDUSTRIES[id].name;
const COMPANY_TIER_NAMES = Object.fromEntries(Object.entries(COMPANY_TIERS).map(([id, tier]) => [id, tier.name]));
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The workforce fields, the default one first. */
function fieldsInOrder(game) {
  const first = defaultField(game);
  return [first, ...workforceFields().filter((id) => id !== first)];
}

function workChoice(game, industryId, index) {
  return {
    label: `Start work in ${fieldName(industryId)}`, tag: index === 0 ? 'safe' : 'bold', field: industryId,
    apply: (innerGame) => {
      chooseNextStep(innerGame, { path: 'workforce', industryId });
      return `You sign for a job in ${fieldName(industryId).toLowerCase()}, starting in the fall. The summer is yours.`;
    },
  };
}

function gradChoice(game, level, years, tag) {
  const chance = admissionChance(game, level);
  return {
    label: `Apply for a ${DEGREE_NAMES[level]} (${years} years, ${percent(chance)} chance)`, tag, level,
    apply: (innerGame, data, random) => {
      if (random.chance(chance)) {
        chooseNextStep(innerGame, { path: 'grad', level });
        record(innerGame, 'admitted', { level });
        return `An email with "Congratulations" in the subject line. You start the ${DEGREE_NAMES[level]} in the fall.`;
      }
      const industryId = defaultField(innerGame);
      chooseNextStep(innerGame, { path: 'workforce', industryId });
      return `Rejections, one waitlist that goes nowhere. You take a job in ${fieldName(industryId).toLowerCase()} for the fall instead.`;
    },
  };
}

const postdocChoice = {
  label: 'Stay in academia: a postdoc', tag: 'ambitious', path: 'academia',
  apply: (game) => {
    chooseNextStep(game, { path: 'academia' });
    return 'A three-year postdoc, a desk in someone else\'s lab, and the academic job market waiting at the end of it.';
  },
};

function graduationText(game) {
  const school = game.school;
  const record = `a cumulative GPA of ${school.gpa?.toFixed(2) ?? 'no grades'}, ${plural(school.papers, 'paper')} and ${plural(school.internships, 'internship')}`;
  if (school.level === 'phd') return `Dr. ${surname(game.player)}. Five years, ${record}, and a thesis nobody outside your committee will read. Your advisor shakes your hand and means it. What now?`;
  const thesis = school.thesis ? ' Your thesis earned honours.' : '';
  if (school.level === 'master') return `A master's in ${majorOf(game).name}: two fast years, ${record}.${thesis} A smaller ceremony, a bigger loan. Time to work.`;
  return `Caps in the air. ${withArticle(majorOf(game).name)} degree, ${record}.${thesis} Your family is in the third row with a sign. What comes next?`;
}

/**
 * Graduation, in the degree's last term: the congratulations, then the
 * choice. Work in a field (the default one first), grad school after a
 * bachelor's (admission is a roll on the record), or a postdoc after a PhD.
 * A master's cannot roll into a PhD.
 */
const GRADUATION = {
  id: 'graduation',
  category: 'arc',
  scope: 'school',
  title: 'Commencement',
  text: graduationText,
  choices: (game) => {
    const work = fieldsInOrder(game).map((id, index) => workChoice(game, id, index));
    if (game.school.level === 'undergrad') return [...work, gradChoice(game, 'master', SCHOOL.degreeYears.master, 'ambitious'), gradChoice(game, 'phd', SCHOOL.degreeYears.phd, 'bold')];
    if (game.school.level === 'phd') return [...work, postdocChoice];
    return work;
  },
};

/** After an expulsion, in the first quarter of work: the job a dropout can get, in any field. */
const EXPELLED = {
  id: 'expelled',
  category: 'arc',
  scope: 'any',
  title: 'Without a degree',
  text: (game) => `The letter from the dean is two paragraphs long. You clear out your room in an afternoon. The jobs that will take you are the ones that ask least: a ${(game.org?.tier ? COMPANY_TIER_NAMES[game.org.tier] : 'small').toLowerCase()} employer, the bottom rung. It is a start.`,
  choices: (game) => [game.industry.id, ...workforceFields().filter((id) => id !== game.industry.id)].map((industryId, index) => ({
    label: index === 0 ? `Take the job in ${fieldName(industryId)}` : `Look for work in ${fieldName(industryId)} instead`,
    tag: index === 0 ? 'safe' : 'bold',
    apply: (innerGame) => {
      settleFirstJob(innerGame, industryId);
      return index === 0 ? 'You take it. Everyone starts somewhere.' : `A few weeks of applications, and a ${lowestTier(industryId) === 'startup' ? 'startup' : 'steady firm'} in ${fieldName(industryId).toLowerCase()} says yes.`;
    },
  })),
};

const PROBATION_MEETING = {
  id: 'probationMeeting',
  category: 'arc',
  scope: 'school',
  title: 'The dean\'s office',
  text: (game) => `An associate dean has your transcript open: a cumulative ${game.school.gpa?.toFixed(2)}. She is kind about it, which is worse. One more semester like that and you are out.`,
  choices: [
    { label: 'Sign up for tutoring and a study plan', tag: 'safe', apply: (game) => {
      scaleQuarter(game, 1.15);
      game.player.motivation -= 2;
      return 'Twice a week in the learning centre. It is humbling, and it works.';
    } },
    { label: 'Quit a club to make time', tag: 'kind', available: (game) => game.school.clubs.length > 0, apply: (game) => {
      const club = game.school.clubs.pop();
      scaleQuarter(game, 1.08);
      game.player.motivation -= 3;
      return `You hand back your lanyard for ${clubName(club)}. The group chat goes quiet.`;
    } },
    { label: 'Promise to try harder', tag: 'rest', apply: () => 'You say the words. She writes something down.' },
  ],
};

/** A competition is won on skill and raw ability, against a field of other strong students. */
function competitionChance(game) {
  const dials = SCHOOL.competition;
  const chance = dials.base + (game.player.skill - dials.referenceSkill) * dials.perSkillPoint + (game.player.iq - dials.referenceIq) * dials.perIqPoint;
  return clamp(chance, dials.floor, dials.cap);
}

const OPENING = [
  {
    id: 'orientation',
    title: 'Orientation week',
    weight: inUndergrad((game) => yearWeight(game, 'settling') * (termIs(game, 'fall') || termIs(game, 'spring') ? 1 : 0.3)),
    text: 'Icebreakers, a campus tour, a talk on consent, and a free T-shirt in a size nobody is.',
    choices: [
      { label: 'Go to everything', tag: 'kind', apply: (game) => {
        bumpAll(game, classmates(game), 6);
        bumpSocial(game, 5);
        return 'You learn forty names and keep six. That is how it works.';
      } },
      { label: 'Skip it and read the syllabi', tag: 'safe', apply: (game) => {
        scaleQuarter(game, 1.05);
        return 'You know every deadline of the term. You also eat alone.';
      } },
    ],
  },
  {
    id: 'clubFair',
    title: 'The club fair',
    weight: inUndergrad((game) => (game.school.clubs.length < SCHOOL.maxClubs && semester(game) ? yearWeight(game, 'clubs') : 0)),
    onDraw: (game, random) => {
      const open = SCHOOL.clubs.filter((club) => !game.school.clubs.includes(club.id));
      const first = random.pick(open);
      const rest = open.filter((club) => club !== first);
      return { clubs: [first.id, (rest.length ? random.pick(rest) : first).id] };
    },
    text: 'Two hundred folding tables on the quad. Someone hands you a cookie and a clipboard at the same time.',
    choices: (game, data) => [
      { label: `Join ${clubName(data.clubs[0])}`, tag: 'kind', apply: (innerGame) => {
        joinClub(innerGame, data.clubs[0]);
        return `You are in ${clubName(data.clubs[0])}. Meetings are Tuesdays, and the snacks are real.`;
      } },
      { label: `Join ${clubName(data.clubs[1])}`, tag: 'ambitious', available: () => data.clubs[1] !== data.clubs[0], apply: (innerGame) => {
        joinClub(innerGame, data.clubs[1]);
        return `You are in ${clubName(data.clubs[1])}. The group chat has three hundred unread messages by morning.`;
      } },
      { label: 'Sign up for nothing', tag: 'rest', apply: () => 'You leave with a cookie and no commitments.' },
    ],
  },
  {
    id: 'firstMidterm',
    title: 'The first midterm',
    weight: inUndergrad((game) => (semester(game) ? yearWeight(game, 'settling') : 0)),
    text: 'A 64. The curve is generous, the TA says. High school did not prepare you for this, and everyone else seems fine.',
    choices: [
      { label: 'Change how you study', tag: 'ambitious', apply: (game) => {
        scaleQuarter(game, 1.1);
        game.player.motivation -= 3;
        return 'Office hours, practice exams, a planner. It is a lot more work than it looked.';
      } },
      { label: 'Trust the curve', tag: 'rest', apply: (game) => {
        game.player.motivation += 2;
        return 'You decide it was a bad day. Some of it was.';
      } },
    ],
  },
  {
    id: 'officeHours',
    title: 'Office hours',
    weight: inSchool((game) => (inClass(game) && semester(game) ? 1 + yearWeight(game, 'settling') * 0.3 : 0)),
    onDraw: (game, random) => ({ professorId: random.pick(faculty(game)).id }),
    text: (game, data) => {
      const professor = personById(game, data.professorId);
      return `${professorName(professor)} holds office hours on Thursdays. Nobody goes. The door is open, and there is a bowl of mints.`;
    },
    choices: (game, data) => [
      { label: 'Go, with a real question', tag: 'kind', apply: (innerGame) => {
        const professor = personById(innerGame, data.professorId);
        bumpRelationship(professor, 10, innerGame);
        scaleQuarter(innerGame, 1.03);
        return `You ask about the problem set and stay forty minutes talking about ${areaName(professor.area)}. ${professorName(professor)} knows your name now.`;
      } },
      { label: 'Email instead', tag: 'safe', apply: () => 'A two-line reply, four days later.' },
    ],
  },
  {
    id: 'groupProject',
    title: 'The group project',
    weight: inSchool((game) => (inClass(game) && semester(game) ? 1 : 0)),
    onDraw: (game, random) => ({ slackerId: random.pick(classmates(game)).id }),
    text: (game, data) => `A four-person project, half the grade. ${firstName(personById(game, data.slackerId))} has replied to nothing since the kickoff, which was also over text.`,
    choices: (game, data) => [
      { label: 'Do their part yourself', tag: 'safe', apply: (innerGame) => {
        innerGame.player.health -= 2;
        innerGame.player.motivation -= 3;
        scaleQuarter(innerGame, 1.03);
        return 'Two late nights. The project is good. Their name is on it.';
      } },
      { label: 'Tell the professor', tag: 'bold', apply: (innerGame) => {
        bumpRelationship(personById(innerGame, data.slackerId), -15, innerGame);
        return 'The professor adjusts the grades. The group chat is very quiet now.';
      } },
      { label: 'Talk to them first', tag: 'kind', apply: (innerGame, innerData, random) => {
        const slacker = personById(innerGame, data.slackerId);
        if (random.chance(0.6)) {
          bumpRelationship(slacker, 10, innerGame);
          return `${firstName(slacker)}'s grandmother has been in hospital. The part arrives, late and good.`;
        }
        innerGame.player.motivation -= 2;
        return `${firstName(slacker)} says "on it" and is not on it.`;
      } },
    ],
  },
  {
    id: 'answerKey',
    title: 'The answer key',
    weight: inSchool((game) => (inClass(game) && semester(game) ? 0.6 : 0)),
    text: 'Someone in the group chat has the answers to Friday\'s exam. A screenshot, no questions asked, twenty dollars on Venmo.',
    choices: [
      { label: 'Delete the message', tag: 'safe', apply: () => 'You study the old way. Some of your friends do not.' },
      { label: 'Buy it', tag: 'selfish', apply: (game, data, random) => {
        spend(game, 20);
        if (random.chance(0.3)) {
          scaleQuarter(game, 0.6);
          game.player.motivation -= 10;
          record(game, 'academicIntegrity', {});
          return 'The professor changed the exam. The honour board does not believe it was a coincidence. A zero, and a note on your file.';
        }
        scaleQuarter(game, 1.08);
        game.player.motivation -= 2;
        return 'An A-minus. It does not feel like one.';
      } },
    ],
  },
  {
    id: 'textbook',
    title: 'The textbook',
    weight: inSchool((game) => (inClass(game) && semester(game) ? yearWeight(game, [1.5, 1, 0.5, 0.3]) : 0)),
    text: 'The required textbook is $310, eleventh edition. The tenth is $9 used and has the same problems in a different order.',
    choices: [
      { label: 'Buy the new edition', tag: 'safe', apply: (game) => `${spend(game, 310)}, and an access code that expires in May.` },
      { label: 'Get the old edition', tag: 'bold', apply: (game) => {
        spend(game, 9);
        scaleQuarter(game, 0.98);
        return 'Mostly fine. Problem 4.12 is a different problem, and you find out on the exam.';
      } },
      { label: 'Share with a classmate', tag: 'kind', apply: (game) => {
        bumpAll(game, classmates(game).slice(0, 1), 8);
        return 'You split it and study together on Sundays.';
      } },
    ],
  },
  {
    id: 'campusJob',
    title: 'A campus job',
    weight: inUndergrad((game) => (semester(game) ? SCHOOL.campusJobWeight.base + SCHOOL.campusJobWeight.perLoanShare * (1 - familyShare(game)) : 0)),
    text: `The library wants a desk assistant, ten hours a week, $15 an hour. You could do readings at the desk, in theory.`,
    choices: [
      { label: 'Take it', tag: 'safe', apply: (game) => {
        earn(game, SCHOOL.campusJobPay);
        scaleQuarter(game, 0.96);
        return `${formatMoney(SCHOOL.campusJobPay)} this term. You do some readings. Mostly you stamp things.`;
      } },
      { label: 'Keep the hours for study', tag: 'ambitious', apply: () => 'You pass. The library gets someone else.' },
    ],
  },
  {
    id: 'gradeDispute',
    title: 'The B-minus',
    weight: inUndergrad((game) => (semester(game) && game.school.termGpa !== null && game.school.termGpa < 3.4 ? 1 : 0)),
    text: 'A B-minus on the final paper, with one comment: "Fine." You read your paper again. It was better than fine.',
    choices: [
      { label: 'Ask for a regrade', tag: 'bold', apply: (game, data, random) => {
        if (random.chance(0.35)) {
          scaleQuarter(game, 1.04);
          return 'A B-plus, and a longer comment. Worth the awkward email.';
        }
        game.player.motivation -= 3;
        return 'The grade stands. The TA now knows who you are, in the wrong way.';
      } },
      { label: 'Let it go', tag: 'safe', apply: (game) => {
        game.player.motivation -= 1;
        return 'One grade. You move on.';
      } },
    ],
  },
  {
    id: 'majorDoubt',
    title: 'The wrong major?',
    weight: inUndergrad((game) => (semester(game) ? yearWeight(game, [0.6, 0.8, 0.1, 0]) : 0)),
    onDraw: (game, random) => ({ otherId: random.pick(Object.keys(SCHOOL.majors).filter((id) => id !== game.school.majorId)) }),
    text: (game, data) => `An elective in ${SCHOOL.majors[data.otherId].name} is the best class you have taken. Your ${majorOf(game).name} classes feel like homework, which they are.`,
    choices: (game, data) => [
      { label: `Switch to ${SCHOOL.majors[data.otherId].name}`, tag: 'bold', apply: (innerGame) => {
        innerGame.school.majorId = data.otherId;
        innerGame.player.motivation += 6;
        scaleQuarter(innerGame, 0.95);
        record(innerGame, 'changedMajor', { majorId: data.otherId });
        return `You fill in the form. Your parents take it better than expected. You are a ${SCHOOL.majors[data.otherId].name} major now.`;
      } },
      { label: 'Stay the course', tag: 'safe', apply: () => 'You keep the major and take the elective again next year, for fun.' },
    ],
  },
  {
    id: 'careerFair',
    title: 'The career fair',
    weight: inUndergrad((game) => (semester(game) ? yearWeight(game, 'recruiting') : 0)),
    text: (game) => `The gym is full of booths and borrowed blazers. Recruiters scan badges and hand out tote bags. You are a ${['', 'freshman', 'sophomore', 'junior', 'senior'][Math.min(yearOfStudy(game), 4)]}.`,
    choices: [
      { label: 'Go with a printed résumé and a pitch', tag: 'ambitious', apply: (game) => {
        game.school.internshipBoost += SCHOOL.internship.fairBoost;
        game.player.motivation -= 1;
        return 'Twelve conversations, two "let\'s stay in touch", one recruiter who means it.';
      } },
      { label: 'Go for the free stuff', tag: 'rest', apply: (game) => {
        game.player.motivation += 2;
        return 'Six water bottles and a phone charger shaped like a cloud.';
      } },
    ],
  },
  {
    id: 'coldEmail',
    title: 'Writing to a professor',
    weight: inSchool((game) => (!game.school.lab && semester(game) ? yearWeight(game, 'lab') : 0)),
    onDraw: (game, random) => ({ professorId: likelyProfessor(game, random).id }),
    text: (game, data) => {
      const professor = personById(game, data.professorId);
      return `${professorName(professor)} runs a lab in ${areaName(professor.area)}. Their page says "undergraduates welcome", last updated in 2014.`;
    },
    choices: (game, data) => [
      { label: 'Send a careful cold email', tag: 'ambitious', apply: (innerGame, innerData, random) => {
        const professor = personById(innerGame, data.professorId);
        const chance = coldEmailChance(innerGame, professor);
        if (random.chance(chance)) {
          joinLab(innerGame, professor);
          bumpRelationship(professor, 8, innerGame);
          return `A reply in an hour: "Come by Tuesday." You are in the lab. Your project: ${innerGame.school.lab.project}. (${percent(chance)} chance.)`;
        }
        innerGame.player.motivation -= 2;
        return `No reply. A follow-up, no reply. It was never personal. (${percent(chance)} chance.)`;
      } },
      { label: 'Wait until you have taken their class', tag: 'safe', apply: (innerGame) => {
        bumpRelationship(personById(innerGame, data.professorId), 3, innerGame);
        return 'You sign up for their seminar next term instead.';
      } },
    ],
  },
  {
    id: 'teachingAssistant',
    title: 'Grading for money',
    weight: inSchool((game) => (semester(game) && yearOfStudy(game) >= 2 && gpaOf(game) >= 3.3 ? 0.8 : 0)),
    onDraw: (game, random) => ({ professorId: random.pick(faculty(game)).id }),
    text: (game, data) => `${professorName(personById(game, data.professorId))} needs ${inGradSchool(game) ? 'a teaching assistant' : 'an undergraduate grader'} for the intro course: ${formatMoney(SCHOOL.graderPay)} a term and a stack of a hundred problem sets a week.`,
    choices: (game, data) => [
      { label: 'Take it', tag: 'ambitious', apply: (innerGame) => {
        earn(innerGame, SCHOOL.graderPay);
        bumpRelationship(personById(innerGame, data.professorId), 12, innerGame);
        scaleQuarter(innerGame, 0.96);
        innerGame.player.skill = clamp(innerGame.player.skill + 1, 0, 100);
        return 'You learn the material properly by marking it wrong a hundred times.';
      } },
      { label: 'Decline', tag: 'safe', apply: () => 'Someone else gets the red pen.' },
    ],
  },
  {
    id: 'clubLead',
    title: 'Running for club president',
    weight: inUndergrad((game) => (game.school.clubs.length && semester(game) && yearOfStudy(game) >= 2 ? 0.9 : 0)),
    text: (game) => `The president of ${clubName(game.school.clubs[0])} is graduating and wants you to run. Nobody else wants it, which is how most elections go.`,
    choices: [
      { label: 'Run', tag: 'ambitious', apply: (game) => {
        bumpAll(game, classmates(game), 5);
        bumpSocial(game, 6);
        scaleQuarter(game, 0.95);
        record(game, 'clubPresident', { club: game.school.clubs[0] });
        return 'Elected unopposed. You now own a budget of $800 and every problem anyone has.';
      } },
      { label: 'Stay a member', tag: 'safe', apply: () => 'You vote for the one other candidate, who found out at the meeting.' },
    ],
  },
  {
    id: 'competition',
    title: 'The competition',
    weight: inUndergrad((game) => (semester(game) && yearOfStudy(game) >= 2 ? 0.8 : 0)),
    text: (game) => ({
      computerScience: 'A 36-hour hackathon, sponsored by three companies whose recruiters walk the room.',
      economics: 'A case competition: a real company\'s pricing problem, a weekend, and partners from a consulting firm judging.',
      physics: 'The undergraduate research poster session. Faculty from four departments walk the aisles with coffee.',
      biology: 'The undergraduate research poster session. Faculty from four departments walk the aisles with coffee.',
      english: 'The essay prize: $1,000 and a reading in the old library.',
    })[game.school.majorId] ?? 'A departmental competition, with prizes and people worth meeting.',
    choices: [
      { label: 'Enter and go all in', tag: 'ambitious', apply: (game, data, random) => {
        game.player.health -= 3;
        const chance = competitionChance(game);
        if (random.chance(chance)) {
          game.school.internshipBoost += SCHOOL.internship.fairBoost;
          game.player.motivation += 8;
          record(game, 'award', { year: yearOfStudy(game) });
          return 'You win. A line on the résumé, a handshake, and a recruiter\'s card.';
        }
        game.player.motivation -= 2;
        return 'Honourable mention, which is what they call losing politely.';
      } },
      { label: 'Skip it', tag: 'safe', apply: () => 'You hear the winner was a sophomore. Of course.' },
    ],
  },
  {
    id: 'studyAbroad',
    title: 'A semester abroad',
    weight: inUndergrad((game) => (termIs(game, 'fall') && [2, 3].includes(yearOfStudy(game)) ? 0.5 : 0)),
    text: 'The study-abroad office has a spring place in Edinburgh, or Barcelona, or Kyoto. The credits transfer, mostly. The flights do not pay for themselves.',
    choices: [
      { label: 'Apply and go', tag: 'bold', apply: (game) => {
        spend(game, 4000);
        game.player.motivation += 10;
        bumpSocial(game, 4);
        for (const person of classmates(game)) person.relationship *= 0.8;
        record(game, 'studyAbroad', {});
        return `${formatMoney(4000)} on top of tuition. You come back with a new sense of yourself and an accent that lasts a week.`;
      } },
      { label: 'Stay on campus', tag: 'safe', apply: () => 'You watch your friends\' photos from the library.' },
    ],
  },
  {
    id: 'labMeeting',
    title: 'Lab meeting',
    weight: inSchool((game) => (game.school.lab ? 1.4 : 0)),
    text: (game) => `Your turn to present at lab meeting. ${professorName(personById(game, game.school.lab.professorId))} is in the front row, and the postdoc has questions.`,
    choices: [
      { label: 'Present the messy results honestly', tag: 'kind', apply: (game) => {
        const lab = game.school.lab;
        lab.progress = Math.min(0.99, lab.progress + 0.1);
        bumpRelationship(personById(game, lab.professorId), 8, game);
        return 'The postdoc spots your bug in four minutes. Embarrassing, then useful.';
      } },
      { label: 'Show only the clean plot', tag: 'safe', apply: (game) => {
        game.player.motivation -= 2;
        return 'It goes fine. Nobody learns anything, including you.';
      } },
    ],
  },
  {
    id: 'reviewerTwo',
    title: 'Reviewer 2',
    weight: inSchool((game) => (game.school.lab && game.school.lab.progress >= 0.5 ? 1.2 : 0)),
    text: 'The draft comes back from a workshop. Reviewer 1 liked it. Reviewer 2 wants six new experiments and a different paper.',
    choices: [
      { label: 'Run the experiments', tag: 'ambitious', apply: (game) => {
        game.school.lab.progress = Math.min(0.99, game.school.lab.progress + 0.15);
        game.player.health -= 3;
        game.player.motivation -= 3;
        return 'Three of the six were good ideas. The paper is better. You will not admit it.';
      } },
      { label: 'Rebut, politely', tag: 'bold', apply: (game) => {
        game.school.lab.progress = Math.max(0, game.school.lab.progress - 0.1);
        return 'Two pages of "we thank the reviewer". Rejected. On to the next venue.';
      } },
    ],
  },
  {
    id: 'jobHunt',
    title: 'Recruiting season',
    weight: inUndergrad((game) => (semester(game) ? yearWeight(game, 'senior') * (yearOfStudy(game) >= 4 ? 1 : 0) : 0)),
    text: 'Every senior you know is doing practice interviews in the library basement. Offers start going out in October, and you hear about each one.',
    choices: [
      { label: 'Treat it like a fifth class', tag: 'ambitious', apply: (game) => {
        game.school.jobHunt = 'prepared';
        scaleQuarter(game, 0.93);
        game.player.motivation -= 2;
        return 'Two mock interviews a week and a spreadsheet of every application. Your grades dip a little.';
      } },
      { label: 'Grades first, jobs in spring', tag: 'safe', apply: (game) => {
        game.school.jobHunt = 'late';
        return 'You study. The early deadlines pass without you.';
      } },
    ],
  },
  {
    id: 'gradApplications',
    title: 'Grad school applications',
    weight: inUndergrad((game) => (termIs(game, 'fall') ? yearWeight(game, 'senior') * (yearOfStudy(game) >= 4 ? 1 : 0) : 0)),
    text: (game) => {
      const advisor = game.school.people.find((person) => person.role === 'advisor');
      return `Applications are due December 15th: a statement of purpose, $95 a school, and three letters. ${professorName(advisor)} has agreed to write one, if you send a reminder.`;
    },
    choices: [
      { label: 'Apply to six programs', tag: 'ambitious', apply: (game) => {
        game.school.gradApplied = true;
        spend(game, 570);
        game.player.motivation -= 2;
        record(game, 'gradApplied', { papers: game.school.papers, gpa: game.school.gpa });
        return 'Seven drafts of the statement. You submit at 11:58 PM.';
      } },
      { label: 'Not this year', tag: 'safe', apply: () => 'You keep the option open. Everyone says you can always go back.' },
    ],
  },
  {
    id: 'senioritis',
    title: 'Senioritis',
    weight: inUndergrad((game) => (termIs(game, 'spring') && yearOfStudy(game) >= 4 ? 2 : 0)),
    text: 'Final semester. The weather is good, the grades barely matter now, and everyone is on the lawn.',
    choices: [
      { label: 'Coast and enjoy it', tag: 'rest', apply: (game) => {
        game.player.motivation += 8;
        bumpSocial(game, 5);
        scaleQuarter(game, 0.85);
        return 'Long afternoons on the lawn. Your last transcript is not your best.';
      } },
      { label: 'Finish strong', tag: 'safe', apply: (game) => {
        scaleQuarter(game, 1.03);
        return 'You go to every class. The professor learns your name in week fourteen.';
      } },
    ],
  },
  {
    id: 'seniorThesis',
    title: 'A senior thesis',
    weight: inUndergrad((game) => (termIs(game, 'fall') && yearOfStudy(game) >= 4 ? 1.2 : 0)),
    text: (game) => {
      const advisor = game.school.people.find((person) => person.role === 'advisor');
      return `${professorName(advisor)} asks whether you will write a senior thesis: a year, sixty pages, and honours if it is good.`;
    },
    choices: [
      { label: 'Write it', tag: 'ambitious', apply: (game) => {
        const advisor = game.school.people.find((person) => person.role === 'advisor');
        bumpRelationship(advisor, 12, game);
        game.school.thesis = true;
        game.player.skill = clamp(game.player.skill + 2, 0, 100);
        scaleQuarter(game, 0.95);
        return 'You have a topic by Friday and doubts by Monday. That is normal, your advisor says.';
      } },
      { label: 'Take an extra class instead', tag: 'safe', apply: () => 'Credits are credits.' },
    ],
  },
  {
    id: 'winterHome',
    title: 'Home for the holidays',
    weight: inSchool((game) => (termIs(game, 'winter') ? 2 : 0)),
    text: 'Back in your old room. Your parents have turned it into an office, but kept the bed.',
    choices: [
      { label: 'Sleep and eat', tag: 'rest', apply: (game) => {
        game.player.health += 4;
        game.player.motivation += 6;
        return 'Twelve hours a night and second helpings. You feel human again.';
      } },
      { label: 'Ask your uncle about his work', tag: 'ambitious', available: (game) => yearOfStudy(game) >= 2, apply: (game) => {
        game.school.internshipBoost += SCHOOL.internship.fairBoost / 2;
        return 'He talks for an hour, then offers to forward your résumé to someone. He might.';
      } },
      { label: 'Get ahead on next term\'s reading', tag: 'safe', apply: (game) => {
        game.player.motivation -= 2;
        game.player.skill = clamp(game.player.skill + 1, 0, 100);
        return 'Three chapters by New Year. Your family thinks you are showing off.';
      } },
    ],
  },
  {
    id: 'winterProject',
    title: 'A side project',
    weight: inSchool((game) => (termIs(game, 'winter') && yearOfStudy(game) >= 2 ? 1 : 0)),
    text: (game) => `Three free weeks. You could build something with what you learned in ${majorOf(game).name}, just to see if you can.`,
    choices: [
      { label: 'Build it', tag: 'ambitious', apply: (game) => {
        game.player.skill = clamp(game.player.skill + 2, 0, 100);
        game.school.internshipBoost += SCHOOL.internship.fairBoost / 2;
        game.player.health -= 1;
        return 'It works, mostly. It goes on the résumé under "Projects".';
      } },
      { label: 'Do nothing, on purpose', tag: 'rest', apply: (game) => {
        game.player.motivation += 4;
        return 'You watch a whole series in two days. No regrets.';
      } },
    ],
  },
  {
    id: 'springBreak',
    title: 'Spring break',
    weight: inSchool((game) => (termIs(game, 'spring') ? 1.2 : 0)),
    text: 'Your friends are renting a house on the coast for spring break: $600 each, eight people, one bathroom.',
    choices: [
      { label: 'Go', tag: 'kind', apply: (game) => {
        spend(game, 600);
        bumpAll(game, classmates(game), 6);
        bumpSocial(game, 6);
        game.player.motivation += 6;
        return 'Sunburn, a group photo you will keep for decades, and the bathroom schedule.';
      } },
      { label: 'Stay and catch up', tag: 'safe', apply: (game) => {
        scaleQuarter(game, 1.04);
        return 'An empty campus and a library to yourself. Productive and a little sad.';
      } },
    ],
  },
];

const MIDTERM = [
  {
    id: 'roommate',
    title: 'The roommate',
    weight: inUndergrad((game) => yearWeight(game, 'settling') * 0.8),
    text: 'Your roommate practises the trombone at 7 AM and has a girlfriend who lives in your room, functionally.',
    choices: [
      { label: 'Have the conversation', tag: 'bold', apply: (game, data, random) => {
        if (random.chance(0.6)) {
          game.player.motivation += 3;
          return 'An awkward hour, then a chore chart. You are friends by spring.';
        }
        game.player.motivation -= 3;
        return 'It goes badly. You spend a lot of time in the library now.';
      } },
      { label: 'Buy earplugs', tag: 'safe', apply: (game) => {
        game.player.health -= 1;
        return '$12. They help with the trombone, not the girlfriend.';
      } },
    ],
  },
  {
    id: 'homesick',
    title: 'Homesick',
    weight: inUndergrad((game) => (semester(game) ? yearWeight(game, [1.5, 0.3, 0, 0]) : 0)),
    text: 'Everyone else seems to have found their people already. You eat dinner looking at your phone.',
    choices: [
      { label: 'Call home', tag: 'kind', apply: (game) => {
        game.player.motivation += 4;
        return 'An hour on the phone. Your mother sends cookies that arrive broken and perfect.';
      } },
      { label: 'Knock on a door down the hall', tag: 'bold', apply: (game) => {
        bumpAll(game, classmates(game).slice(0, 2), 6);
        bumpSocial(game, 4);
        return 'They are watching a terrible movie and make room on the floor.';
      } },
    ],
  },
  {
    id: 'diningHall',
    title: 'The dining hall',
    weight: inUndergrad((game) => yearWeight(game, [1.2, 0.8, 0.2, 0.2])),
    text: 'Unlimited soft-serve, pizza at every meal, and a salad bar nobody trusts. Your jeans have opinions.',
    choices: [
      { label: 'Start going to the gym', tag: 'safe', apply: (game) => {
        game.player.health += 3;
        game.player.motivation += 1;
        return 'Three mornings a week. The gym is full of people who also just started.';
      } },
      { label: 'It is college', tag: 'rest', apply: (game) => {
        game.player.health -= 2;
        game.player.motivation += 2;
        return 'Waffles at midnight. Worth it, for now.';
      } },
    ],
  },
  {
    id: 'allNighter',
    title: 'The all-nighter',
    weight: inSchool((game) => (semester(game) ? 1.2 : 0)),
    text: 'A paper due at 9 AM, 1,200 words written of 4,000. The library is open all night, and so is the vending machine.',
    choices: [
      { label: 'Pull the all-nighter', tag: 'ambitious', apply: (game) => {
        game.player.health -= 3;
        scaleQuarter(game, 1.02);
        return 'Submitted at 8:57. You do not remember writing the conclusion.';
      } },
      { label: 'Sleep and ask for an extension', tag: 'rest', apply: (game, data, random) => {
        if (random.chance(0.6)) return 'Two days, granted without a question. You write a better paper.';
        scaleQuarter(game, 0.97);
        return 'No extension. A third of a letter grade a day.';
      } },
    ],
  },
  {
    id: 'party',
    title: 'Thursday night',
    weight: inSchool((game) => (semester(game) ? 1.2 : 0.4)),
    text: 'A party at the big house on Elm Street, the night before a problem set is due. Everyone is going. Everyone is always going.',
    choices: [
      { label: 'Go', tag: 'kind', apply: (game) => {
        bumpAll(game, classmates(game), 4);
        bumpSocial(game, 4);
        game.player.health -= 1;
        scaleQuarter(game, 0.98);
        return 'A great night. The problem set is late and half right.';
      } },
      { label: 'Library', tag: 'safe', apply: (game) => {
        scaleQuarter(game, 1.02);
        return 'You finish early. The photos the next morning look fun.';
      } },
    ],
  },
  {
    id: 'finalsWeek',
    title: 'Finals week',
    weight: inSchool((game) => (inClass(game) && semester(game) ? 1 : 0)),
    text: 'Five exams in six days. You are sleeping four hours a night and the counselling centre has walk-in hours.',
    choices: [
      { label: 'Walk in', tag: 'rest', apply: (game) => {
        game.player.motivation += 6;
        return 'Forty minutes with a counsellor who has seen a thousand finals weeks. It helps more than you expected.';
      } },
      { label: 'Push through', tag: 'ambitious', apply: (game) => {
        game.player.health -= 2;
        game.player.motivation -= 3;
        scaleQuarter(game, 1.02);
        return 'You make it. On the last day you sleep fourteen hours.';
      } },
    ],
  },
  {
    id: 'studyGroup',
    title: 'The study group',
    weight: inSchool((game) => (inClass(game) && semester(game) ? yearWeight(game, [1.2, 1, 0.7, 0.4]) : 0)),
    text: 'Three classmates are starting a study group for the hardest class this term. Sundays, the fourth floor of the library.',
    choices: [
      { label: 'Join', tag: 'kind', apply: (game) => {
        bumpAll(game, classmates(game).slice(0, 3), 6);
        scaleQuarter(game, 1.05);
        return 'You explain things and finally understand them yourself.';
      } },
      { label: 'Study alone', tag: 'safe', apply: () => 'Quieter, slower, fine.' },
    ],
  },
].map((card) => ({ ...card, timing: 'life' }));

/** Grad school's own cards: coursework, quals, the advisor, the thesis, conferences. */
const GRAD = [
  {
    id: 'gradCoursework',
    title: 'The first-year sequence',
    weight: inGrad((game) => (semester(game) ? yearWeight(game, 'coursework') : 0)),
    text: 'Three courses everyone calls the hardest of their life, a problem set due every Friday, and a cohort that already knows more than you.',
    choices: [
      { label: 'Do every problem yourself', tag: 'ambitious', apply: (game) => {
        scaleQuarter(game, 1.06);
        game.player.health -= 2;
        game.player.skill = clamp(game.player.skill + 1, 0, 100);
        return 'Thursday nights until two. By December the proofs start to feel like yours.';
      } },
      { label: 'Split the problem sets with your cohort', tag: 'kind', apply: (game) => {
        bumpAll(game, classmates(game), 5);
        scaleQuarter(game, 1.02);
        return 'A whiteboard, takeout, and four people who will be your friends for life.';
      } },
    ],
  },
  {
    id: 'qualifyingExam',
    title: 'The qualifying exam',
    // Drawn by year like any card, and opening every semester from year two until passed (openingSchoolCard).
    weight: inGrad((game) => (game.school.level === 'phd' && !game.school.qualsPassed && !game.school.masteredOut && semester(game) ? yearWeight(game, 'quals') : 0)),
    text: (game) => `Three hours at a whiteboard in front of four professors, on anything in the field. Pass, and you are a PhD candidate. ${game.school.qualsFailed ? 'This is your second and last attempt: fail again, and you leave with a master\'s.' : 'Fail, and you have one more try next term.'}`,
    choices: (game) => [
      { label: `Study for months (${percent(qualsChance(game, true))} chance)`, tag: 'safe', apply: (innerGame, data, random) => {
        innerGame.player.health -= 2;
        innerGame.player.motivation -= 2;
        return sitQuals(innerGame, random, true);
      } },
      { label: `Walk in on what you know (${percent(qualsChance(game, false))} chance)`, tag: 'bold', apply: (innerGame, data, random) => sitQuals(innerGame, random, false) },
    ],
  },
  {
    id: 'advisorTrouble',
    title: 'Your advisor',
    weight: inGrad((game) => (game.school.lab && semester(game) ? yearWeight(game, 'research') * (advisorOf(game).relationship < 10 ? 1.5 : 0.5) : 0)),
    text: (game) => `${professorName(advisorOf(game))} has not answered an email in three weeks, then replies at 1 AM in one line: "Let's discuss your progress."`,
    choices: (game) => [
      { label: 'Ask for a real meeting and a plan', tag: 'kind', apply: (innerGame) => {
        bumpRelationship(advisorOf(innerGame), 10, innerGame);
        nudgeProgress(innerGame, 0.05);
        return 'An hour, a whiteboard, three milestones. It is the most useful meeting of your year.';
      } },
      { label: 'Keep your head down and produce', tag: 'safe', apply: (innerGame) => {
        innerGame.player.motivation -= 4;
        nudgeProgress(innerGame, 0.08);
        return 'You send results instead of questions. The replies get faster.';
      } },
      { label: 'Switch advisors', tag: 'bold', available: (innerGame) => otherFaculty(innerGame).length > 0, apply: (innerGame, data, random) => {
        const professor = random.pick(otherFaculty(innerGame));
        const lab = innerGame.school.lab;
        innerGame.school.lab = { professorId: professor.id, area: professor.area, project: random.pick(SCHOOL.labAreas[professor.area].projects), progress: lab.progress * 0.5 };
        bumpRelationship(professor, 5, innerGame);
        innerGame.player.motivation += 4;
        record(innerGame, 'switchedAdvisor', { professor: professor.name });
        return `${professorName(professor)} takes you on. Half your work transfers; the rest becomes "background".`;
      } },
    ],
  },
  {
    id: 'thesisChapter',
    title: 'The thesis',
    weight: inGrad((game) => (termIs(game, 'summer') ? 0 : yearWeight(game, 'thesis'))),
    text: (game) => `The thesis is a folder of drafts called "FINAL", "FINAL2" and "FINAL_really". ${professorName(advisorOf(game))} wants a chapter by the end of term.`,
    choices: [
      { label: 'Write every morning', tag: 'ambitious', apply: (game) => {
        game.school.thesis = true;
        game.player.skill = clamp(game.player.skill + 2, 0, 100);
        game.player.motivation -= 2;
        nudgeProgress(game, 0.15);
        return 'Five hundred words before email, every day. The chapter exists by November.';
      } },
      { label: 'Wait for the last results', tag: 'safe', apply: (game) => {
        game.player.motivation += 2;
        return 'The results are always one week away.';
      } },
    ],
  },
  {
    id: 'conference',
    title: 'The conference',
    weight: inGrad((game) => (game.school.papers > 0 || (game.school.lab?.progress ?? 0) >= 0.3 ? yearWeight(game, 'conference') : 0)),
    text: (game) => `Your work is accepted as a poster at the big ${areaName(game.school.lab?.area ?? majorOf(game).labs[0])} conference. The department pays for the flight, not the hotel.`,
    choices: [
      { label: 'Go, present, and meet everyone', tag: 'ambitious', apply: (game) => {
        spend(game, 600);
        bumpAll(game, faculty(game), 4);
        bumpSocial(game, 3);
        game.school.internshipBoost += SCHOOL.internship.fairBoost;
        record(game, 'conference', { area: game.school.lab?.area ?? null });
        return 'Four days, two hundred conversations at your poster, and a famous name who says "send me that".';
      } },
      { label: 'Send the poster with a labmate', tag: 'safe', apply: () => 'You watch the hashtag from your desk.' },
    ],
  },
];

function sitQuals(game, random, studied) {
  const chance = qualsChance(game, studied);
  if (sitQualifyingExam(game, random, studied)) {
    game.player.motivation += 8;
    return `"Congratulations, candidate." You are allowed to stop pretending to know everything. (${percent(chance)} chance.)`;
  }
  game.player.motivation -= 6;
  if (game.school.masteredOut) return `A second fail. The committee offers what it offers everyone: finish the year, and leave with a master's. (${percent(chance)} chance.)`;
  return `They are kind about it. You sit it again next term. (${percent(chance)} chance.)`;
}

function nudgeProgress(game, amount) {
  if (game.school.lab) game.school.lab.progress = Math.min(0.99, game.school.lab.progress + amount);
}

function otherFaculty(game) {
  return faculty(game).filter((person) => person.id !== game.school.lab?.professorId);
}

/** A card's draw data, only at university. */
const drawnInSchool = (onDraw) => onDraw && ((game, random) => (game.school ? onDraw(game, random) : {}));

export const SCHOOL_DECK = [SUMMER_CHOICE, PROBATION_MEETING, GRADUATION, EXPELLED, ...OPENING, ...MIDTERM, ...GRAD]
  .map((card) => ({ category: 'school', scope: 'school', ...card, onDraw: drawnInSchool(card.onDraw) }));
