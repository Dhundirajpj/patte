// Quiz settings, answer equivalence and preliminary question difficulty bands.
import {categories,wordCategories} from './faster-finger-questions.mjs';
import {combinedTier} from './quiz-data/expansion.mjs';
export const FFF_GENRE_MASK=(1<<(categories.length-1))-1;
export const FFF_DEFAULT_GENRE_MASK=wordCategories.reduce((mask,c)=>mask|(1<<(c-1)),0);
export const FFF_GENRE_SCHEMA=3;
export const FFF_LEVELS=['Easy','Medium','Hard'];
export const FFF_BOT_LEVELS=['easy','medium','pro'];
export const FFF_DEFAULTS={genreMask:FFF_DEFAULT_GENRE_MASK,genreSchema:FFF_GENRE_SCHEMA,questionDifficulty:1,botSkill:1,goal:20};
const integer=(value,min,max,fallback)=>Number.isInteger(value)&&value>=min&&value<=max?value:fallback;
export function genreMaskForCategory(category){return Number.isInteger(category)&&category>0&&category<categories.length?1<<(category-1):FFF_DEFAULT_GENRE_MASK;}
export function categoryForMask(mask){return mask>0&&(mask&(mask-1))===0?Math.log2(mask)+1:0;}
export function normalizeQuizSettings(config={}){
 const legacy=genreMaskForCategory(config.category);
 // v2.41 General selected all 17 genres. Older General used mask 31.
 // Both migrate to familiar-word General; explicitly selected trivia is retained.
 const wasGeneral=!(config.category>0)&&((config.genreMask===131071&&config.genreSchema!==FFF_GENRE_SCHEMA)||(config.genreMask===31&&!config.genreSchema));
 const mask=wasGeneral?FFF_DEFAULT_GENRE_MASK:integer(config.genreMask,1,FFF_GENRE_MASK,legacy);
 // Compatibility with older engine calls that spread defaults then set a category.
 const genreMask=mask===FFF_DEFAULT_GENRE_MASK&&legacy!==FFF_DEFAULT_GENRE_MASK?legacy:mask;
 return {...config,genreMask,genreSchema:FFF_GENRE_SCHEMA,category:categoryForMask(genreMask),questionDifficulty:integer(config.questionDifficulty,0,2,1),
   botSkill:integer(config.botSkill,0,2,1),goal:integer(config.goal,10,50,20)};
}
export const includesGenre=(mask,category)=>Boolean(mask&(1<<(category-1)));
export const fffRotationEnded=g=>g?.key==='fasterFinger'&&g.phase==='result'&&g.round%g.n===0;
export const fffBotSkill=(config)=>FFF_BOT_LEVELS[normalizeQuizSettings(config).botSkill];

