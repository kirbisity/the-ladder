// The panels for university: the major picker, the people in the
// department, grades, the end-of-term report, and the campus versions of
// the meter and the project tile. main.js wires the buttons.

import { SCHOOL, INDUSTRIES, RELATIONSHIP } from '../config.js';
import { formatMoney } from '../sim/game.js';
import { majorOf, advisorOf, clubName, termOf, termLabel } from '../sim/school.js';
import { peerLook } from './figures.js';
import { portrait, escapeHtml, head, figure } from './panels.js';

const STAT_NAMES = { skill: 'Skill', pol: 'Political skill', iq: 'IQ', health: 'Health', motivation: 'Motivation' };
const LEVEL_NAMES = { undergrad: 'Undergraduate', master: 'Master\'s', phd: 'PhD' };
const MAJOR_BLURBS = {
  computerScience: 'Problem sets at 2 AM and a hackathon every month. Tech recruiters read this degree first.',
  economics: 'Models of people who never behave like the models. Consulting and private equity recruit here.',
  physics: 'The hardest curve on campus. A short road into research labs, and tech hires the survivors.',
  biology: 'Lab benches, long protocols and a very patient fruit fly. The road into academic research.',
  english: 'Close reading and long essays. Consulting firms like people who can write a clear page.',
};

const areaName = (area) => SCHOOL.labAreas[area]?.name ?? area;
const shortName = (person) => {
  const [first, last = ''] = person.name.split(' ');
  return last ? `${first} ${last[0]}.` : first;
};

/** One card per major: the stat it nudges, the fields that read it, the labs it fits. */
export function majorCards(selectedId = null) {
  return Object.values(SCHOOL.majors).map((major) => {
    const bonus = Object.entries(major.modifiers).map(([stat, amount]) => `<span class="tag good">+${amount} ${STAT_NAMES[stat] ?? stat}</span>`).join('');
    const fields = major.industries.map((id) => `<span class="tag blue">${escapeHtml(INDUSTRIES[id].name)}</span>`).join('');
    return `<button class="pick-card industry major${major.id === selectedId ? ' selected' : ''}" data-major="${major.id}">
      <h3>${escapeHtml(major.name)}</h3>
      <div class="tag-row">${bonus}${fields}</div>
      <p>${escapeHtml(MAJOR_BLURBS[major.id] ?? '')}</p>
      <p class="blurb">Labs: ${major.labs.map(areaName).map(escapeHtml).join(', ')}</p>
    </button>`;
  }).join('');
}

/** The first field a major feeds, for the game's starting industry. */
export function majorField(majorId) {
  return (SCHOOL.majors[majorId] ?? SCHOOL.majors[SCHOOL.defaultMajor]).industries[0];
}

function relationOf(person) {
  if (person.relationship >= RELATIONSHIP.loyalLine) return 'ally';
  if (person.relationship <= RELATIONSHIP.hostileLine) return 'enemy';
  return '';
}

function roleOf(game, person) {
  const lab = game.school.lab;
  if (lab && person.id === lab.professorId) return `Your lab · ${areaName(person.area)}`;
  if (person.role === 'advisor') return `Advisor · ${areaName(person.area)}`;
  if (person.role === 'professor') return `Professor · ${areaName(person.area)}`;
  return 'Classmate';
}

function personNode(game, person) {
  const relation = relationOf(person);
  const ledger = Math.round(person.relationship);
  return `<div class="org-node person ${relation}">${portrait(peerLook(person.id), 32)}
    <span class="person-text"><strong>${escapeHtml(shortName(person))}</strong>${escapeHtml(roleOf(game, person))}
    <span class="relation ${relation}">${ledger > 0 ? '+' : ''}${ledger}</span></span></div>`;
}

/** The people the player knows by name: the advisor, the professors, the classmates, and where each stands. */
export function peoplePanel(game) {
  const school = game.school;
  const people = school.people;
  const advisor = advisorOf(game);
  const professors = people.filter((person) => person.role !== 'classmate' && person !== advisor);
  const classmates = people.filter((person) => person.role === 'classmate');
  const you = `<div class="org-node person you">${portrait(game.player.look, 32)}<span class="person-text"><strong>You</strong>${escapeHtml(LEVEL_NAMES[school.level])} · ${escapeHtml(majorOf(game).name)}</span></div>`;
  const lab = school.lab ? `In a lab: ${escapeHtml(school.lab.project)}.` : 'Not in a lab yet.';
  const clubs = school.clubs.length ? `Clubs: ${school.clubs.map(clubName).map(escapeHtml).join(', ')}.` : 'No clubs yet.';
  return `${head(`${escapeHtml(majorOf(game).name)} department`, 'People')}
    <div class="org-tree people-map">
      <div class="org-level">${personNode(game, advisor)}</div>
      <div class="org-connector"></div>
      <div class="org-level">${professors.map((person) => personNode(game, person)).join('')}</div>
      <div class="org-connector"></div>
      <div class="org-level">${you}</div>
      <div class="org-connector"></div>
      <div class="org-level">${classmates.map((person) => personNode(game, person)).join('')}</div>
    </div>
    <p class="explain">${lab} ${clubs} Clubs and social time win classmates; research time wins your advisor. At +${RELATIONSHIP.loyalLine} someone vouches for you; at ${RELATIONSHIP.hostileLine} they work against you.</p>`;
}

