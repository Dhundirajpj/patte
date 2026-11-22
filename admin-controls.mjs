import {randomUUID} from 'node:crypto';

export const switches=Object.freeze({privateRooms:true,soloRooms:true,publicMatching:true,rankedMatching:true,publicReactions:true,ads:true,premiumSales:true});
const collection='siteControl/operations';
const auditLimit=80;
export const ruleLimit=5;
export const expiresOf=(time,minutes)=>minutes?time+minutes*60000:0;
const normalize=value=>({
  settings:{...switches,...value?.settings},announcement:value?.announcement??null,
  ruleHistory:Object.fromEntries(Object.entries(value?.ruleHistory??{}).map(([game,versions])=>[game,versions.slice(-ruleLimit)])),
  availability:value?.availability??{},audit:(value?.audit??[]).slice(-auditLimit)
});

export function adminControls({saved,store,onChange}){
  let current=normalize(saved), state=store?'loading':'local', work=Promise.resolve();
  function replace(next){
    const previous=current;
    current=normalize(next);
    onChange(current,previous);
  }
  async function load(){
    try{
      const doc=await store.get(collection);
      state='connected';
      if(doc)replace(doc.data);
    }catch{
      state='retrying';
      setTimeout(load,15000).unref();
    }
  }
  if(store)void load();

  function update(actor,action,detail,change=()=>{}){
    const task=work.then(async()=>{
      if(store&&state!=='connected')throw Object.assign(new Error('Dashboard storage is reconnecting. Try again shortly.'),{status:503});
      try{
        const doc=store?await store.get(collection):null;
        const next=structuredClone(doc?normalize(doc.data):current);
        change(next);
        next.audit.push({id:randomUUID(),actor,action,detail,at:Date.now()});
        next.audit=next.audit.slice(-auditLimit);
        if(store)await store.commit([{path:collection,data:next,previous:doc}]);
        replace(next);
      }catch(error){
        if(store&&(!error.status||error.status===503)){
          state='retrying';
          setTimeout(load,15000).unref();
        }
        if(error.status===409)throw Object.assign(new Error('Settings changed while you were saving. Refresh and try again.'),{status:409});
        throw error;
      }
    });
    work=task.catch(()=>{});
    return task;
  }
  return {
    get current(){return current;},get storage(){return state;},update,
    allowed:key=>current.settings[key]!==false,
    announcement:at=>{const notice=current.announcement;return notice&&(!notice.until||notice.until>at)?notice:null;}
  };
}
