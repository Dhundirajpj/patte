import {gallery} from './mayasabha-cards.mjs';
import {mayasabhaLanguages} from './mayasabha-language.mjs';

const deck=document.querySelector('#gh-deck');
const language=mayasabhaLanguages[document.documentElement.lang]??mayasabhaLanguages.en;

if(deck&&!Object.hasOwn(deck.dataset,'staticDeck'))deck.innerHTML=gallery();
for(const table of document.querySelectorAll('.gh-article table')){
 const wrapper=document.createElement('div');
 wrapper.className='gh-scroll-table';wrapper.tabIndex=0;
 wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label',language.rulebook);
 table.before(wrapper);wrapper.append(table);
}
