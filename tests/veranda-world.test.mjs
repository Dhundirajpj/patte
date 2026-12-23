import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {nearestVerandaStop,walkStep} from '../veranda-world.mjs';

test('The veranda entrance leads to a reachable chair with collision',()=>{
  const walker={x:-.75,z:4.78};
  assert.equal(nearestVerandaStop(walker),'');
  walkStep(walker,0,-8);
  assert.equal(nearestVerandaStop(walker),'seat');
  assert.ok(walker.z>-.63,'the walker stops before going through the chair');
  walkStep(walker,2.6,0);
  walkStep(walker,0,-3.1);
  assert.ok(walker.z<-2,'the table can be walked around');
  const atLookout={x:5.55,z:-4.55};
  assert.equal(nearestVerandaStop(atLookout),'lookout');
  walkStep(atLookout,8,-9);
  assert.ok(atLookout.x<=6.62&&atLookout.z>=-5.34,'railings bound the walkable area');
});

test('Touch, reduced-motion and invite entry bypass automatic 3D',()=>{
  const app={innerHTML:''};
  const sandbox=vm.createContext({app,invite:'',suppressInvite:false,name:'Guest',
    t:value=>value,h:value=>value,ui:value=>value,card:value=>value,
    button:(label,action)=>'<button data-action="'+action+'">'+label+'</button>',
    avatarButton:()=>'<button data-action="avatar">Choose avatar</button>',
    window:{matchMedia:()=>({matches:false})}
  });
  vm.runInContext(readFileSync(new URL('../veranda-scene.js',import.meta.url),'utf8'),sandbox);
  vm.runInContext('verandaWalkPage=()=>{app.innerHTML="<canvas>3D</canvas>";}',sandbox);
  sandbox.window.matchMedia=query=>({matches:query==='(any-pointer: coarse)'});
  vm.runInContext('verandaHome()',sandbox);
  assert.match(app.innerHTML,/data-action="walkOpen"/);
  assert.match(app.innerHTML,/data-action="avatar"/);
  assert.doesNotMatch(app.innerHTML,/<canvas/);
  vm.runInContext('verandaWalkChoice=true; verandaHome()',sandbox);
  assert.match(app.innerHTML,/<canvas/);
  sandbox.invite='ABCD1234';
  vm.runInContext('verandaHome()',sandbox);
  assert.match(app.innerHTML,/data-action="invite"/);
  assert.doesNotMatch(app.innerHTML,/<canvas/);
  sandbox.invite='';
  sandbox.window.matchMedia=query=>({matches:query!=='(any-pointer: coarse)'});
  vm.runInContext('verandaWalkChoice=undefined; verandaHome()',sandbox);
  assert.doesNotMatch(app.innerHTML,/<canvas/);
});