// Use exact normalized spelling, known accepted alternate words and inflections
// of the final word only. No edit-distance or fuzzy semantic matching.
const text=value=>typeof value==='string'?value.normalize('NFKD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('en-US').replace(/[’]/g,"'").replace(/[‐‑‒–—]/g,'-'):'';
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
 if(question.inflect===false){const properKey=v=>key(v).replace(/[.',]/g,'');return aliases.some(answer=>properKey(answer)===properKey(guess));}
 return aliases.some(answer=>forms(answer).has(candidate));
}

// Explicit specialist/common lists for the individually written bank; compound
// wordplay is graded by familiarity/length. These are editorial starting bands
// (not empirical player-performance data).
const easy=new Set('footnote autograph bookmark password echo whisper compass hourglass deadline shadow puzzle riddle silence reflection anagram telescope microscope thermometer volcano glacier tornado cyclone monsoon atmosphere gravity friction density molecule chromosome galaxy satellite comet asteroid fossil evaporation condensation curtain subtitle sequel flashback trailer credits backstage spotlight orchestra conductor tempo duet lullaby comedy animation costume prop makeup penalty dribble smash rally serve puck hurdle hurdles relay marathon century hat trick bouncer innings duck wicket sprint long jump high jump baton finish line podium water polo kayak canoe rowing museum gallery portrait landscape cuckoo peacock crocodile octopus jellyfish seahorse pollen nectar seedling aquarium barcode fingerprint watermark'.split(/ (?!(?:trick|jump|line|polo))/));
const hard=new Set(('spoonerism|oxymoron|euphemism|ambiguity|colophon|onomatopoeia|hyperbole|homophone|mnemonic|pseudonym|epitome|epitaph|eulogy|penumbra|solstice|equinox|seismograph|archipelago|isthmus|permafrost|inertia|buoyancy|refraction|diffraction|photon|isotope|enzyme|catalyst|doldrums|parallax|osmosis|sublimation|tectonics|aquifer|pangaea|foley|cinematography|libretto|aria|requiem|soliloquy|cinemascope|diminuendo|staccato|legato|syncopation|falsetto|overture|metronome|scrum|lineout|pentathlon|decathlon|biathlon|triathlon|epee|sabre|foil|recurve|silly point|medley|stalemate|service ace|break point|nutmeg|chrysalis|bibliophile|typography|anthology|fresco|terrarium|vivarium|lenticular|ciphertext|gyroscope|kaleidoscope|calligraphy|hologram|almanac').split('|'));
// Grade answer familiarity and the clue's solving burden independently.
// New authored records carry explicit ratings. Legacy wordplay remains compatible:
// length can increase typing burden, but never alone determines the overall tier.
const opaqueCompounds=new Set(('heartland|icefall|breakneck|moonshine|waterlogged|flatiron|firebreak|nighthawk|woodworm|foxtail|brainstem|nightshade|backwater|deadpan|cloudscape|mail shot|sunstroke|woodcock|shipshape|campstool|deadlock|upshot|daylily|blackthorn|moonstone|bookplate|whitetail|wheelspin|paperbark|whiteout|inkwell|sand dollar|forethought|fishwife|goldenrod|shipload|clockwatcher|ironwood|weatherboard|wallboard|soundboard|backpedal|hard head|whitehead|lightship|inkblot|ironclad|foreman|handkerchief|newsprint|earthenware|woodchuck|starstruck|bluegrass|forerunner|underwrite|foxglove|inkstand|uptake|cattail|flashpoint|groundswell|outspoken|foxtrot|forewarn|catnip|earthrise|seaboard|candlewick|thunderbird|candlepower|stoneware|drawback|brain drain|deadweight|foxhound|chalkline|cornstarch|hairsplitter|paperboard|drawknife|whitefish|daybook|starboard|hairtrigger|rainmaker|bluebottle|greenback|crosshair|springtail|breadline|greenhorn|crossbreed|freehold|swordtail|iron ware|wheelhouse|wheelwright|stonecrop|fishmonger|newsreel|butterfingers|cardstock|ironmonger|grassfire|groundsheet|highball|hardline|keystone|windfall|greenfinch|coattail').split('|'));
const specialistParts=/\b(?:photo|electro|micro|macro|thermo|hydro|bureau|juris|chrono|psycho|neuro|astro)/;
const everydayParts=new Set('house home school book room door foot hand eye sun moon rain snow water fire light night day road ball play bed head chair table flower tree street bag box car time work shop food cake bread tea cup pot dog cat bird fish wind wall paper note card key lock phone clock back front over under up down in out side'.split(' '));
export function fffWordDifficulty(question){
 if(Number.isInteger(question?.wordDifficulty)&&question.wordDifficulty>=0&&question.wordDifficulty<=2)return question.wordDifficulty;
 const answer=text(question?.answer);
 if(hard.has(answer))return 2;
 if(easy.has(answer))return 0;
 if(question?.kind==='constructed-wordplay'){
   if(opaqueCompounds.has(answer))return 2;
   const parts=answer.split(/[\s-]+/),compact=key(answer);
   if(parts.every(p=>everydayParts.has(p))||[...everydayParts].some(p=>compact.startsWith(p)&&everydayParts.has(compact.slice(p.length))))return 0;
   if(specialistParts.test(answer)||(/(?:sch|phth|rhythm|xyl|mn|gn)/.test(answer)&&compact.length>=9))return 2;
 }
 return 1;
}
export function fffClueDifficulty(question){
 if(Number.isInteger(question?.clueDifficulty)&&question.clueDifficulty>=0&&question.clueDifficulty<=2)return question.clueDifficulty;
 if(question?.kind==='constructed-wordplay')return 1; // definition, reconstruction and anagram
 const clues=question?.hints??[];
 const indirect=clues.filter(h=>/\b(?:without|never|invisible|unseen|borrow|silent|yet|paradox|shadow|ghost|betray|pretend|disappear)\b/i.test(h)).length;
 return indirect>=2?2:1;
}
export function fffQuestionDifficulty(question){
 // Ordinary vocabulary stays ordinary. For the authored default pool, only
 // the clue's editorial solving challenge sets its difficulty.
 if(question?.kind==='aha-riddle')return fffClueDifficulty(question);
 return combinedTier(fffWordDifficulty(question),fffClueDifficulty(question));
}
