// Server-only curated association packs. The released selection is frozen so
// appending/revising the draft packs need not renumber existing questions.
import {geography} from './geography.mjs';
import {science} from './science.mjs';
import {culture} from './culture.mjs';
import {historyMyth} from './history-myth.mjs';
import {technologyBusiness} from './technology-business.mjs';
import {foodNature} from './food-nature.mjs';
import {mixed} from './mixed.mjs';
export const genres=['General','Wordplay','General knowledge','Entertainment','Sports','Trivia','India','Science','Technology','Geography','History','Mythology','Food & Cooking','Nature & Wildlife','Literature','Arts & Architecture','Music','Business & Economics'];
const packs=[...geography,...science,...culture,...historyMyth,...technologyBusiness,...foodNature,...mixed];
const key=value=>value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const plain=value=>value.toLowerCase().trim();
const hash=value=>{let h=2166136261;for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
const containsAnswer=(hint,answer)=>plain(hint).includes(plain(answer))||key(hint).includes(key(answer));
export const combinedTier=(word,clue)=>word+clue<=1?0:word+clue===2?1:2;
const aliases={
 'united states':['USA','US','United States of America'],'united kingdom':['UK'],'czechia':['Czech Republic'],'turkey':['Türkiye','Turkiye'],'myanmar':['Burma'],'maldives':['The Maldives'],'the gambia':['Gambia'],'sri jayewardenepura kotte':['Sri Jayawardenepura Kotte','Kotte'],'bangalore':['Bengaluru'],'bengaluru':['Bangalore'],'mumbai':['Bombay'],'kolkata':['Calcutta'],'chennai':['Madras'],'mysuru':['Mysore'],'vadodara':['Baroda'],'kolkata':['Calcutta'],'odisha':['Orissa'],'varanasi':['Banaras','Benares'],'dwaraka':['Dwarka'],'male':['Malé'],'sao paulo':['São Paulo'],'bogota':['Bogotá'],'zloty':['Złoty'],'asuncion':['Asunción'],'chisinau':['Chișinău','Chisinau'],'tugrik':['Tögrög'],'sanaa':['Sana’a',"Sana'a"],'muhammad ali':['Cassius Clay'],'alfred nobel':[],'j j thomson':['J. J. Thomson','Joseph John Thomson'],'c v raman':['Chandrasekhara Venkata Raman','CV Raman'],'b r ambedkar':['Bhimrao Ambedkar','Babasaheb Ambedkar','BR Ambedkar'],'p v sindhu':['PV Sindhu','Pusarla Venkata Sindhu'],'m s dhoni':['MS Dhoni','Mahendra Singh Dhoni'],'p t usha':['PT Usha','Pilavullakandi Thekkeparambil Usha'],'m s swaminathan':['MS Swaminathan'],'a r rahman':['AR Rahman','Allah Rakha Rahman'],'j r r tolkien':['JRR Tolkien'],'j k rowling':['JK Rowling'],'r k narayan':['RK Narayan'],'m f husain':['MF Husain'],'s h raza':['SH Raza'],'r d burman':['RD Burman'],'s d burman':['SD Burman'],'m s subbulakshmi':['MS Subbulakshmi'],'b v doshi':['Balkrishna Doshi'],'f scott fitzgerald':['Francis Scott Fitzgerald'],'j d salinger':['JD Salinger'],'fyodor dostoevsky':['Fyodor Dostoyevsky','Dostoevsky'],'leo tolstoy':['Tolstoy'],'william shakespeare':['Shakespeare'],'jane austen':['Austen'],'charles dickens':['Dickens'],'michelangelo':['Michelangelo Buonarroti'],'leonardo da vinci':['Da Vinci'],'vincent van gogh':['Van Gogh'],'pablo picasso':['Picasso'],'claude monet':['Monet'],'franz kafka':['Kafka'],'gabriel garcia marquez':['Gabriel García Márquez','Garcia Marquez'],'jorge luis borges':['Borges'],'haruki murakami':['Murakami'],'johann sebastian bach':['JS Bach','Bach'],'wolfgang amadeus mozart':['Mozart'],'ludwig van beethoven':['Beethoven'],'pyotr ilyich tchaikovsky':['Tchaikovsky'],'frederic chopin':['Chopin','Frédéric Chopin'],'edvard munch':['Munch'],'gustav klimt':['Klimt'],'salvador dali':['Salvador Dalí','Dali'],'rene magritte':['René Magritte','Magritte'],'joan miro':['Joan Miró','Miro'],'haemoglobin':['hemoglobin'],'aluminium':['aluminum'],'sulfur':['sulphur'],'caesium':['cesium'],'neuron':['nerve cell'],'mitochondrion':['mitochondria'],'alveolus':['alveoli'],'villus':['villi'],'stoma':['stomata'],'thukpa':['thukpa soup'],'momo':['momos'],'pho':['phở'],'creme brulee':['crème brûlée'],'panna cotta':['pannacotta'],'puri':['Puri city'],'ganesha':['Ganesh','Ganapati'],'shiva':['Mahadev'],'saraswati':['Sarasvati'],'kartikeya':['Kartikeya','Kartik','Murugan'],'krishna':['Shri Krishna'],'rama':['Ram','Shri Ram'],'heracles':['Hercules'],'zeus':[],'poseidon':[],'athena':[],'hephaestus':['Hephaistos'],'yggdrasil':['Yggdrasill'],'the odyssey':['Odyssey'],'the aeneid':['Aeneid'],'divine comedy':['The Divine Comedy'],'nineteen eighty-four':['1984'],'three idiots':['3 Idiots'],'the lion the witch and the wardrobe':['The Lion, the Witch and the Wardrobe'],'e t the extra terrestrial':['ET','E.T.'],'the matrix':['Matrix'],'sacred games':[],'walle':['WALL-E'],'wankhede stadium':[],'the magic flute':['Magic Flute'],'the dark side of the moon':['Dark Side of the Moon'],'the great wave off kanagawa':['Great Wave off Kanagawa','The Great Wave'],'the birth of venus':['Birth of Venus'],'nfc':['near field communication'],'rfid':['radio frequency identification'],'sql':['structured query language'],'tcp':['transmission control protocol'],'udp':['user datagram protocol'],'json':['JavaScript Object Notation'],'xml':['Extensible Markup Language'],'html':['Hypertext Markup Language'],'css':['Cascading Style Sheets'],'gps':['Global Positioning System'],'pdf':['Portable Document Format'],'svg':['Scalable Vector Graphics'],'png':['Portable Network Graphics'],'jpeg':['JPG'],'okrs':['Objectives and Key Results'],'qr code':['Quick Response code'],'mona lisa':['La Gioconda']
};
const candidates=[];
for(let p=0;p<packs.length;p++){
 const pack=packs[p];
 const lines=pack.rows.trim().split('\n');
 for(let r=0;r<lines.length;r++){
  const parts=lines[r].split('|');
  if(parts.length!==5||!/^[012]{3}$/.test(parts[4]))throw Error('Bad quiz row '+p+':'+r);
  const [a,b,c,context,bands]=parts;
  const terms=[a,b,c];
  for(let i=0;i<3;i++){
   const answer=terms[i],word=Number(bands[i]);
   // Exclude overly long titles in a ten-second typing game, slogans, ambiguous
   // pronouns, chemical symbols, and descriptive filler as answers.
   if(key(answer).length<3||answer.length>36||!/[a-z]/i.test(answer)||answer.split(/\s+/).length>6||
     /^(the pilot|unnamed narrator|black|friday|joy|cooper|fold|bit|apple|hope|wind|sandals|dice game|bow|white adult colour|colourful face|sound recording|photoelectric current)$/i.test(answer))continue;
   if(pack.theme==='chemistry'&&i===1)continue;
   if(pack.category===13&&i!==0)continue; // animals/plants, not generic habitats
   if(pack.category===12&&i===2)continue; // foods and genuine ingredients
   if(pack.category===9&&i===2)continue; // avoid changing currencies as answers
   if(pack.theme==='science and discovery'&&i===2)continue; // avoid generic experiment materials
   if(pack.category===8&&i===2)continue;
   if(pack.category===17&&i===2)continue;
   if(pack.category===16&&i===2)continue; // compositions and musicians
   if(pack.category===15&&i===2)continue; // artworks and creators
   if(pack.category===3&&i===2)continue; // films and recognisable characters
   const other=[0,1,2].filter(j=>j!==i).map(j=>({value:terms[j],role:pack.roles[j]}));
   // Each prompt uses a genuine association, not its answer.
   if(other.some(x=>containsAnswer(x.value,answer))||containsAnswer(context,answer))continue;
   if(other[0].value===other[1].value)continue;
   const role=pack.category===4?(i===0?(r<45?'sporting event or competition':'athlete or sporting figure'):(i===1?'associated sporting term, achievement or venue':'associated sporting detail')):pack.roles[i];
   const proper=/^(athlete|sporting event|country|capital city|Indian state|Indian city|historical figure|scientist|author|literary work|character|artist|artwork|musician|composition|film|mythological figure|historical or cultural site|landmark)/i.test(role);
   candidates.push({ref:p+':'+r+':'+i,record:p+':'+r,category:pack.category,theme:pack.theme,answer,role,other,context,word,proper,primary:terms[0],primaryRole:pack.roles[0],priority:i===0?0:i===1?1:2,seed:hash(p+':'+r+':'+i)});
  }
 }
}
const byRef=new Map(candidates.map(c=>[c.ref,c]));
function opening(answer,challenge,seed){
 const words=answer.toUpperCase().match(/[A-Z]+/g)||[];
 const first=words[0],last=words.at(-1);
 // Extra opening information at Easy; weak internal pattern at Hard.
 if(challenge===0&&first?.length>=3&&answer.toUpperCase().startsWith(first.slice(0,3)))return 'Starts with “'+first.slice(0,3)+'”';
 if(challenge===0&&last?.length>=3&&answer.toUpperCase().endsWith(last.slice(-3)))return 'Ends with “'+last.slice(-3)+'”';
 if(challenge===1&&first?.length>=2&&answer.toUpperCase().startsWith(first.slice(0,2)))return 'Starts with “'+first.slice(0,2)+'”';
 if(challenge===1&&last?.length>=2&&answer.toUpperCase().endsWith(last.slice(-2)))return 'Ends with “'+last.slice(-2)+'”';
 const pairs=words.flatMap(w=>Array.from({length:Math.max(0,w.length-1)},(_,i)=>w.slice(i,i+2)));
 if(!pairs.length)return null;
 const interior=pairs.length>2?pairs.slice(1,-1):pairs;
 return 'Contains “'+interior[seed%interior.length]+'”';
}
const sentence=s=>s.replace(/[.!?]+$/,'')+'.';
function question(c,challenge,id){
 const op=opening(c.answer,challenge,c.seed);
 if(!op)return null;
 const [a,b]=c.seed%2===0?c.other:[c.other[1],c.other[0]],role=c.role,theme=c.theme;
 const describe=sentence(c.context);
 const anchors=`${a.value} and ${b.value}`;
 const direct=`${describe} Name the ${role}.`;
 const primaryAnchor=c.other.find(x=>x.value===c.primary);
 const secondaryAnchor=c.other.find(x=>x.value!==c.primary);
 const contextAsk=c.priority===0?direct:`${describe} Which ${role} is associated with that ${theme==='sports'?'sporting example':'subject'}?`;
 const pairAsk=c.priority===0?`Two traces point to the same ${role}: ${anchors}. What is it?`:
  `For ${primaryAnchor.value}, which ${role} is linked to ${secondaryAnchor.value}?`;
 const extraAsk=c.priority===0?`${describe} I also connect to ${b.value}. What am I?`:
  `${describe} Consider ${secondaryAnchor.value}; name the related ${role}.`;
 const variants=[
  // Easy: stronger spelling opening and more identifying information.
  [pairAsk,`${describe} Think of ${a.value}; name the ${role}.`,`${describe} The additional association is ${b.value}. Which ${role}?`],
  // Medium: independent contextual and cross-association clues.
  [contextAsk,pairAsk,extraAsk],
  // Hard: weaker spelling opening, no answer length, and less guided language.
  [contextAsk,pairAsk,extraAsk]
 ];
 // A chemical symbol is an almost direct answer shortcut: use the physical
 // context and application rather than print it in both harder clue choices.
 if(theme==='chemistry'&&c.priority===0&&challenge===2){
  const material=c.other.find(x=>x.role!=='chemical symbol').value;
  const symbol=c.other.find(x=>x.role==='chemical symbol').value;
  variants[2]=[direct,`The application is ${material}; my chemical symbol uses ${symbol.length} letter${symbol.length===1?'':'s'}. Identify the element.`,`${describe} Think about the use in ${material}.`];
 }
 let hints=variants[challenge];
 // Rotate presentation deterministically rather than always putting a fact type first.
 const shift=c.seed%3;hints=hints.slice(shift).concat(hints.slice(0,shift));
 if(hints.some(h=>h.length<16||containsAnswer(h,c.answer))||new Set(hints).size!==3)return null;
 const accepted=(aliases[plain(c.answer)]??[]).filter(a=>key(a)!==key(c.answer)&&a.length<=36);
 return {id,category:c.category,answer:c.answer,opening:op,hints,kind:'curated-association',wordDifficulty:c.word,clueDifficulty:challenge,
  difficulty:combinedTier(c.word,challenge),inflect:!c.proper,sourceKey:c.record,...(accepted.length?{aliases:accepted}:{})};
}
function challengeFor(word,tier){
 if(tier===0)return word<=1?0:null;
 if(tier===1)return 2-word;
 if(tier===2)return word>=1?2:null;
 return null;
}
function reservedKeys(questions){
 const seen=new Set();
 for(const q of questions)for(const v of [q.answer,...(q.aliases??[])])seen.add(key(v));
 return seen;
}
// Selection is only used by the offline builder. Runtime play uses the committed
// frozen manifest, including the assigned clue challenge for every record.
export function selectExpansion(legacy,total=2000){
 const used=reservedKeys(legacy),selected=[],counts=Array.from({length:genres.length},()=>[0,0,0]),records=new Set();
 // Prefer a distinct principal answer from a fact pack over several near-linked
 // answers. Interleave genres and tiers so no broad pool monopolises a band.
 const pool=candidates.sort((a,b)=>a.priority-b.priority||a.seed-b.seed);
 function add(category,tier,relax=false){
  const available=pool.filter(c=>c.category===category&&!used.has(key(c.answer))&&(relax||!records.has(c.record)));
  for(const c of available){
   const challenge=challengeFor(c.word,tier);if(challenge===null)continue;
   const q=question(c,challenge,'');
   if(!q||q.aliases?.some(a=>used.has(key(a))))continue;
   selected.push([c.ref,challenge]);counts[category][tier]++;records.add(c.record);
   for(const v of [q.answer,...(q.aliases??[])])used.add(key(v));
   return true;
  }
  return false;
 }
 const cats=Array.from({length:16},(_,i)=>i+2);
 // First provide broad coverage with strong unique records, then fill with
 // independently answerable associated entities if a particular tier needs them.
 for(const relax of [false,true]){
  let progress=true;
  while(progress&&selected.length<total){
   progress=false;
   for(const cat of cats)for(const tier of [0,1,2]){
    if(selected.length>=total)break;
    if(counts[cat][tier]>=[40,45,40][tier])continue;
    if(add(cat,tier,relax))progress=true;
   }
  }
 }
 // Redistribute deficits to genres with unused quality candidates, balancing
 // category totals and the less populated tiers. Never create duplicate answers.
 while(selected.length<total){
  let progress=false;
  for(const cat of [...cats].sort((a,b)=>counts[a].reduce((s,v)=>s+v,0)-counts[b].reduce((s,v)=>s+v,0))){
   for(const tier of [0,1,2].sort((a,b)=>counts[cat][a]-counts[cat][b])){
    if(add(cat,tier,true)){progress=true;break;}
   }
   if(selected.length>=total)break;
  }
  if(!progress)throw Error('Only '+selected.length+' valid unique expansion questions');
 }
 return {selected,counts,candidates:candidates.length};
}
export function materializeExpansion(selection,offset=1000){
 return selection.map(([ref,challenge],i)=>{
  const c=byRef.get(ref);if(!c)throw Error('Unknown frozen quiz source '+ref);
  const q=question(c,challenge,'fff-'+String(offset+i+1).padStart(4,'0'));
  if(!q)throw Error('Invalid frozen quiz source '+ref);
  return q;
 });
}
