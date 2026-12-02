import {openConnection,request,currentLearner} from './identity.js';
class LearningCompanion extends HTMLElement {
  connectedCallback(){
    if((['robot','space'].includes(this.getAttribute('app'))||this.hasAttribute('floating'))&&this.parentElement!==document.body){document.body.append(this);return;}
    if(this.shadowRoot)return;
    const root=this.attachShadow({mode:'open'}),robot=this.getAttribute('app')==='robot';
    const links={math:[['solids','Solid shapes'],['fractions','Fraction builder']],science:[['plant','Tropical plant'],['reef','Coral reef']],space:[['space','Explore planets']],habitat:[['habitat','Restore a habitat']],water:[['water','Follow a raindrop']]};
    root.innerHTML=`<style>:host{display:block;font:inherit;color:#14596a}details{padding:6px 12px;background:#effbf7;border-radius:16px}summary{min-height:36px;cursor:pointer;font-weight:bold;display:list-item}button,a{font:inherit;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:6px 12px;margin:4px;border:2px solid #168d98;border-radius:18px;background:#fff;color:#14596a;text-decoration:none}button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #ad4919;outline-offset:2px}img{object-fit:contain}model-viewer{width:240px;max-width:100%;height:180px}p{margin:8px}button:disabled{opacity:.6}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style><details><summary>🏝️ My learning companion</summary><button id="connect">Use my Atollingo avatar</button><button id="reconnect" hidden>Reconnect</button><img id="avatar" width="64" height="64" alt="Your learner avatar" hidden><p id="status" role="status">Connect to use the same avatar across your learning apps.</p><nav aria-label="Discovery activities"></nav>${robot?'<button id="bot">Open 3D robot helper</button><div id="bot-view"></div><p id="bot-status" role="status"></p>':''}</details>`;
    const $=id=>root.getElementById(id);
    if(robot||this.getAttribute('app')==='space'||this.hasAttribute('floating')){
      const floatingStyle=document.createElement('style');floatingStyle.textContent=':host{position:fixed;right:12px;top:12px;z-index:1000;max-width:min(280px,calc(100vw - 24px))}details{border:2px solid #168d98;box-shadow:0 3px 12px #123e5240}details[open]{max-height:45vh;overflow:auto}summary{position:sticky;top:0;background:#effbf7;z-index:1}model-viewer{height:140px}';root.append(floatingStyle);
    }
    for(const [id,label] of links[this.getAttribute('app')]||[]){
      const a=document.createElement('a');a.href=`/learning3d/index.html?activity=${id}`;a.textContent=label;
      a.onclick=e=>{e.preventDefault();const dialog=document.createElement('dialog');dialog.style.cssText='width:min(960px,96vw);height:92vh;padding:8px;border:2px solid #168d98;border-radius:18px';
        const close=document.createElement('button');close.textContent='Back to my app';close.onclick=()=>dialog.close();
        const frame=document.createElement('iframe');frame.src=a.href;frame.title=label;frame.style.cssText='width:100%;height:calc(100% - 60px);border:0';
        dialog.append(close,frame);root.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();a.focus();});dialog.showModal();close.focus();
      };
      $('status').nextElementSibling.append(a);
    }
    $('connect').onclick=()=>{$('status').textContent=openConnection()?'Choose your learner, then return and press Reconnect.':'Allow the connection window and try again.';$('reconnect').hidden=false;};
    $('reconnect').onclick=async()=>{try{const {profile}=await request();$('status').textContent=profile?`Hello, ${profile.displayName}!`:'Choose a learner at Atollingo first.';$('avatar').hidden=!profile;if(profile)$('avatar').src=`/assets/studio/avatars/${/^avatar-(0[1-9]|1[0-8])$/.test(profile.avatarId)?profile.avatarId:'avatar-01'}/default.webp`;}catch(e){$('status').textContent=e.message;}};
    if(!robot)return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');let viewer,angle=25,distance=105;
    this.onRobot=e=>{
      const clip=e.detail?.clip;if(!['Idle','Move','Success','Retry'].includes(clip))return;
      $('bot-status').textContent={Idle:'Ready for your commands.',Move:'Following your command.',Success:'Mission complete!',Retry:'Try adjusting your commands.'}[clip];
      if(clip==='Success'&&currentLearner())request('complete',{activity:'robot',score:1,total:1}).then(()=>{$('status').textContent='Robot discovery reward saved to Atollingo.';}).catch(error=>{$('status').textContent=error.message;});
      if(viewer){viewer.pause();viewer.animationName=clip;if(!reduced.matches&&root.querySelector('details').open)viewer.play({repetitions:1});}
    };
    window.addEventListener('atollingo-robot-state',this.onRobot);
    const stop=()=>viewer?.pause();reduced.addEventListener('change',stop);this.stopRobot=()=>reduced.removeEventListener('change',stop);
    root.querySelector('details').addEventListener('toggle',e=>{if(!e.target.open)stop();});
    $('bot').onclick=async()=>{
      $('bot').disabled=true;
      $('bot-view').innerHTML='<img src="/assets/models/robot/rescue-bot.webp" alt="Friendly Rescue Bot" width="180" height="180">';
      const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
      if(!gl){$('bot-status').textContent='Picture mode. Your commands and feedback still work.';return;}
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      try{
        await import('./vendor/model-viewer.min.js');viewer=document.createElement('model-viewer');
        viewer.src='/assets/models/robot/rescue-bot.glb';viewer.poster='/assets/models/robot/rescue-bot.webp';viewer.alt='Rescue Bot responds to your puzzle commands';viewer.setAttribute('loading','eager');viewer.setAttribute('camera-controls','');viewer.setAttribute('interaction-prompt','none');viewer.interpolationDecay=0;
        viewer.addEventListener('load',()=>{$('bot-view').querySelector('img')?.remove();});
        viewer.addEventListener('error',()=>{viewer.remove();viewer=null;$('bot-status').textContent='Picture mode. The model could not load.';});
        $('bot-view').append(viewer);
        for(const label of ['Rotate left','Rotate right','Zoom in','Zoom out','Pause motion']){
          const b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(!viewer)return;if(label==='Pause motion'){viewer.pause();return;}if(label==='Rotate left')angle-=20;if(label==='Rotate right')angle+=20;if(label==='Zoom in')distance=Math.max(40,distance-15);if(label==='Zoom out')distance=Math.min(180,distance+15);viewer.cameraOrbit=`${angle}deg 65deg ${distance}%`;viewer.jumpCameraToGoal();};$('bot-view').append(b);
        }
      }catch{$('bot-status').textContent='Picture mode. Your commands and feedback still work.';}
    };
  }
  disconnectedCallback(){if(this.onRobot)window.removeEventListener('atollingo-robot-state',this.onRobot);this.stopRobot?.();}
}
if(!customElements.get('atollingo-companion'))customElements.define('atollingo-companion',LearningCompanion);
