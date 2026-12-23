// Quiz settings, answer equivalence and preliminary question difficulty bands.
import {categories} from './faster-finger-questions.mjs';
export const FFF_GENRE_MASK=(1<<(categories.length-1))-1;
export const FFF_LEVELS=['Easy','Medium','Hard'];
export const FFF_BOT_LEVELS=['easy','medium','pro'];
export const FFF_DEFAULTS={genreMask:FFF_GENRE_MASK,questionDifficulty:1,botSkill:1,goal:20};
const integer=(value,min,max,fallback)=>Number.isInteger(value)&&value>=min&&value<=max?value:fallback;
export function genreMaskForCategory(category){return Number.isInteger(category)&&category>0&&category<categories.length?1<<(category-1):FFF_GENRE_MASK;}
export function categoryForMask(mask){return mask>0&&(mask&(mask-1))===0?Math.log2(mask)+1:0;}
export function normalizeQuizSettings(config={}){
 const legacy=genreMaskForCategory(config.category);
 const mask=integer(config.genreMask,1,FFF_GENRE_MASK,legacy);
 // Compatibility with older engine calls that spread defaults then set a category.
 const genreMask=mask===FFF_GENRE_MASK&&legacy!==FFF_GENRE_MASK?legacy:mask;
 return {...config,genreMask,category:categoryForMask(genreMask),questionDifficulty:integer(config.questionDifficulty,0,2,1),
   botSkill:integer(config.botSkill,0,2,1),goal:integer(config.goal,10,50,20)};
}
export const includesGenre=(mask,category)=>Boolean(mask&(1<<(category-1)));
export const fffRotationEnded=g=>g?.key==='fasterFinger'&&g.phase==='result'&&g.round%g.n===0;
export const fffBotSkill=(config)=>FFF_BOT_LEVELS[normalizeQuizSettings(config).botSkill];

// Use exact normalized spelling, known accepted alternate words and inflections
// of the final word only. No edit-distance or fuzzy semantic matching.
const text=value=>typeof value==='string'?value.normalize('NFKC').trim().toLocaleLowerCase('en-US').replace(/[’]/g,"'").replace(/[‐‑‒–—]/g,'-'):'';
const key=value=>text(value).replace(/[\s-]+/g,'');
const uncountable=new Set('news physics mathematics economics gymnastics athletics photosynthesis osmosis tectonics doldrums overseas upstairs downstairs bluegrass sunglasses binoculars butterfingers cornflakes credits glasses eyeglasses innings'.split(' '));
const singularS=new Set('compass hourglass isthmus discus platypus octopus chrysalis ellipsis atlas glass overpass sundress lipgloss underpass eyewitness chorus cactus citrus compass basis diagnosis analysis status virus bus gas series species apparatus thesis oasis tennis chess rash cash iris canvas cosmos mathematics'.split(' '));
const irregular={person:'people',man:'men',woman:'women',child:'children',mouse:'mice',goose:'geese',tooth:'teeth',foot:'feet',ox:'oxen',analysis:'analyses',thesis:'theses',basis:'bases',diagnosis:'diagnoses',oasis:'oases',crisis:'crises',ellipsis:'ellipses',cactus:'cacti',fungus:'fungi',nucleus:'nuclei',phenomenon:'phenomena',criterion:'criteria',index:'indices',matrix:'matrices',leaf:'leaves',life:'lives',knife:'knives',wife:'wives',wolf:'wolves',shelf:'shelves',half:'halves',loaf:'loaves',self:'selves',calf:'calves',thief:'thieves',scarf:'scarves'};
const inverse=Object.fromEntries(Object.entries(irregular).map(([a,b])=>[b,a]));
const plural=w=>irregular[w]??(/[^aeiou]y$/.test(w)?w.slice(0,-1)+'ies':/(s|x|z|ch|sh)$/.test(w)?w+'es':w+'s');
function singular(w){
 if(inverse[w])return inverse[w];
 if(w.length<4||singularS.has(w)||uncountable.has(w)||/(ss|us|is)$/.test(w))return null;
 if(/[^aeiou]ies$/.test(w))return w.slice(0,-3)+'y';
 if(/(ches|shes|xes|zzes|sses)$/.test(w))return w.slice(0,-2);
 // Some common singular words end in s; do not strip them.
 return /s$/.test(w)?w.slice(0,-1):null;
}
const curated={
 'neuron':['nerve cell'], 'nerve cell':['neuron'],
 'tiebreak':['tie breaker'], 'qr code':['quick response code'],
 'light year':['lightyear'], 'black hole':['blackhole'],
 'epicentre':['epicenter'],
 'pangaea':['pangea'], 'epee':['épée'], 'sabre':['saber'],
 'water polo':['waterpolo'], 'stop motion':['stop-motion'],
 'sun screen':['sunscreen'], 'air conditioning':['air-conditioning'],
 'greyhound':['grayhound'], 'colourblind':['colorblind'],
 'aeroplane':['airplane'], 'airplane':['aeroplane'],
 'improvise':['improvisation','improvising'], 'innings':['inning'],
 'tornado':['tornadoes'], 'volcano':['volcanoes'], 'echo':['echoes'],
};
function forms(value){
 const v=text(value),result=new Set([key(v)]);
 const match=v.match(/^(.*?)([a-z]+)$/);
 if(!match)return result;
 const [,prefix,w]=match;
 if(uncountable.has(w))return result;
 if(inverse[w]){result.add(key(prefix+inverse[w]));return result;}
 const single=singular(w);
 if(single){if(plural(single)===w)result.add(key(prefix+single));return result;}
 result.add(key(prefix+plural(w)));
 return result;
}
export function fffAcceptedAnswer(question,guess){
 const candidate=key(guess);if(!candidate||!question?.answer)return false;
 const aliases=[question.answer,...(question.aliases??[]),...(curated[text(question.answer)]??[])];
 return aliases.some(answer=>forms(answer).has(candidate));
}

