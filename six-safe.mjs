export const specials = ['2×', 'Half', 'Flip 3', 'Freeze', 'Steal', 'Help', 'Second Life'];

export function roundScore(cards, power = 0) {
  const ordered = [...cards].sort((a, b) => a - b);
  const total = ordered.reduce((sum, card) => sum + card, 0);
  const links = ordered.slice(1).filter((card, i) => card === ordered[i] + 1).length;
  return Math.floor((total + 4 * links) * 2 ** power);
}

export function newSix(n, config, previous, shuffle) {
  const repeat = previous && !previous.matchWinners.length;
  const dealer = repeat ? (previous.dealer + 1) % n : shuffle(Array.from({length:n}, (_, i) => i))[0];
  const numbers = shuffle(Array.from({length:10}, (_, i) => Array(i + 1).fill(i + 1)).flat());
  const lines = Array(n);
  for (let offset = 1; offset <= n; offset++) lines[(dealer + offset) % n] = [numbers.pop()];
  return {
    key:'sixSafe', n, config, dealer, turn:(dealer + 1) % n, phase:'play',
    points:repeat ? [...previous.points] : Array(n).fill(0),
    history:repeat ? [...previous.history] : [],
    matchWinners:[], handWinners:[], stock:shuffle([...numbers, ...specials]),
    lines, states:Array(n).fill('active'), lives:Array(n).fill(false), powers:Array(n).fill(0),
    pending:null, forced:[], lastDraw:null, notice:''
  };
}
const active = (game, seat) => game.states[seat] === 'active';
const targetable = (game, seat) => active(game, seat) || game.states[seat] === 'stayed';
const score = (game, seat) => roundScore(game.lines[seat], game.powers?.[seat] ?? 0);

function targets(game, special, actor) {
  return game.lines.flatMap((cards, seat) => {
    if (special === 'Second Life') return targetable(game, seat) && !game.lives?.[seat] ? [{seat}] : [];
    if (special === 'Flip 3' || special === 'Freeze') return targetable(game, seat) ? [{seat}] : [];
    if (!active(game, seat)) return [];
    if (!['Steal', 'Help'].includes(special)) return [{seat}];
    if (seat === actor || !targetable(game, actor)) return [];
    const from = special === 'Steal' ? cards : game.lines[actor];
    const to = special === 'Steal' ? game.lines[actor] : cards;
    return from.filter(card => !to.includes(card)).map(card => ({seat, card}));
  });
}

export function sixOptions(game, seat) {
  if (game.phase !== 'play' || game.turn !== seat || !targetable(game, seat)) return {};
  if (game.pending) return {special:game.pending.special, targets:targets(game, game.pending.special, seat)};
  return {hit:game.stock.length > 0, stay:game.lines[seat].length > 0};
}

function settle(game, six = null) {
  const delta = game.lines.map((_, seat) => game.states[seat] === 'bust' ? 0 : score(game, seat) + (seat === six ? 6 : 0));
  game.points = game.points.map((points, seat) => points + delta[seat]);
  const high = Math.max(...game.points);
  const leaders = game.points.flatMap((points, seat) => points === high ? [seat] : []);
  game.matchWinners = high >= game.config.goal && leaders.length === 1 ? leaders : [];
  game.handWinners = six === null ? [] : [six];
  game.history.push({delta, winners:game.handWinners, six});
  game.phase = 'result';
  game.pending = null;
  game.forced=[];
  game.normalTurn=null;
  game.notice = high >= game.config.goal && leaders.length > 1
    ? 'Tied at the top · play another round' : 'Round complete · scores banked';
}

function checkSafe(game, seat) {
  if (game.lines[seat].length !== 6) return;
  game.states[seat] = 'safe';
  settle(game, seat);
}

function draw(game, seat) {
  const card = game.stock.pop();
  game.lastDraw = {seat, card, serial:(game.lastDraw?.serial??0)+1};
  if (typeof card === 'number') {
    const duplicate = game.lines[seat].includes(card);
    if (duplicate && game.lives[seat]) {
      game.lives[seat] = false;
      game.lastSaved = {seat, card, until:Date.now()+2000};
      return;
    }
    game.lines[seat].push(card);
    if (duplicate) game.states[seat] = 'bust';
    else checkSafe(game, seat);
  } else if (targets(game, card, seat).length) {
    game.pending = {special:card, actor:seat};
  } else {
    game.notice = card + ' discarded · no eligible player or card';
  }
}

