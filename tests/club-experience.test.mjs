import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {catalog} from '../games.mjs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
function discovery(){
 const ctx=vm.createContext({catalog,game:'saat',catalogSeats:0,name:'Guest',resume:false,invite:'',room:null,h:String,t:String,ui:String,say:String,sizeText:s=>s.join(' / '),tr:(s,n)=>s.replace('{0}',n),
 matchingGames:n=>Object.entries(catalog).filter(([,g])=>!n||g.sizes.includes(n)),render(){},document:{getElementById:()=>null},button:(label,action)=>'<button data-action="'+action+'">'+label+'</button>',avatarButton:()=>'<button>Avatar</button>'});
 vm.runInContext(read('club-experience.js'),ctx);
 return source=>vm.runInContext(source,ctx);
}
test('catalogue keeps all actual games, real names, seat limits and independent filters',()=>{
 const run=discovery();
 const html=run('clubLibrary()');
 for(const key of Object.keys(catalog))assert.ok(html.includes('data-game="'+key+'"'),key);
 assert.equal((html.match(/data-action="game"/g)||[]).length,Object.keys(catalog).length);
 assert.equal(run("clubMatch('badaam',catalog.badaam,4,'classics','BADAAM')"),true);
 assert.equal(run("clubMatch('badaam',catalog.badaam,2,'classics','Badaam')"),false);
 assert.equal(run("clubMatch('poker',catalog.poker,4,'table','texas holdem')"),true);
 assert.equal(run("clubMatch('poker',catalog.poker,4,'classics','texas')"),false);
 assert.equal(run("clubMatch('fasterFinger',catalog.fasterFinger,25,'table','word riddles')"),true);
});
test('player count preserves compatible selections and selects a compatible game when necessary',()=>{
 const run=discovery();
 run('game="badaam";setClubSeats(4)');
 assert.equal(run('game'),'badaam');
 run('setClubSeats(25)');
 assert.equal(run('game'),'fasterFinger');
 assert.equal(run('size'),25);
 run('setClubSeats(0)');
 assert.equal(run('game'),'fasterFinger');
 assert.equal(run('catalogSeats'),0);
});
test('guests retain nickname, avatar, create, join and resume affordances',()=>{
 const run=discovery();
 let html=run('clubHome(false)');
 for(const key of ['nickname','join-code','join-form','data-action="create"','Browse games'])assert.ok(html.includes(key),key);
 html=run('resume=true;clubHome(false)');assert.match(html,/data-action="resume"/);
 html=run('invite="ABCD1234";clubHome(true)');assert.match(html,/data-action="invite".*Join invited table/);
});
function craft(){
 const animations=[],properties=new Map(),pref={matches:false},storage={},doc={hidden:false,querySelector:()=>null,documentElement:{classList:{add(){}}}};
 const ctx=vm.createContext({window:{matchMedia:()=>pref},document:doc,localStorage:storage});
 vm.runInContext(read('club-craft.js'),ctx);
 const attrs=new Map(),button={dataset:{},getAttribute:k=>attrs.get(k)??null,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),value:'original'};
 const container={querySelectorAll:()=>[{}, {}, {}],querySelector:()=>({animate:(frames,opts)=>animations.push({frames,opts})}),style:{setProperty:(k,v)=>properties.set(k,v)}};
 return {api:ctx.PatteCraft,button,attrs,container,animations,properties,pref,storage,doc};
}
test('pending feedback is tied to the operation; no button value or disabled state is changed',()=>{
 const {api,button,attrs}=craft();
 const done=api.pending(button);
 assert.equal(attrs.get('aria-busy'),'true');
 assert.equal(button.dataset.craftBusy,'true');
 assert.equal(button.value,'original');
 assert.equal(button.disabled,undefined);
 done();
 assert.equal(attrs.has('aria-busy'),false);
 assert.equal(button.dataset.craftBusy,undefined);
 attrs.set('aria-busy','false');api.pending(button)();
 assert.equal(attrs.get('aria-busy'),'false');
});
test('segmented controls animate real changes exactly once; motion preferences leave the selected position authoritative',()=>{
 const {api,container,animations,properties,pref,storage,doc}=craft();
 api.segment(container,1,0);
 assert.equal(properties.get('--craft-index'),'1');
 assert.equal(animations.length,1);
 api.segment(container,1,1);assert.equal(animations.length,1);
 pref.matches=true;api.segment(container,2,1);assert.equal(properties.get('--craft-index'),'2');
 assert.equal(animations.length,1);pref.matches=false;
 storage.patteMotion='off';api.segment(container,0,2);assert.equal(animations.length,1);storage.patteMotion='on';
 doc.hidden=true;api.segment(container,1,0);assert.equal(animations.length,1);
 api.segment(container,9,1);assert.equal(properties.get('--craft-index'),'1');
});
test('guide search operates on existing elements, supports multi-word search and a reset',()=>{
 const {api}=craft(),handlers={},cards=[{textContent:'Badaam Saat 3 to 6 players'},{textContent:'Faster Finger First word riddles'}];
 const nodes={'#guide-query':{value:'',addEventListener:(event,fn)=>handlers[event]=fn,focus(){}},'#guide-clear':{addEventListener:(_event,fn)=>handlers.clear=fn},'#guide-count':{},'#guide-empty':{}};
 api.guideSearch({querySelector:key=>nodes[key],querySelectorAll:()=>cards});
 assert.equal(nodes['#guide-count'].textContent,'2 of 2 guides');
 nodes['#guide-query'].value='badaam players';handlers.input();assert.deepEqual(cards.map(c=>c.hidden),[false,true]);
 nodes['#guide-query'].value='not-a-game';handlers.input();assert.equal(nodes['#guide-empty'].hidden,false);
 handlers.clear();assert.deepEqual(cards.map(c=>c.hidden),[false,false]);
});
test('new style sheets use no table fullscreen geometry, remote dependencies or continuous animations',()=>{
 const css=read('club-craft.css')+read('club-experience.css');
 assert.doesNotMatch(css,/\.table-fullscreen\b|@import\b|url\s*\(|animation:[^;]*\binfinite\b/);
 assert.match(css,/prefers-reduced-motion:no-preference/);
 assert.match(css,/table-motion-off/);
 assert.match(css,/pointer:fine/);
 for(const file of ['site.html','veranda.html','ranked.html','profile.html','learn.html','premium.html','kootneeti.html']){
  const html=read(file);assert.match(html,/\/club-craft\.css/);assert.match(html,/\/club-craft\.js/);
 }
});