// Explicit specialist/common lists for the individually written bank; compound
// wordplay is graded by familiarity/length. These are editorial starting bands
// (not empirical player-performance data).
const easy=new Set('footnote autograph bookmark password echo whisper compass hourglass deadline shadow puzzle riddle silence reflection anagram telescope microscope thermometer volcano glacier tornado cyclone monsoon atmosphere gravity friction density molecule chromosome galaxy satellite comet asteroid fossil evaporation condensation curtain subtitle sequel flashback trailer credits backstage spotlight orchestra conductor tempo duet lullaby comedy animation costume prop makeup penalty dribble smash rally serve puck hurdle hurdles relay marathon century hat trick bouncer innings duck wicket sprint long jump high jump baton finish line podium water polo kayak canoe rowing museum gallery portrait landscape cuckoo peacock crocodile octopus jellyfish seahorse pollen nectar seedling aquarium barcode fingerprint watermark'.split(/ (?!(?:trick|jump|line|polo))/));
const hard=new Set(('spoonerism|oxymoron|euphemism|ambiguity|colophon|onomatopoeia|hyperbole|homophone|mnemonic|pseudonym|epitome|epitaph|eulogy|penumbra|solstice|equinox|seismograph|archipelago|isthmus|permafrost|inertia|buoyancy|refraction|diffraction|photon|isotope|enzyme|catalyst|doldrums|parallax|osmosis|sublimation|tectonics|aquifer|pangaea|foley|cinematography|libretto|aria|requiem|soliloquy|cinemascope|diminuendo|staccato|legato|syncopation|falsetto|overture|metronome|scrum|lineout|pentathlon|decathlon|biathlon|triathlon|epee|sabre|foil|recurve|silly point|medley|stalemate|service ace|break point|nutmeg|chrysalis|bibliophile|typography|anthology|fresco|terrarium|vivarium|lenticular|ciphertext|gyroscope|kaleidoscope|calligraphy|hologram|almanac').split('|'));
export function fffQuestionDifficulty(question){
 if(Number.isInteger(question?.difficulty)&&question.difficulty>=0&&question.difficulty<=2)return question.difficulty;
 const answer=text(question?.answer);
 if(hard.has(answer))return 2;
 if(easy.has(answer))return 0;
 if(question?.kind==='constructed-wordplay'){
   const length=key(answer).length;
   if(length<=7)return 0;
   if(length>=12)return 2;
 }
 return 1;
}
