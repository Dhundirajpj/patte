import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';

const minute=60000;
const digest=value=>createHash('sha256').update(value).digest();
const denied=(message,status)=>Object.assign(new Error(message),{status});
const cookieName='patte_admin';

export function adminAuth({env, verifyGoogle, now=Date.now}){
  const path=env.PATTE_ADMIN_PATH||'/admin';
  const apiPath=path==='/admin'?'/api/admin':path+'/api';
  const host=env.PATTE_ADMIN_HOST?.trim().toLowerCase()??'';
  const password=env.PATTE_ADMIN_PASSWORD;
  const configuredOwners=env.PATTE_ADMIN_GOOGLE_UIDS?.trim();
  const owners=new Set(configuredOwners?.split(',').map(value=>value.trim()).filter(Boolean)??[]);
  const google=Boolean(configuredOwners);
  const enabled=Boolean(password&&(/^\/ops\/[a-z0-9][a-z0-9-]{9,79}$/.test(path)||path==='/admin')&&
    /^[a-z0-9.-]*$/.test(host)&&(!google||owners.size&&verifyGoogle));
  const routes=enabled?{page:path,api:apiPath,script:path+'/admin-client.mjs',style:path+'/admin.css'}:null;
  const sessions=new Map(), attempts=new Map();
  let failures={count:0,until:0};

  function hostMatches(req){return !host||req.headers.host?.split(':')[0]?.toLowerCase()===host;}
  function csrf(req){
    if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'&&req.headers['sec-fetch-site']!=='none')
      throw denied('This request must come from the admin page.',403);
    if(!req.headers.origin)return;
    let origin;
    try{origin=new URL(req.headers.origin);}catch{throw denied('Unrecognised request origin.',403);}
    if(origin.host!==req.headers.host||!['http:','https:'].includes(origin.protocol))
      throw denied('This request must come from the admin page.',403);
  }
  function setCookie(req,res,token,maxAge){
    const local=/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(req.headers.host??'');
    res.setHeader('Set-Cookie',`${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=${apiPath}; Max-Age=${maxAge}`+(local?'':'; Secure'));
  }
  function readToken(req){
    return (req.headers.cookie??'').split(';').map(cookie=>cookie.trim()).find(cookie=>/^patte_admin=[a-f0-9]{64}$/.test(cookie))?.slice(cookieName.length+1);
  }
  function user(req){
    const token=readToken(req), session=sessions.get(token), at=now();
    if(!session||session.end<=at||session.idle<=at){sessions.delete(token);return null;}
    session.idle=at+30*minute;
    return session;
  }
  async function login(req,res,body){
    const at=now(), address=req.socket.remoteAddress??'unknown';
    if(failures.until<=at)failures={count:0,until:at+minute};
    const previous=attempts.get(address), entry=previous?.until>at?previous:{count:0,until:at+minute};
    if(entry.count>=8||failures.count>=40){res.setHeader('Retry-After','60');throw denied('Too many sign-in attempts. Try again in a minute.',429);}
    entry.count++;
    attempts.set(address,entry);
    failures.count++;
    const invalid=()=>denied('Admin sign-in failed.',401);
    if(typeof body.password!=='string'||!timingSafeEqual(digest(body.password),digest(password)))throw invalid();
    let actor='Admin';
    if(google){
      if(typeof body.token!=='string'||body.token.length>5000||!body.token)throw invalid();
      let identity,claims;
      try{
        identity=await verifyGoogle(body.token);
        claims=JSON.parse(Buffer.from(body.token.split('.')[1],'base64url').toString('utf8'));
      }catch{throw invalid();}
      const age=at-claims.auth_time*1000;
      if(!owners.has(identity.uid)||claims.sub!==identity.uid||claims.firebase?.sign_in_provider!=='google.com'||
        !Number.isFinite(age)||age>5*minute||age< -minute)throw invalid();
      actor='Google admin '+digest(identity.uid).toString('hex').slice(0,8);
    }
    const token=randomBytes(32).toString('hex');
    sessions.delete(readToken(req));
    sessions.set(token,{actor,end:at+120*minute,idle:at+30*minute,token});
    setCookie(req,res,token,7200);
    attempts.delete(address);
    failures.count=Math.max(0,failures.count-1);
    return {ok:true};
  }
  function logout(req,res,session){
    sessions.delete(session.token);
    setCookie(req,res,'',0);
    return {};
  }
  function sweep(at){
    for(const [token,session] of sessions)if(session.end<=at||session.idle<=at)sessions.delete(token);
    for(const [address,entry] of attempts)if(entry.until<=at)attempts.delete(address);
  }
  return {routes,google,hostMatches,csrf,user,login,logout,sweep};
}
