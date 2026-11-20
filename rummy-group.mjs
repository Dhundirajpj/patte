export const cardRank = card => Number(card.split(':')[0].slice(0,-1));
export const cardSuit = card => card.split(':')[0].slice(-1);

export function groupType(members, ranks, suits, wild){
  const count=members.length;
  if(count<3||count>13)return -1;
  const natural=members.filter(i=>!wild[i]);
  const runs=indices=>{
    if(new Set(indices.map(i=>suits[i])).size>1||indices.some(i=>!ranks[i]))return false;
    const nums=indices.map(i=>ranks[i]);
    if(new Set(nums).size!==nums.length)return false;
    const span=values=>!values.length||Math.max(...values)-Math.min(...values)<count;
    return span(nums)||span(nums.map(n=>n===1?14:n));
  };
  if(runs(members))return 2;
  if(runs(natural))return 1;
  const unique=new Set(natural.map(i=>suits[i]));
  return count<=4&&natural.every(i=>ranks[i]===ranks[natural[0]])&&unique.size===natural.length?0:-1;
}

export function classifyRummyGroup(cards, cut){
  const ranks=cards.map(cardRank), suits=cards.map(cardSuit);
  const wildRank=cardRank(cut)||1;
  return groupType(cards.map((_,i)=>i),ranks,suits,ranks.map(rank=>rank===0||rank===wildRank));
}
