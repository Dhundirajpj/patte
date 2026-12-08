import {h} from './mayasabha-cards.mjs';

export const steps = {
  support: ['Opening powers', 'Use your opening ability if your private card offers one.'],
  intel: ['Private intelligence', 'Check your card for a private read, an omen or a shot.'],
  day: ['Assembly vote', 'Discuss your clues. Vote separately to banish a player or relight a Jyoti.'],
  night: ['Night plans', 'Authorized Evil players can choose their attacks in private.'],
  ward: ['Ward and resolve', 'Council defenders can act before the locked Night attacks resolve.'],
  dawn: ['Dawn report', 'Read what happened overnight and check your private findings.'],
  result: ['Final verdict', 'The table can review the result and all revealed roles.'],
};

const scenes = {
  support: 'The court gathers beneath the lamps.',
  intel: 'Whispers travel through the mirrored hall.',
  day: 'The Assembly calls for a verdict.',
  night: 'The doors close. Plans move into shadow.',
  ward: 'The guardians take their places.',
  dawn: 'Light returns and the court counts what remains.',
  result: 'The hall falls silent.',
};
const phases = Object.keys(steps);
const nightPhases = ['night', 'ward', 'dawn'];
export const momentIcons = {
  shot: '➶', captured: '◇', shield: '⬡', rekindled: '✦', extinguished: '◌', result: '✴', timeSkipped: '»', ballot: '✓',
};

export function circuitPosition(match) {
  const night = nightPhases.includes(match.phase) || (match.winner && match.reason !== 'leadership');
  return (match.day - 1) * 2 + Number(Boolean(night));
}

export function stageView(match, controls) {
  const slot = circuitPosition(match);
  const stepIndex = phases.indexOf(match.phase);
  const night = slot % 2 === 1;
  const [title, help] = steps[match.phase];
  const markers = Array.from({length: match.maxRounds * 2}, (_, i) => {
    const dark = i % 2 === 1;
    const status = i === slot ? 'current' : i < slot ? 'past' : 'future';
    return `<li class="gh-circuit-node gh-${dark ? 'night' : 'day'}" data-status="${status}"${i === slot ? ' aria-current="step"' : ''}><span aria-hidden="true">${dark ? '☾' : '☀'}</span>${dark ? 'Night' : 'Day'} ${Math.floor(i / 2) + 1}</li>`;
  }).join('');
  const milestones = phases.slice(0, -1).map((phase, i) => {
    const status = i === stepIndex ? 'current' : i < stepIndex ? 'past' : 'future';
    return `<li data-status="${status}"${status === 'current' ? ' aria-current="step"' : ''}>${steps[phase][0]}</li>`;
  }).join('');
  const current = match.winner ? title : `${night ? 'Night' : 'Day'} ${match.day} · ${title}`;
  return `<section data-chapter="${match.phase}" class="gh-stage gh-stage-${night ? 'night' : 'day'}" aria-labelledby="gh-current-phase">
   <div class="gh-circuit-header">
    <strong>Round ${match.day} of ${match.maxRounds}</strong>
    <div class="gh-circuit-arrows">
     <button class="button" type="button" aria-label="Earlier rounds" data-action="timeline-back" aria-controls="gh-circuit">‹</button>
     <button class="button" type="button" aria-label="Later rounds" data-action="timeline-forward" aria-controls="gh-circuit">›</button>
    </div>
   </div>
   <ol id="gh-circuit" class="gh-circuit" tabindex="0" aria-label="Day and Night timeline">${markers}</ol>
   <div class="gh-stage-phase">
    <div class="gh-stage-phase-copy">
     <p class="gh-scene" aria-hidden="true">${scenes[match.phase]}</p>
     <h2 id="gh-current-phase">${h(current)}</h2>
     <p>${h(help)}</p>
    </div>
    ${match.winner ? '' : `<div class="gh-stage-clock"><strong id="gh-timer" role="timer"></strong><span class="gh-timer-track" aria-hidden="true"><span id="gh-timer-fill"></span></span></div>`}
   </div>
   ${match.winner ? '' : `<ol class="gh-steps" aria-label="Phases in this round">${milestones}</ol>`}
   ${controls ? `<div class="kt-actions gh-time-controls" aria-label="Host timer controls">${controls}</div>` : ''}
  </section>`;
}

export function paintTimelineArrows(rail) {
  const stage = rail.closest('.gh-stage');
  stage.querySelector('[data-action="timeline-back"]').disabled = rail.scrollLeft < 1;
  stage.querySelector('[data-action="timeline-forward"]').disabled = rail.scrollWidth - rail.clientWidth - rail.scrollLeft < 1;
}

export function showCurrentRound(rail) {
  const node = rail.querySelector('[aria-current="step"]');
  const railBox = rail.getBoundingClientRect();
  const nodeBox = node.getBoundingClientRect();
  const center = nodeBox.left + nodeBox.width / 2 - railBox.left;
  rail.scrollLeft += center - rail.clientWidth / 2;
  paintTimelineArrows(rail);
}