function resume(game) {
  while (game.phase === 'play' && !game.pending && game.forced.length && game.stock.length) {
    const next = game.forced.at(-1);
    if (!next.remaining || !targetable(game, next.seat)) game.forced.pop();
    else {
      next.remaining--;
      draw(game, next.seat);
    }
  }
  if (game.phase === 'result') return;
  if (game.pending) {
    game.turn = game.pending.actor;
    return;
  }
  if (game.stock.length && game.states.some(state => state === 'active')) {
    for (let offset = 1; offset <= game.n; offset++) {
      const next = (game.normalTurn + offset) % game.n;
      if (targetable(game, next)) {
        game.turn = next;
        delete game.normalTurn;
        return;
      }
    }
  }
  delete game.normalTurn;
  settle(game);
}

export function sixMove(game, seat, action, value) {
  const options = sixOptions(game, seat);
  const choice = action === 'special' && options.targets?.find(t => t.seat === value?.seat && t.card === value?.card);
  if (!choice && !(['hit', 'stay'].includes(action) && options[action])) throw Error('That move is unavailable.');
  game.forced ??= [];
  game.lives ??= Array(game.n).fill(false);
  game.lastSaved = null;
  game.powers ??= Array(game.n).fill(0);
  game.normalTurn ??= seat;
  game.notice = '';
  if (choice) {
    const {special} = game.pending;
    const target = choice.seat;
    game.pending = null;
    game.lastSpecial = {special, seat, target, card:choice.card, until:Date.now()+2000};
    if (special === 'Freeze') game.states[target] = 'frozen';
    else if (special === 'Second Life') game.lives[target] = true;
    else if (special === 'Flip 3') game.forced.push({seat:target, remaining:3});
    else if (special === '2×' || special === 'Half') game.powers[target] += special === '2×' ? 1 : -1;
    else {
      const from = special === 'Steal' ? target : seat;
      const to = special === 'Steal' ? seat : target;
      game.lines[from].splice(game.lines[from].indexOf(choice.card), 1);
      game.lines[to].push(choice.card);
      checkSafe(game, to);
    }
  } else if (action === 'stay') game.states[seat] = 'stayed';
  else {
    game.states=game.states.map(state=>state==='stayed'?'active':state);
    draw(game, seat);
  }
  resume(game);
}

export function sixView(game, seat) {
  const {key, phase, turn, dealer, points, history, matchWinners, handWinners, notice, lines, states, lastDraw, lastSpecial, lastSaved, lives, powers, pending} = game;
  return {
    key, phase, turn, dealer, points, history, matchWinners, handWinners, notice, lines, states, lastDraw, lastSpecial, lastSaved, lives, powers, pending,
    help:game.config.help, hand:[], counts:lines.map(cards => cards.length),
    options:sixOptions(game, seat), stockCount:game.stock.length, goal:game.config.goal,
    live:lines.map((_, i) => phase === 'result' || states[i] === 'bust' ? 0 : score(game, i))
  };
}

export function sixBot(game, seat) {
  const options = sixOptions(game, seat);
  if (options.special) {
    const choices = options.targets;
    const preferred = ['2×','Second Life'].includes(options.special) ? choices.find(t => t.seat === seat)
      : ['Half','Flip 3','Freeze'].includes(options.special) ? choices.find(t => t.seat !== seat) : null;
    return ['special', preferred ?? choices[0]];
  }
  if (!options.hit) return options.stay ? ['stay'] : null;
  const cards=game.lines[seat];
  const total=game.points[seat]+score(game,seat);
  const lead=Math.max(...game.points.map((points,i)=>i===seat?total:points+(game.states[i]==='bust'?0:score(game,i))));
  if(total>=game.config.goal&&total===lead)return ['stay'];
  if(!options.stay||cards.length<=2||game.lives?.[seat])return ['hit'];
  const visible=game.lines.flat();
  const duplicates=cards.reduce((count,card)=>count+Math.max(0,card-visible.filter(number=>number===card).length),0);
  const risk=duplicates/game.stock.length;
  const limit=0.38+(total<lead?0.1:0)+(cards.length===5?0.06:0);
  return [risk>=limit?'stay':'hit'];
}
