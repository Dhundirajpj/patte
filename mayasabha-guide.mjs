import {gallery,h} from './mayasabha-cards.mjs';
import {roles} from './kootneeti-roles.mjs';
import {mayasabhaLanguages} from './mayasabha-language.mjs';

const deck=document.querySelector('#gh-deck');
const language=mayasabhaLanguages[document.documentElement.lang]??mayasabhaLanguages.en;

function localizedGallery(factions){
 return Object.entries(factions).map(([faction,name])=>{
  const cards=Object.entries(roles).filter(([,role])=>role.faction===faction).map(([id,role])=>
   `<article class="gh-card gh-${faction}"><div class="gh-card-top"><span class="kt-portrait kt-portrait-${id}" aria-hidden="true"></span><h3>${h(role.script)}</h3></div></article>`);
  return `<section class="gh-gallery"><h3>${h(name)}</h3><div class="gh-card-grid">${cards.join('')}</div></section>`;
 }).join('');
}

deck.innerHTML=language.factions?localizedGallery(language.factions):gallery();
for(const table of document.querySelectorAll('.gh-article table')){
 const wrapper=document.createElement('div');
 wrapper.className='gh-scroll-table';wrapper.tabIndex=0;
 wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label',language.rulebook);
 table.before(wrapper);wrapper.append(table);
}
