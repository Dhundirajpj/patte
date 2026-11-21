const streets = () => Array.from({length: 4}, () => ({}));
const increment = (record, key, amount = 1) => { record[key] = (record[key] ?? 0) + amount; };

function positions(game) {
  const dealt = Array.from({length: game.n}, (_, offset) => (game.dealer + offset) % game.n)
    .filter(seat => game.hands[seat].length);
  const early = [[], ['CO'], ['HJ', 'CO'], ['UTG', 'HJ', 'CO'], ['UTG', 'LJ', 'HJ', 'CO'], ['UTG', 'UTG+1', 'LJ', 'HJ', 'CO']];
  const labels = dealt.length === 2?['BTN/SB', 'BB']:['BTN', 'SB', 'BB', ...early[dealt.length - 3]];
  return Object.fromEntries(dealt.map((seat, index) => [seat, labels[index]]));
}

// Keep the full betting sequence private. The public table log is abbreviated for display.
export function recordPokerAction(game, seat, action, canRaise) {
  game.sessionActions?.push([seat, game.street, action, canRaise, game.stacks[seat] === 0]);
}

function handStats(game) {
  const position = positions(game);
  const players = game.hands.map(() => ({actions: streets(), rates: {}, vpip: false, pfr: false, allIn: false, folded: 4}));
  const preflop = {raises: 0, limpers: 0, callsAfterRaise: 0, lastRaiser: null, steal: false};
  let street = 0, firstBettor = null, betCount = 0, cBet = false, previousCBet = false;
  let checked = new Set();
  for (const [seat, nextStreet, action, canRaise, allIn] of game.sessionActions) {
    if (nextStreet !== street) {
      previousCBet = cBet;
      street = nextStreet;
      firstBettor = null;
      betCount = 0;
      cBet = false;
      checked = new Set();
    }
    const player = players[seat];
    const opportunity = (key, happened) => { player.rates[key] ??= Number(happened); };
    const aggressive = action === 'bet' || action === 'raise';
    increment(player.actions[street], action);
    if (action === 'fold') player.folded = street;
    if (allIn && (aggressive || action === 'call')) player.allIn = true;
    if (street === 0) {
      const {raises, limpers, callsAfterRaise} = preflop;
      const unopened = raises === 0 && limpers === 0;
      const stealSeat = ['CO', 'BTN', 'SB', 'BTN/SB'].includes(position[seat]);
      if (unopened && canRaise) {
        opportunity('rfi', aggressive);
        if (stealSeat) opportunity('steal', aggressive);
      }
      if (!raises && position[seat] !== 'BB') opportunity('limp', action === 'call');
      if (raises && !player.vpip && !['SB', 'BB', 'BTN/SB'].includes(position[seat])) opportunity('coldCall', action === 'call');
      if (raises === 1) {
        if (canRaise) opportunity('threeBet', aggressive);
        if (canRaise && callsAfterRaise > 0) opportunity('squeeze', aggressive);
        if (preflop.steal && ['SB', 'BB'].includes(position[seat])) opportunity(position[seat] === 'SB'?'foldSB':'foldBB', action === 'fold');
      }
      if (raises === 2) {
        opportunity('fold3', action === 'fold');
        if (canRaise) opportunity('fourBet', aggressive);
      }
      if (raises === 3) opportunity('fold4', action === 'fold');
      if (action === 'call') {
        player.vpip = true;
        if (raises === 0) preflop.limpers++;
        if (raises === 1) preflop.callsAfterRaise++;
      }
      if (aggressive) {
        player.vpip = player.pfr = true;
        preflop.steal = unopened && stealSeat;
        preflop.raises++;
        preflop.lastRaiser = seat;
      }
      continue;
    }
    const canContinue = (street === 1 || previousCBet) && seat === preflop.lastRaiser;
    if (!betCount && canContinue && canRaise) opportunity('cbet'+street, action === 'bet');
    if (betCount === 1 && cBet && firstBettor !== seat) opportunity('foldCbet'+street, action === 'fold');
    if (betCount && checked.has(seat) && canRaise) opportunity('checkRaise'+street, action === 'raise');
    if (action === 'check') checked.add(seat);
    if (aggressive) {
      if (betCount === 0) {
        firstBettor = seat;
        cBet = canContinue;
      }
      betCount++;
    }
  }
  const payouts = game.history.at(-1).chips;
  return players.flatMap((player, seat) => {
    if (!position[seat]) return [];
    const seen = [3, 4, 5].map((cards, index) => game.board.length >= cards && player.folded > index);
    const showdown = game.showdown && !game.folded[seat];
    return [{...player, seat, position: position[seat], seen, showdown,
      won: payouts[seat][0] > 0, net: game.stacks[seat] - game.initial[seat]}];
  });
}

export function settlePokerSession(report, game, members) {
  if (!game.sessionActions) {
    report.legacy = true;
    return;
  }
  report.hands++;
  if (game.showdown) report.showdowns++;
  const bigBlind = game.config.bigBlind;
  for (const hand of handStats(game)) {
    const member = members[hand.seat];
    const player = report.players[member.key] ??= {net: 0, bb: 0, showdownNet: 0, nonShowdownNet: 0,
      biggestWin: 0, biggestLoss: 0, counts: {}, rates: {}, actions: streets(), positions: {}};
    player.name = member.name;
    player.bot = member.bot;
    const position = player.positions[hand.position] ??= {hands: 0, vpip: 0, pfr: 0, bb: 0, net: 0};
    const bb = hand.net / bigBlind;
    increment(player.counts, 'hands');
    for (const key of ['won', 'vpip', 'pfr', 'allIn', 'showdown']) if (hand[key]) increment(player.counts, key);
    for (const [index, key] of ['flop', 'turn', 'river'].entries()) if (hand.seen[index]) increment(player.counts, key);
    if (hand.won && hand.seen[0]) increment(player.counts, 'wonFlop');
    if (hand.won && hand.showdown) increment(player.counts, 'wonShowdown');
    player.net += hand.net;
    player.bb += bb;
    player[hand.showdown?'showdownNet':'nonShowdownNet'] += hand.net;
    player.biggestWin = Math.max(player.biggestWin, hand.net);
    player.biggestLoss = Math.min(player.biggestLoss, hand.net);
    position.hands++;
    position.vpip += Number(hand.vpip);
    position.pfr += Number(hand.pfr);
    position.bb += bb;
    position.net += hand.net;
    for (const [key, value] of Object.entries(hand.rates)) {
      const pair = player.rates[key] ??= [0, 0];
      pair[0] += value;
      pair[1]++;
    }
    for (const [street, actions] of hand.actions.entries()) {
      for (const [action, count] of Object.entries(actions)) increment(player.actions[street], action, count);
    }
  }
  delete game.sessionActions;
}
