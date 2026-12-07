// The onboarding cinematic: graduation day, caps in the air, then the
// first morning at the new job. A few lines of text over a drawn scene.

import { titleOf } from '../sim/game.js';
import { calendarYear } from '../sim/era.js';
import { drawIntroBeat } from './intro-scenes.js';

export function createIntro(canvas, lineElement) {
  const context = canvas.getContext('2d');
  let lines = [];
  let index = 0;
  let done = null;
  let started = 0;
  let typing = null;
  let animation = 0;
  let beatStarted = 0;
  let data = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function play(game, onDone) {
    const character = game.character;
    // A school graduate's career starts in the year they leave school, not the year they enrolled.
    const year = game.schoolRecord ? calendarYear(game) : game.startYear ?? new Date().getFullYear();
    lines = [
      openingLine(game, year),
      `${character.mbti}. IQ ${character.iq}. Political sense ${character.pol}. ${character.archetype}: ${character.blurb}`,
      `Monday, 8:00 AM. ${game.org.companyName}, ${game.org.divisionNames[game.org.divisionIndex]} division. The badge says ${titleOf(game, 0)}.`,
      `There are eight rungs on this ladder, and everyone in the building wants the next one. Pace yourself: it is forty years to the top.`,
    ];
    index = 0;
    done = onDone;
    started = performance.now();
    beatStarted = started;
    data = { look: game.player.look, name: game.player.name, year, company: game.org.companyName, seed: game.seed ?? 1 };
    resize();
    showLine();
    cancelAnimationFrame(animation);
    animation = requestAnimationFrame(draw);
  }

  function formatSavings(amount) {
    return `$${Math.round(Math.abs(amount) / 1000)}k`;
  }

  function moneyLine(amount) {
    return amount >= 0 ? `${formatSavings(amount)} in the bank` : `${formatSavings(amount)} of student debt`;
  }

  function openingLine(game, year) {
    const name = game.character.name;
    const record = game.schoolRecord;
    if (record?.expelled) return `${year}. ${name} leaves campus without a degree, with ${moneyLine(game.savings)} and something to prove.`;
    const diploma = { master: 'a master\'s degree', phd: 'a doctorate' }[record?.level] ?? 'a diploma';
    if (record?.dismissed) return `${year}. ${name} leaves grad school early, with ${diploma} from before it, ${moneyLine(game.savings)}, and a record to explain.`;
    if (game.journal?.some((entry) => entry.kind === 'masteredOut')) return `${year}. ${name} leaves the PhD with ${diploma}, ${moneyLine(game.savings)}, and a plan B.`;
    return `Class of ${year}. ${name} crosses the stage with ${diploma}, ${moneyLine(game.savings)}, and a plan.`;
  }

  function showLine() {
    clearInterval(typing);
    const text = lines[index];
    let shown = 0;
    lineElement.textContent = '';
    typing = setInterval(() => {
      shown += 2;
      lineElement.textContent = text.slice(0, shown);
      if (shown >= text.length) clearInterval(typing);
    }, 18);
  }

  function next() {
    if (lineElement.textContent.length < lines[index].length) {
      clearInterval(typing);
      lineElement.textContent = lines[index];
      return;
    }
    index += 1;
    beatStarted = performance.now();
    if (index >= lines.length) {
      skip();
      return;
    }
    showLine();
  }

  function skip() {
    clearInterval(typing);
    cancelAnimationFrame(animation);
    const finish = done;
    done = null;
    if (finish) finish();
  }

  function draw(now) {
    const rect = canvas.getBoundingClientRect();
    // A frame's timestamp can fall just before the beat began.
    drawIntroBeat(context, rect.width, rect.height, index, Math.max(0, now - beatStarted) / 1000, data);
    animation = requestAnimationFrame(draw);
  }

  return { play, next, skip, resize };
}
