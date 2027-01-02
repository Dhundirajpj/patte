import './regions.mjs';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const matchGame=query.get('game');
const next=query.get('next')==='groups'?'/groups':query.get('next')==='premium'?'/premium':query.get('next')==='ranked'?
  '/ranked'+(matchGame&&/^[a-z]+$/i.test(matchGame)?'?game='+encodeURIComponent(matchGame):''):'/';
let auth,sdk,profile,serverProfile,accountId,openedSettings=false;

async function request(action,body={},path='/api/ranked'){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error||'Please try again.'),{status:response.status});
  return data;
}
const explanations={
  'auth/invalid-credential':'Check your email and password and try again.',
  'auth/invalid-login-credentials':'Check your email and password and try again.',
  'auth/weak-password':'Choose a password with at least six characters.',
  'auth/email-already-in-use':'This email already has an account. Sign in or reset the password.',
  'auth/popup-blocked':'Allow the Google sign-in pop-up or use email.',
  'auth/popup-closed-by-user':'The sign-in window was closed.',
  'auth/requires-recent-login':'Sign in again to confirm your identity.',
  'auth/too-many-requests':'Too many attempts. Try again later.'
};
function message(text='',error=false,id='account-message'){
  const node=$(id);
  node.textContent=text;node.hidden=!text;node.dataset.error=String(error);
}
function bind(id,run,event='click',feedback='account-message'){
  $(id).addEventListener(event,async e=>{
    if(event==='submit')e.preventDefault();
    const button=e.submitter??(event==='click'?e.currentTarget:null);
    const finish=globalThis.PatteCraft?.pending(button)??(()=>{});
    if(button)button.disabled=true;
    message('',false,feedback);
    try{await run(e);}
    catch(error){message(explanations[error.code]??(error.code?'This request could not be completed. Try again.':error.message),true,feedback);}
    finally{if(button)button.disabled=false;finish();}
  });
}
function showProfile(row,identity){
  profile=row;
  $('signin').hidden=true;
  $('account-settings').hidden=false;
  $('account-title').textContent=row.name||'Set up your profile';
  $('account-intro').textContent=row.name?'Manage your profile, sign-in details and membership.':'Choose the name others will see when you play.';
  const form=$('profile-form');
  for(const field of ['name','country','state'])form.elements[field].value=row[field]??'';
  form.elements.listed.checked=row.listed;
  const providers=identity?.providerData.map(info=>info.providerId)??[];
  $('login-email').textContent=identity?.email??'Sign in again to view your email';
  $('login-method').textContent=providers.map(id=>id==='google.com'?'Google':id==='password'?'Email and password':id).join(' · ')||'–';
  $('password-account').hidden=!providers.includes('password');
  $('google-account').hidden=!providers.includes('google.com');
}
async function loadMembership(){
  try{
    const plan=await request('membership',{},'/api/premium');
    $('plan-name').textContent=plan.premium?'Patte Premium':'Patte Free';
    $('plan-status').textContent=plan.premium&&plan.cancelAt?'Active · ends at period close':'Active';
    $('plan-validity').textContent=plan.premium?new Date(plan.paidUntil).toLocaleDateString(undefined,{dateStyle:'long'}):'No expiry';
    $('upgrade').hidden=plan.premium;
  }catch{$('plan-name').textContent='Plan temporarily unavailable';}
}
async function completeSignIn(identity,verify=false){
  if(!identity){
    if(serverProfile)return;
    $('account-intro').textContent='Sign in for ranked play and match history.';
    $('signin').hidden=false;
    return;
  }
  if(verify)await identity.reload();
  if(!identity.emailVerified){
    $('signin').hidden=false;
    $('credentials').hidden=true;
    $('google').hidden=true;
    $('verification').hidden=false;
    $('account-intro').textContent='Verify your email to finish signing in.';
    return;
  }
  if(accountId!==identity.uid){
    const session=await request('login',{token:await identity.getIdToken(true)});
    serverProfile=session.profile;
    accountId=session.accountId;
    if(serverProfile.name){location.replace(next);return;}
    void loadMembership();
  }
  if(query.has('next')&&serverProfile.name&&!openedSettings){location.replace(next);return;}
  openedSettings=true;
  showProfile(serverProfile,identity);
}
async function signOut(){
  // End the provider session first so a failed provider sign-out keeps the account open for retry.
  if(auth)await sdk.signOut(auth);
  await request('logout').catch(error=>{if(error.status!==401)throw error;});
  location.replace('/');
}
$('return-to-play').href=next;
bind('upgrade',()=>{$('upgrade-info').hidden=false;});
bind('signout',signOut);
bind('switch-account',signOut);
bind('profile-form',async()=>{
  const first=!profile?.name;
  const form=$('profile-form'),data=Object.fromEntries(new FormData(form));
  data.listed=form.elements.listed.checked;
  serverProfile=(await request('profile',data)).profile;
  if(first){location.replace(next);return;}
  showProfile(serverProfile,auth?.currentUser);
  message('Profile saved.');
},'submit');
bind('google',()=>sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider()));
bind('credentials',async e=>{
  const form=$('credentials'),{email,password}=Object.fromEntries(new FormData(form));
  if(e.submitter?.value==='register'){
    const {user}=await sdk.createUserWithEmailAndPassword(auth,email,password);
    await sdk.sendEmailVerification(user);
    message('Verification email sent.');
  }else await sdk.signInWithEmailAndPassword(auth,email,password);
  form.elements.password.value='';
},'submit');
bind('reset',async()=>{
  const email=$('credentials').elements.email;
  if(!email.reportValidity())return;
  await sdk.sendPasswordResetEmail(auth,email.value);
  message('If this email has an account, check your inbox for the reset link.');
});
bind('verify-again',()=>completeSignIn(auth.currentUser,true));
bind('resend',async()=>{
  if(!auth.currentUser)return;
  await sdk.sendEmailVerification(auth.currentUser);
  message('Verification email sent.');
});
bind('change-email',async()=>{
  const form=$('change-email'),identity=auth.currentUser;
  const {newEmail,password}=Object.fromEntries(new FormData(form));
  form.elements.password.value='';
  await sdk.reauthenticateWithCredential(identity,sdk.EmailAuthProvider.credential(identity.email,password));
  await sdk.verifyBeforeUpdateEmail(identity,newEmail);
  form.reset();
  message('Open the verification link sent to your new address to complete the change.',false,'account-action-feedback');
},'submit','account-action-feedback');
bind('change-password',async()=>{
  await sdk.sendPasswordResetEmail(auth,auth.currentUser.email);
  message('Check your inbox for a password reset link.',false,'account-action-feedback');
},'click','account-action-feedback');
try{
  const {firebase}=await request('config');
  if(!firebase){
    $('account-intro').textContent='Sign-in is temporarily unavailable. You can still play with friends and bots.';
  }else{
    const session=await request('me').catch(error=>{if(error.status!==401)throw error;return null;});
    serverProfile=session?.profile;
    accountId=session?.accountId;
    if(serverProfile){
      showProfile(serverProfile,null);
      void loadMembership();
    }
    const source='https://www.gstatic.com/firebasejs/13.4.0/';
    const [appModule,authModule]=await Promise.all([import(source+'firebase-app.js'),import(source+'firebase-auth.js')]);
    sdk=authModule;
    auth=sdk.getAuth(appModule.initializeApp(firebase));
    sdk.onAuthStateChanged(auth,identity=>void completeSignIn(identity).catch(error=>message(error.message,true)));
  }
}catch(error){message(error.message,true);}
