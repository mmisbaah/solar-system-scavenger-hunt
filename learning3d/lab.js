import {activities, fractionValue, gradeAnswer} from './activities.js';
import {openConnection,request,currentLearner} from './identity.js';

const $ = id => document.getElementById(id);
const config = await fetch('./config.json').then(r=>r.json()).catch(()=>({subject:'all'}));
const subjects = {math:['solids','fractions'],science:['plant','reef'],space:['space'],habitat:['habitat'],water:['water'],robot:['robot']};
const available = subjects[config.subject] || Object.keys(activities);
const requested = new URLSearchParams(location.search).get('activity');
const key = available.includes(requested) ? requested : available[0];
const activity = activities[key] || activities.solids;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let modelIndex = 0, viewer, pieces = 0, questionIndex = 0, score = 0, answered = false;
let angle = 25, elevation = 65, radius = 105, moving = false, opening = false;
const model = () => activity.models[modelIndex];
const asset = extension => `../assets/models/${model().file}.${extension}`;
function avatarPose(pose){
  const profile=currentLearner();if(!profile)return;
  const id=/^avatar-(0[1-9]|1[0-8])$/.test(profile.avatarId)?profile.avatarId:'avatar-01';
  $('avatar').onerror=()=>{$('avatar').onerror=null;$('avatar').src=`../assets/studio/avatars/${id}/${pose}.png`;};
  $('avatar').src=`../assets/studio/avatars/${id}/${pose}.webp`;
}
function button(label, action, parent) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
  b.addEventListener('click', action); parent.append(b); return b;
}
$('title').textContent = activity.title; document.title = `${activity.title} · Atollingo`;
$('intro').textContent = activity.intro;
if (activity.notice) { $('notice').hidden = false; $('notice').textContent = activity.notice; }
$('identity').textContent = 'Connect a learner to share your avatar and rewards. Guest progress stays on this device.';
$('connect').onclick = () => {
  $('identity').textContent = openConnection() ? 'Choose a learner at Atollingo, then return and select Reconnect.' : 'Allow the connection window, then try again.';
  $('reconnect').hidden = false;
};
$('reconnect').onclick = async () => {
  try {
    const previous=currentLearner()?.studentId;
    const {profile} = await request();
    if(previous!==profile?.studentId){questionIndex=0;score=0;$('quiz').hidden=false;$('reward').hidden=true;renderQuestion();}
    $('identity').textContent = profile ? `Learning with ${profile.displayName}` : 'Choose a learner at Atollingo first.';
    $('avatar').hidden = !profile;
    if(profile)avatarPose('default');
  } catch(error) { $('identity').textContent = error.message; }
};
for (const [id, item] of Object.entries(activities)) {
  if(!available.includes(id))continue;
  const a = document.createElement('a'); a.href = `?activity=${id}`; a.textContent = item.title;
  if (item === activity) a.setAttribute('aria-current', 'page'); $('activities').append(a);
}
function showModel(index) {
  modelIndex = index; pieces = 0; stopMotion();
  $('poster-source').srcset = asset('webp'); $('poster').src = asset('png');
  $('poster').alt = `${model().name}: ${activity.facts?.[index] || activity.intro}`;
  $('description').textContent = activity.facts?.[index] || '';
  [...$('model-options').children].forEach((b,i) => b.setAttribute('aria-pressed', String(i === index)));
  if (viewer) { viewer.src = asset('glb'); viewer.poster = asset('webp'); viewer.alt = model().name; }
  updateFractions(); updateMotion();
}
activity.models.forEach((item, i) => button(item.name, () => showModel(i), $('model-options')));
if (key === 'habitat') $('model-options').hidden = true;
function picture(message = 'Picture mode: all descriptions and questions remain available.') {
  stopMotion(); if (viewer) { viewer.remove(); viewer = undefined; }
  $('fallback').hidden = false; $('viewer-status').textContent = message; updateControls();
}
function updateControls() {
  document.querySelectorAll('[data-camera]').forEach(b => b.disabled = !viewer);
  $('open').disabled = opening || Boolean(viewer); updateMotion();
}
function updateMotion() {
  $('motion').disabled = !viewer || !model().animation || reduced.matches;
  $('motion').textContent = reduced.matches ? 'Motion off: reduced motion' : moving ? 'Pause motion' : 'Start motion';
  $('celebrate').disabled = reduced.matches;
  if(key==='space')viewer?.querySelectorAll('.hotspot').forEach(b=>b.hidden=moving);
}
function stopMotion() { viewer?.pause(); if(key==='space'&&viewer)viewer.currentTime=0; moving = false; updateMotion(); }
async function openViewer() {
  if (viewer || opening) return;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) { picture('3D is unavailable on this device. Explore the picture, labels and questions instead.'); return; }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  opening = true; updateControls(); $('viewer-status').textContent = 'Opening the 3D learning object…';
  try {
    await import('./vendor/model-viewer.min.js');
    viewer = document.createElement('model-viewer');
    viewer.setAttribute('camera-controls', ''); viewer.setAttribute('interaction-prompt', 'none');
    viewer.setAttribute('shadow-intensity', '0'); viewer.setAttribute('environment-image', 'neutral');
    viewer.setAttribute('touch-action', 'pan-y'); viewer.setAttribute('loading', 'eager');
    viewer.src = asset('glb'); viewer.poster = asset('webp'); viewer.alt = model().name;
    viewer.interpolationDecay = reduced.matches ? 0 : 50;
    viewer.addEventListener('load', () => {
      $('fallback').hidden = true; $('viewer-status').textContent = '3D ready. Use the labelled rotation, zoom and part buttons.';
      updateFractions(); updateControls();
    });
    viewer.addEventListener('error', () => picture('The 3D object could not open. Picture mode is ready.'));
    $('viewer-host').append(viewer); addHotspots(); camera('reset');
  } catch { picture('The 3D viewer could not open. Picture mode is ready.'); }
  finally { opening = false; updateControls(); }
}
function camera(action) {
  if (!viewer) return;
  if (action === 'reset') { angle = 25; elevation = 65; radius = 105; viewer.cameraTarget = 'auto auto auto'; }
  if (action === 'left') angle -= 20; if (action === 'right') angle += 20;
  if (action === 'up') elevation = Math.max(10, elevation - 15);
  if (action === 'down') elevation = Math.min(170, elevation + 15);
  if (action === 'in') radius = Math.max(35, radius - 15);
  if (action === 'out') radius = Math.min(200, radius + 15);
  viewer.cameraOrbit = `${angle}deg ${elevation}deg ${radius}%`;
  if (reduced.matches) viewer.jumpCameraToGoal();
}
document.querySelectorAll('[data-camera]').forEach(b => b.onclick = () => camera(b.dataset.camera));
$('open').onclick = openViewer; $('picture').onclick = () => picture();
$('motion').onclick = () => {
  if (!viewer || reduced.matches) return;
  moving = !moving; viewer.animationName = model().animation;
  if (moving) viewer.play(); else stopMotion(); updateMotion();
};
reduced.addEventListener('change', () => {
  if (reduced.matches) { stopMotion(); $('celebration').pause(); $('celebration').hidden = true; }
  if (viewer) viewer.interpolationDecay = reduced.matches ? 0 : 50; updateMotion();
});
function selectPart(part) {
  $('description').textContent = `${part[0]}: ${part[1]}`;
  if (viewer) { stopMotion(); if(key==='space')viewer.currentTime=0; viewer.cameraTarget = part[2]; if (reduced.matches) viewer.jumpCameraToGoal(); }
}
for (const part of activity.parts || []) button(part[0], () => selectPart(part), $('parts'));
function addHotspots() {
  (activity.parts || []).forEach((part,i) => {
    const b = button(part[0], () => selectPart(part), viewer);
    b.className = 'hotspot'; b.slot = `hotspot-${i}`; b.dataset.position = part[2]; b.dataset.normal = '0 1 0';
  });
}
function updateFractions() {
  if (key !== 'fractions') return;
  $('fraction-tools').hidden = false;
  const n = model().denominator, value = fractionValue(pieces, n);
  $('fraction-status').textContent = `${pieces}/${n}${pieces === n ? ' — one whole!' : ' of a whole'}`;
  $('fraction-picture').style.background = `conic-gradient(#168d98 ${value*360}deg, #ffffff 0deg)`;
  $('fraction-picture').setAttribute('aria-label', `${pieces} of ${n} equal pieces filled`);
  $('add-piece').disabled = pieces === n; $('remove-piece').disabled = pieces === 0;
  for (const material of viewer?.model?.materials || []) {
    const match = /^Piece_(\d+)$/.exec(material.name); if (!match) continue;
    material.setAlphaMode('BLEND'); const factor = [...material.pbrMetallicRoughness.baseColorFactor];
    factor[3] = Number(match[1]) <= pieces ? 1 : .08;
    material.pbrMetallicRoughness.setBaseColorFactor(factor);
  }
}
$('add-piece').onclick = () => { pieces = Math.min(model().denominator, pieces + 1); updateFractions(); };
$('remove-piece').onclick = () => { pieces = Math.max(0, pieces - 1); updateFractions(); };
$('reset-pieces').onclick = () => { pieces = 0; updateFractions(); };
function renderQuestion() {
  avatarPose('thinking');
  answered = false; $('answers').replaceChildren(); $('feedback').textContent = ''; $('next').hidden = true;
  const q = activity.questions[questionIndex]; $('question').textContent = q.prompt;
  q.options.forEach((option,i) => button(option, () => {
    if (answered) return;
    answered = true; const correct = gradeAnswer(q,i); if (correct) score++;
    avatarPose(correct?'default':'encouraging');
    $('feedback').textContent = `${correct ? 'Well done!' : 'Keep exploring!'} ${q.explanation}`;
    [...$('answers').children].forEach(b => b.disabled = true);
    $('next').hidden = false; $('next').textContent = questionIndex + 1 < activity.questions.length ? 'Next question' : 'See your result';
    if (key === 'habitat' && correct) showModel(Math.min(2, score));
  }, $('answers')));
}
$('next').onclick = () => {
  if (++questionIndex < activity.questions.length) { renderQuestion(); return; }
  $('quiz').hidden = true; $('reward').hidden = false;
  avatarPose('celebrating');
  const badge = score === activity.questions.length ? 'gold' : score ? 'silver' : 'bronze';
  $('reward-source').srcset = `../assets/studio/rewards/${badge}.webp`;
  $('reward-image').src = `../assets/studio/rewards/${badge}.png`;
  $('score').textContent = `${score} of ${activity.questions.length} correct. Thanks for exploring!`;
  try { localStorage.setItem(`atollingo-studio:${currentLearner()?.studentId || 'guest'}:${key}`, JSON.stringify({score,total:activity.questions.length,completedAt:new Date().toISOString()})); } catch {}
  if(currentLearner()) request('complete',{activity:key,score,total:activity.questions.length}).then(()=>{
    $('score').textContent += ' Reward saved to your Atollingo learner.';
  }).catch(error=>{ $('score').textContent += ` ${error.message} Your result remains on this device.`; });
};
$('celebrate').onclick = () => {
  if (reduced.matches) return; $('celebration').hidden = false;
  $('celebration').play().catch(() => { $('celebration').hidden = true; });
};
if(key==='robot'){
  $('robot-tools').hidden=false;let commands=[];
  const show=()=>{$('program').textContent=commands.length?commands.join(' → '):'Choose up to eight commands.';};
  for(const command of ['Forward','Turn'])button(command,()=>{if(commands.length<8)commands.push(command);show();},$('commands'));
  $('clear').onclick=()=>{commands=[];show();};
  $('run').onclick=()=>{
    let position=0,direction=1;for(const command of commands){if(command==='Turn')direction*=-1;else position+=direction;}
    const success=position===2;$('program').textContent=`Finished at square ${position}. ${success?'Shell collected!':'Change your commands and try again.'}`;
    if(viewer&&!reduced.matches){viewer.animationName=success?'Success':'Retry';viewer.play({repetitions:1});}
  };show();
}
showModel(0); renderQuestion(); updateControls();
if(currentLearner())$('reconnect').onclick();