/** Academic standing in a word, from the transcript or a term's report. */
export function standingOf({ gpa, probation, warning, expelled }) {
  if (expelled) return 'Expelled';
  if (probation) return 'Probation';
  if (warning) return 'Academic warning';
  return gpa === null || gpa === undefined ? 'Not graded yet' : 'Good standing';
}

const gpaText = (gpa) => (gpa === null || gpa === undefined ? '—' : gpa.toFixed(2));

function gpaColor(gpa) {
  if (gpa >= 3.7) return '#46b96b';
  if (gpa >= 3.3) return '#8fd36f';
  if (gpa >= 3.0) return '#f5c542';
  if (gpa >= SCHOOL.probationGpa) return '#f0a24a';
  return '#e5484d';
}

/** The transcript: cumulative and last term's GPA, standing, the term-by-term record, research and internships. */
export function gradesPanel(game) {
  const school = game.school;
  const standing = standingOf({ gpa: school.gpa, probation: school.probation > 0 });
  const terms = (game.journal ?? []).filter((entry) => entry.kind === 'termGrades').slice(-school.semesters || undefined);
  const dots = school.semesters ? terms.map((entry) => `<span title="${gpaText(entry.gpa)}" style="background:${gpaColor(entry.gpa)}"></span>`).join('') : '';
  const lab = school.lab ? `${Math.round(school.lab.progress * 100)}% to the next paper` : 'Not in a lab';
  const degrees = school.degrees.map((degree) => `${LEVEL_NAMES[degree.level]} (GPA ${gpaText(degree.gpa)})`);
  return `${head(`${LEVEL_NAMES[school.level]} · ${escapeHtml(majorOf(game).name)}`, 'Grades')}
    <div class="figures">${figure('Cumulative GPA', gpaText(school.gpa))}${figure('Last term', gpaText(school.termGpa))}${figure('Semesters graded', school.semesters)}${figure('Standing', standing)}</div>
    ${dots ? `<div><div class="modal-kicker">Term by term</div><div class="history-dots">${dots}</div></div>` : ''}
    <div class="figures">${figure('Papers', school.papers)}${figure('Research', lab)}${figure('Internships', school.internships)}${figure('Clubs', school.clubs.length)}</div>
    <p class="explain">Grades are curved against the class: your study output, plus lab work taken for credit, ranked among your classmates. A cumulative GPA under ${SCHOOL.probationGpa.toFixed(1)} is probation, and a second probation semester in a row is expulsion. GPA, papers and internships open doors at graduation; after the first job nobody asks again.</p>
    ${degrees.length ? `<p class="explain">Earned: ${degrees.map(escapeHtml).join(', ')}.</p>` : ''}`;
}

const SUMMER_NAMES = { internship: 'Internship', courses: 'Summer courses', research: 'Research', break: 'A break', job: 'Summer job' };

