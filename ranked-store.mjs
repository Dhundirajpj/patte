import {createSign} from 'node:crypto';

function error(message,status){return Object.assign(new Error(message),{status});}
const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');

function encode(value){
  if(value===null)return {nullValue:null};
  if(Array.isArray(value))return {arrayValue:{values:value.map(encode)}};
  if(typeof value==='boolean')return {booleanValue:value};
  if(typeof value==='number')return Number.isInteger(value)?{integerValue:String(value)}:{doubleValue:value};
  if(typeof value==='string')return {stringValue:value};
  return {mapValue:{fields:fields(value)}};
}
const fields=data=>Object.fromEntries(Object.entries(data).map(([key,value])=>[key,encode(value)]));
function decode(value){
  if('mapValue' in value)return unpack(value.mapValue.fields);
  if('arrayValue' in value)return (value.arrayValue.values??[]).map(decode);
  if('integerValue' in value)return Number(value.integerValue);
  return Object.values(value)[0];
}
const unpack=data=>Object.fromEntries(Object.entries(data??{}).map(([key,value])=>[key,decode(value)]));

export function firestore(project,credentials,request=fetch){
  let cached,refresh;
  const root=`projects/${project}/databases/(default)/documents`;
  const base='https://firestore.googleapis.com/v1/'+root;
  async function token(){
    if(cached?.until>Date.now())return cached.value;
    if(!refresh)refresh=(async()=>{
      const now=Math.floor(Date.now()/1000),url='https://oauth2.googleapis.com/token';
      const assertion=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:credentials.client_email,aud:url,
        scope:'https://www.googleapis.com/auth/datastore',iat:now,exp:now+3600});
      const signature=createSign('RSA-SHA256').update(assertion).sign(credentials.private_key,'base64url');
      const response=await request(url,{method:'POST',signal:AbortSignal.timeout(8000),body:new URLSearchParams({
        grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:assertion+'.'+signature
      })});
      if(!response.ok)throw error('Ranking storage could not authenticate.',503);
      const data=await response.json();
      cached={value:data.access_token,until:Date.now()+(data.expires_in-90)*1000};
      return cached.value;
    })().finally(()=>{refresh=null;});
    return refresh;
  }
  async function fetchDB(path,body){
    const response=await request(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+await token(),
      'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
    if(response.status===404&&!body)return null;
    if(!response.ok){
      const data=await response.json().catch(()=>({}));
      const code=data.error?.status;
      if(['ABORTED','ALREADY_EXISTS','FAILED_PRECONDITION'].includes(code)&&path===':commit')throw error('Concurrent ranking update.',409);
      const err=error('Ranking storage is temporarily unavailable.',503);
      err.detail=code??response.status;
      throw err;
    }
    return response.json();
  }
  function document(doc){
    return doc?{data:unpack(doc.fields),version:doc.updateTime,id:doc.name.split('/').at(-1)}:null;
  }
  function queryFilter([key,op,value]){
    return {fieldFilter:{field:{fieldPath:key},op,value:key==='__name__'?{referenceValue:root+'/'+value}:encode(value)}};
  }
  function structured(collection,filters,order,limit,cursor,select){
    return {from:[{collectionId:collection.split('/').at(-1)}],
      ...(filters.length?{where:filters.length===1?queryFilter(filters[0]):{compositeFilter:{op:'AND',filters:filters.map(queryFilter)}}}:{}),
      ...(order.length?{orderBy:order.map(([key,direction])=>({field:{fieldPath:key},direction}))}:{}),
      ...(limit?{limit}:{}),...(cursor?{startAt:{values:[encode(cursor.rating),{referenceValue:root+'/'+collection+'/'+cursor.id}],before:false}}:{}),
      ...(select?{select:{fields:select.map(fieldPath=>({fieldPath}))}}:{})};
  }
  return {
    async get(path){return document(await fetchDB('/'+path));},
    async commit(rows){
      const writes=rows.map(({path,data,previous})=>({
        ...(data===null?{delete:root+'/'+path}:{update:{name:root+'/'+path,fields:fields(data)}}),
        ...(previous===undefined?{}:{currentDocument:previous?{updateTime:previous.version}:{exists:false}})
      }));
      await fetchDB(':commit',{writes});
    },
    async query(collection,filters,order,limit,cursor,select){
      const parent=collection.split('/').slice(0,-1).join('/');
      const rows=await fetchDB((parent?'/'+parent:'')+':runQuery',{structuredQuery:structured(collection,filters,order,limit,cursor,select)});
      return rows.flatMap(row=>row.document?[document(row.document)]:[]);
    },
    async count(collection,filters){
      const out=await fetchDB(':runAggregationQuery',{structuredAggregationQuery:{
        structuredQuery:structured(collection,filters,[]),aggregations:[{alias:'total',count:{}}]
      }});
      return Number(out.find(row=>row.result)?.result.aggregateFields.total.integerValue??0);
    }
  };
}

export function firebaseConfiguration(env){
  if(!env.PATTE_FIREBASE_WEB_CONFIG||!env.PATTE_FIREBASE_SERVICE_ACCOUNT)return null;
  const config=JSON.parse(env.PATTE_FIREBASE_WEB_CONFIG);
  const credentials=JSON.parse(env.PATTE_FIREBASE_SERVICE_ACCOUNT);
  if(!/^[a-z][a-z0-9-]+$/.test(config.projectId)||credentials.project_id!==config.projectId||
    config.authDomain!==config.projectId+'.firebaseapp.com'||!config.apiKey||!config.appId||
    !credentials.client_email||!credentials.private_key)throw new Error('Check the ranked Firebase configuration.');
  return {config:{projectId:config.projectId,authDomain:config.authDomain,apiKey:config.apiKey,appId:config.appId},credentials};
}

export async function verifyFirebaseToken(config,token,request=fetch){
  if(typeof token!=='string'||token.length<20||token.length>5000)throw error('Sign in to play ranked.',401);
  const response=await request('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(config.apiKey),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(8000)
  });
  if(!response.ok){
    if(response.status>=500||response.status===429)throw error('Sign-in is temporarily unavailable.',503);
    throw error('Sign in again to continue.',401);
  }
  const {users}=await response.json();
  const user=users?.[0];
  if(!user||user.disabled||typeof user.localId!=='string')throw error('Sign in again to continue.',401);
  if(!user.emailVerified)throw error('Verify your email before playing ranked.',403);
  return {uid:user.localId,name:user.displayName??''};
}
