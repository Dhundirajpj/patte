import { randomInt } from 'node:crypto';

export function roundScore(cards) {
  const ordered = [...cards].sort((a, b) => a - b);
  const total = ordered.reduce((sum, card) => sum + card, 0);
  const links = ordered.slice(1).filter((card, i) => card === ordered[i] + 1).length;
  return total + 4 * links;
}

export function newSix(n, config, previous, shuffle) {
  const repeat = previous && !previous.matchWinners.length;
  const dealer = repeat ? (previous.dealer + 1) % n : randomInt(n);
  const stock = shuffle(Array.from({ length: 60 }, (_, i) => i % 10 + 1));
  return {
    key: 'sixSafe', n, config, dealer, turn: (dealer + 1) % n, phase: 'play',
    points: repeat ? [...previous.points] : Array(n).fill(0),
    history: repeat ? [...previous.history] : [],
    matchWinners: [], handWinners: [], stock,
    lines: Array.from({ length: n }, () => [stock.pop()]),
    states: Array(n).fill('active'), lastDraw: null, notice: ''
  };
}

export function sixOptions(game, seat) {
  if (game.phase !== 'play' || game.turn !== seat) return {};
  return { hit: true, stay: true };
}

function settle(game) {
  const delta = game.lines.map((cards, i) => game.states[i] === 'bust' ? 0 : roundScore(cards));
  game.points = game.points.map((points, i) => points + delta[i]);
  const high = Math.max(...game.points);
  const leaders = game.points.flatMap((points, i) => points === high ? [i] : []);
  game.matchWinners = high >= game.config.goal && leaders.length === 1 ? leaders : [];
  const roundBest = Math.max(...delta);
  game.handWinners = delta.flatMap((points, i) => points === roundBest && points > 0 ? [i] : []);
  game.history.push({ delta, winners: game.handWinners });
  game.phase = 'result';
  game.notice = high >= game.config.goal && leaders.length > 1
    ? 'Tied at the top · play another round'
    : 'Round complete · scores banked';
}

export function sixMove(game, seat, action) {
  if (!sixOptions(game, seat)[action] || !['hit', 'stay'].includes(action)) {
    throw Error('That move is unavailable.');
  }
  game.notice = '';
  if (action === 'stay') {
    game.states[seat] = 'stayed';
  } else {
    const card = game.stock.pop();
    const duplicate = game.lines[seat].includes(card);
    game.lines[seat].push(card);
    game.lastDraw = { seat, card };
    if (duplicate) game.states[seat] = 'bust';
    else if (game.lines[seat].length === 6) game.states[seat] = 'safe';
  }
  for (let offset = 1; offset <= game.n; offset++) {
    const next = (seat + offset) % game.n;
    if (game.states[next] === 'active') {
      game.turn = next;
      return;
    }
  }
  settle(game);
}

export function sixView(game, seat) {
  const { key, phase, turn, dealer, points, history, matchWinners, handWinners, notice, lines, states, lastDraw } = game;
  return {
    key, phase, turn, dealer, points, history, matchWinners, handWinners, notice, lines, states, lastDraw,
    help: game.config.help, hand: [], counts: lines.map(cards => cards.length),
    options: sixOptions(game, seat), stockCount: game.stock.length, goal: game.config.goal,
    live: lines.map((cards, i) => phase === 'result' || states[i] === 'bust' ? 0 : roundScore(cards))
  };
}

export function sixBot(game, seat) {
  if (!sixOptions(game, seat).hit) return null;
  const cards = game.lines[seat];
  const score = roundScore(cards);
  return [score >= 25 || (score >= 15 && cards.length >= 4) || game.points[seat] + score >= game.config.goal
    ? 'stay' : 'hit'];
}
