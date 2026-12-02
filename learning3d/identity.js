const origin='https://atollingo.com';
let popup,profile;
function parentIdentity(){try{return window.parent!==window&&window.parent.location.origin===location.origin?window.parent.atollingoStudioIdentity:null;}catch{return null;}}
export const currentLearner=()=>parentIdentity()?.currentLearner()||profile;
export function openConnection(){const parent=parentIdentity();if(parent)return parent.openConnection();popup=window.open(`${origin}/studio-connect`,`atollingo-studio-${location.hostname.replace(/\W/g,'-')}`,'width=540,height=640');return Boolean(popup);}
export function request(action='read',result={}){
  const parent=parentIdentity();if(parent)return parent.request(action,result);
  return new Promise((resolve,reject)=>{
    if(!popup||popup.closed){reject(Error('Choose Connect learner first.'));return;}
    const requestId=crypto.randomUUID();
    const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',receive);};
    const receive=e=>{
      if(e.origin!==origin||e.source!==popup||e.data?.channel!=='atollingo-studio-v1'||e.data.requestId!==requestId)return;
      cleanup();if(e.data.error){reject(Error(e.data.error));return;}
      profile=e.data.profile;resolve(e.data);
    };
    const timer=setTimeout(()=>{cleanup();reject(Error('Return from Atollingo and choose Reconnect.'));},10000);
    window.addEventListener('message',receive);
    popup.postMessage({channel:'atollingo-studio-v1',requestId,action,studentId:profile?.studentId,...result},origin);
  });
}
window.atollingoStudioIdentity={currentLearner,openConnection,request};
