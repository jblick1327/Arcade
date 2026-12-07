'use strict';

function buildRules() {
  const DURATION = 75000;
  const CODES = ['I-001', '1-001', 'I-00I', '1-00I'];
  function ticketFor(number) {
    const printed = (number * 7 + Math.floor(number / 3)) % CODES.length;
    const reverse = number % 4 === 0;
    return { code: CODES[printed], reverse, answer: CODES[reverse ? 3 - printed : printed] };
  }
  function createRun(start, onFinish) {
    const run = {
      deadline: start + DURATION,
      readyAt: start + 3500,
      ticket: 1,
      score: 0,
      rejected: 0,
      finished: false,
      message: 'Initializing the initialization. Please wait.',
    };
    function tick(now) {
      if (!run.finished && now >= run.deadline) {
        run.finished = true;
        run.message = 'Office closed. All remaining paperwork has been shredded.';
        onFinish(run.score);
      }
      return run;
    }
    function file(code, now) {
      tick(now);
      if (run.finished || now < run.readyAt || !CODES.includes(code)) return false;
      const ticket = ticketFor(run.ticket);
      if (code !== ticket.answer) {
        run.rejected++;
        run.score = Math.max(0, run.score - 1);
        run.message = 'WRONG FORM. One previously accepted form has been unaccepted.';
      } else if (run.ticket % 3 === 0) {
        run.rejected++;
        run.message = 'Correct form rejected because the toner is spiritually depleted.';
      } else {
        run.score++;
        run.message = 'Accepted provisionally. Do not celebrate.';
      }
      run.ticket++;
      run.readyAt = now + 2600 + (run.ticket % 4) * 650;
      return true;
    }
    return { run, tick, file };
  }
  return { DURATION, CODES, ticketFor, createRun };
}

const ApprovalRules = buildRules();
if (typeof module !== 'undefined') module.exports = ApprovalRules;
