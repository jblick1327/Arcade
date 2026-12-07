'use strict';

const $ = (id) => document.getElementById(id);
const buttons = Array.from($('forms').querySelectorAll('button'));
let session = null;
let timer = null;

function draw(now) {
  if (!session) return;
  const run = session.tick(now);
  const ticket = ApprovalRules.ticketFor(run.ticket);
  $('score').textContent = run.score;
  $('rejected').textContent = run.rejected;
  $('time').textContent = (Math.max(0, run.deadline - now) / 1000).toFixed(1);
  $('number').textContent = String(run.ticket).padStart(3, '0');
  $('code').textContent = run.finished ? 'CLOSED' : ticket.code;
  $('directive').textContent = run.finished
    ? 'Try again if you insist.'
    : ticket.reverse ? 'OPPOSITE CODE REQUIRED' : 'COPY CODE EXACTLY';
  $('message').textContent = run.message;
  const waiting = Math.max(0, run.readyAt - now);
  buttons.forEach((button) => { button.disabled = run.finished || waiting > 0; });
  $('queue').textContent = run.finished ? 'Desk closed.' : waiting > 0
    ? 'Processing nothing (' + (waiting / 1000).toFixed(1) + 's)'
    : 'You may now submit one form.';
  // This is a decorative estimate, deliberately unrelated to the real queue.
  $('bar').style.width = run.finished ? '0%' : (waiting ? 97 : 13) + '%';
  if (run.finished) {
    clearInterval(timer);
    timer = null;
  }
}

async function save(score) {
  $('save').textContent = 'Transmitting your disappointing result...';
  const result = await Arcade.submitScore(score);
  $('save').textContent = result.ok
    ? (result.offline ? 'Offline score: ' : 'Score saved: ') + score + '. No certificate will be issued.'
    : 'Score not saved (' + result.reason + '). Naturally.';
  $('start').disabled = false;
  $('start').textContent = 'Repeat this unfortunate experience';
}

$('start').addEventListener('click', () => {
  if (timer !== null || $('start').disabled) return;
  $('start').disabled = true;
  $('save').textContent = '';
  const now = performance.now();
  session = ApprovalRules.createRun(now, save);
  draw(now);
  timer = setInterval(() => draw(performance.now()), 100);
});

buttons.forEach((button) => button.addEventListener('click', () => {
  if (!session) return;
  const now = performance.now();
  session.file(button.textContent.trim(), now);
  draw(now);
}));
