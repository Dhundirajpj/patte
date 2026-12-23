// Default Faster Finger First: familiar answers, creative clues. The old bank
// remains an immutable archive so persisted numeric question indices still work.
import {ahaPacks1} from './aha-words-1.mjs';
import {ahaPacks2} from './aha-words-2.mjs';
import {ahaPacks3} from './aha-words-3.mjs';
import {ahaPacks4} from './aha-words-4.mjs';
export const wordThemes=['Everyday objects','Home & kitchen','Nature around us','Actions & habits','Feelings & ideas','Work, school & play','Travel & places','Food & drink','Body & senses'];
export const wordCategories=[1,...wordThemes.map((_,i)=>18+i)];
export const answerKey=value=>String(value??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const alternatives={
 'rubber band':['elastic band'],'eraser':['rubber'],'torch':['flashlight'],'glasses':['spectacles','eyeglasses'],
 'cupboard':['cabinet'],'pot holder':['oven mitt','oven glove'],'refrigerator':['fridge'],'tap':['faucet'],
 'lift':['elevator'],'footpath':['sidewalk','pavement'],'roundabout':['traffic circle'],'suitcase':[],
 'peeler':['vegetable peeler'],'grater':['cheese grater'],'whisk':['egg whisk'],'zipper':['zip','zip fastener'],
 'pillow':['bed pillow'],'calculator':[],'pencil case':['pen case'],'bicycle':['bike'],
 'crossing':['pedestrian crossing'],'helmet':['crash helmet'],'coaster':['drink coaster'],
 'tissue':['facial tissue'],'mop':[],'toastie':['toasted sandwich','grilled sandwich'],
 'noodles':[],'marinade':[],'tyre':['tire'],'chalk':[],'queue':['line'],
 'sunrise':['sun rise'],'sunset':['sun set'],'overpass':['flyover'],'hair':[],
 'frown':[],'eyelid':[],'yolk':['egg yolk'],'breeze':[],'rainbow':['rain bow'],
 'flashlight':['torch'],'grip':[],'horizon':[],'doorknob':['door knob'],
};
function opening(answer,tier,seed){
 const a=answer.toUpperCase().replace(/[^A-Z ]/g,'');
 const words=a.split(/\s+/).filter(Boolean);
 const first=words[0],last=words.at(-1);
 // Tier is driven by clue creativity, not answer familiarity: spelling information
 // is a secondary aid. Hard gives an internal fragment instead of an edge.
 if(tier===0)return 'Starts with “'+first.slice(0,Math.min(2,first.length-1||1))+'”';
 if(tier===1)return seed%2?'Starts with “'+first.slice(0,Math.min(2,first.length-1||1))+'”':'Ends with “'+last.slice(-Math.min(2,last.length-1||1))+'”';
 const pairs=words.flatMap(w=>Array.from({length:Math.max(0,w.length-1)},(_,i)=>w.slice(i,i+2)));
 const inner=pairs.length>2?pairs.slice(1,-1):pairs;
 return 'Contains “'+inner[seed%inner.length]+'”';
}
export const makeAhaBank=(offset=3000)=>{
 const source=[...ahaPacks1,...ahaPacks2,...ahaPacks3,...ahaPacks4];
 const seen=new Set(),bank=[];
 for(const pack of source)for(const row of pack.rows.trim().split('\n')){
  const [rawTier,answer,...hints]=row.split('|');
  const tier=Number(rawTier),key=answerKey(answer);
  if(![0,1,2].includes(tier)||!wordCategories.includes(pack.category)||!key||
     seen.has(key)||hints.length!==3||new Set(hints).size!==3||hints.some(h=>h.length<20||h.length>160))
   throw Error('Invalid authored word riddle: '+answer);
  seen.add(key);
  const aliases=(alternatives[answer.toLowerCase()]??[]).filter(a=>answerKey(a)!==key);
  bank.push({id:'fff-'+String(offset+bank.length+1).padStart(4,'0'),category:pack.category,answer,opening:opening(answer,tier,bank.length),
   hints,kind:'aha-riddle',wordDifficulty:0,clueDifficulty:tier,difficulty:tier,...(aliases.length?{aliases}:{})});
 }
 return bank;
};
// Canonical answer or explicitly equivalent phrase; used across archived and
// replacement records so an in-progress match cannot see the same solution twice.
export const answerKeys=q=>[q.answer,...(q.aliases??[])].map(answerKey);
