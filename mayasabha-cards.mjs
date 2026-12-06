import {roles,factions,setupFor} from './kootneeti-roles.mjs';
export const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function roleCard(id,expanded=true){
 const r=roles[id];
 return `<article class="gh-card gh-${r.faction}"><div class="gh-card-top"><span class="kt-portrait kt-portrait-${id}" aria-hidden="true"></span><div><span class="gh-rank">${h(factions[r.faction])} · ${h(r.rank)}</span><span class="gh-script" lang="sa">${h(r.script)}</span><h3>${h(r.name)}</h3><strong>${h(r.label)}</strong></div></div><p>${h(r.intro)}</p><p class="gh-move">${h(r.move)}</p><p class="gh-timing">${h(r.timing)} · ${h(r.limit)}</p>${expanded?`<dl><dt>What you see</dt><dd>${h(r.privateInfo)}</dd><dt>Limits and interactions</dt><dd>${h(r.edge)}</dd></dl>`:''}</article>`;
}
export function gallery(size){
 const pool=size?new Set(setupFor(size).deal):null;
 return Object.entries(factions).map(([faction,name])=>
  `<section class="gh-gallery"><h2>${h(name)}</h2><div class="gh-card-grid">${Object.keys(roles).filter(id=>roles[id].faction===faction&&(!pool||pool.has(id))).map(id=>roleCard(id)).join('')}</div></section>`).join('');
}