/** The end of a term: grades, standing, research and money, in place of the quarter review. */
export function termReportPanel(game, report, handOff) {
  const yearLabel = `${report.level === 'undergrad' ? '' : `${LEVEL_NAMES[report.level]} `}Year ${report.yearOfStudy}`;
  const cash = (report.income ?? 0) - (report.expenses ?? 0) + (report.familyPaid ?? 0);
  const figures = [
    figure('Term GPA', gpaText(report.termGpa)),
    figure('Cumulative', gpaText(report.gpa)),
    figure('Standing', standingOf(report)),
    figure('Papers', report.papers ?? 0),
    figure('Internships', report.internships ?? 0),
  ];
  if (report.summer) figures.push(figure('Summer', SUMMER_NAMES[report.summer] ?? report.summer));
  if (report.income !== undefined || report.expenses !== undefined) figures.push(figure('Cash this term', `${cash >= 0 ? '+' : ''}${formatMoney(cash)}`));
  const notes = report.notes.map((note) => {
    const tone = /Published|Off academic|admitted|Dean/i.test(note) ? 'good' : /probation|warning|Expelled|ER/i.test(note) ? 'bad' : '';
    return `<li class="${tone}">${escapeHtml(note)}</li>`;
  });
  if (report.graduated && game.stage === 'school') notes.push(`<li class="good">Degree done: the ${LEVEL_NAMES[game.school.level].toLowerCase()} starts next term.</li>`);
  const title = report.expelled ? 'Expelled' : report.graduated ? 'Graduated' : report.termGpa !== null && report.termGpa !== undefined ? `Term GPA ${gpaText(report.termGpa)}` : `${report.term} over`;
  const button = handOff ? (report.expelled ? 'Leave campus' : 'To work') : 'Next term';
  return `${head(`${escapeHtml(report.term)} · ${escapeHtml(yearLabel)} report`, escapeHtml(title), false)}
    <div class="figures">${figures.join('')}</div>
    ${notes.length ? `<ul class="notes">${notes.join('')}</ul>` : '<p>A quiet term.</p>'}
    <div class="actions"><button class="button primary" data-action="review-continue">${button}</button></div>`;
}

/** The meter under the sliders at university: the lab's progress toward a paper. */
export function schoolMeter(game) {
  const school = game.school;
  const bar = (value, color) => `<div class="meter-bar"><div style="width:${Math.max(0, Math.min(100, value))}%;background:${color}"></div></div>`;
  if (!school.lab) return `<div class="meter-row"><span>Research</span><strong>No lab yet · ${school.papers} papers</strong></div>`;
  return `<div class="meter-row"><span>Research</span><strong>${school.papers} papers</strong>${bar(school.lab.progress * 100, '#8b7cf6')}</div>`;
}

/** The project tile at university: the term's coursework, with the days left and the GPA so far. */
export function courseworkTile(game) {
  const school = game.school;
  const term = termOf(game);
  const daysLeft = game.termDays - game.day;
  const graded = term.semester || game.school.summer === 'courses';
  return `<span class="doc-icon"></span>
    <div class="project-name">${escapeHtml(termLabel(game))}</div>
    <div class="project-tags"><span class="tag warn">${daysLeft} days left</span><span class="tag ${graded ? 'hot' : 'blue'}">${graded ? 'Graded' : 'Not graded'}</span>
      <span class="tag ${school.gpa === null || school.gpa >= SCHOOL.probationGpa ? 'good' : 'bad'}">GPA: ${gpaText(school.gpa)}</span></div>
    <div class="project-progress"><div style="width:${game.day / game.termDays * 100}%"></div></div>`;
}

const DEGREE_PHRASES = { undergrad: (major) => `a degree in ${major}`, master: (major) => `a master's in ${major}`, phd: (major) => `a PhD in ${major}` };
const countOf = (count, word) => `${count === 0 ? 'no' : count} ${word}${count === 1 ? '' : 's'}`;
const band = (value, [low, mid, high], words) => (value < low ? words[0] : value < mid ? words[1] : value < high ? words[2] : words[3]);

/** The age button at university: the degree, the record so far, the body and the bank. */
export function schoolJourneyPanel(game, worth) {
  const player = game.player;
  const school = game.school;
  const record = [school.gpa === null ? 'no grades yet' : `a cumulative GPA of ${school.gpa.toFixed(2)}`, countOf(school.papers, 'paper'), countOf(school.internships, 'internship'), countOf(school.clubs.length, 'club')];
  const now = [`Today, at ${Math.floor(player.age)}, it is the ${termLabel(game)}: ${record.join(', ')}.`];
  if (school.probation) now.push('The dean has the transcript open: academic probation.');
  now.push(`${band(player.health, [30, 55, 80], ['The body is in trouble', 'Health is worn thin', 'Health is decent', 'Health is strong'])}, and ${band(player.motivation, [25, 50, 75], ['the spark is nearly gone', 'motivation is flat', 'motivation is steady', 'motivation is high'])}.`);
  if (game.partner) now.push(`${player.name.split(' ')[0]} is seeing ${game.partner.name.split(' ')[0]}.`);
  now.push(worth < 0 ? `Student debt stands at ${formatMoney(-worth)}.` : `The savings stand at ${formatMoney(worth)}.`);
  const opening = `${player.name}, ${game.character.mbti}, started university in ${game.startYear} and is working toward ${DEGREE_PHRASES[school.level](majorOf(game).name)}.`;
  return `${head(`Age ${Math.floor(player.age)}`, 'The story so far')}
    <div class="story-body">${[opening, now.join(' ')].map((text) => `<p>${escapeHtml(text)}</p>`).join('')}</div>`;
}
