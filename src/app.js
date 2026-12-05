import { QUESTIONS,KULS } from './data.js';
import { avatarKey,profileErrors,shuffle } from './domain.js';
import { createLocalAdapter,STORAGE_KEY } from './storage.js';
import { AVATARS,HAT } from './assets.js';

const app=document.querySelector('#app');
// Measure chrome, not the scene: scene changes cannot feed back into this budget.
function syncViewport(){
  const header=app.querySelector('.shell-header'),footer=app.querySelector('.footer');
  if(!header||!footer)return;
  const available=Math.max(0,document.documentElement.clientHeight-header.getBoundingClientRect().height-footer.getBoundingClientRect().height);
  app.style.setProperty('--scene-unit',`${available/100}px`);
  app.dataset.density=available<620?'compact':'comfortable';
}
const chromeObserver=new ResizeObserver(syncViewport);
window.addEventListener('resize',syncViewport);
const adapter=createLocalAdapter({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});
const loaded=adapter.load();
let state=loaded.state;
let notice=loaded.recovered?'Your saved demo could not be restored. A fresh journey is ready.':'';
let timers=[];
let toastTimer;
function showToast(message){
  clearTimeout(toastTimer);
  document.querySelector('.demo-toast')?.remove();
  const toast=document.createElement('div');
  toast.className='demo-toast';toast.setAttribute('role','status');
  document.body.append(toast);
  requestAnimationFrame(()=>{toast.textContent=message;});
  toastTimer=setTimeout(()=>toast.remove(),3000);
}
const preloaded=new Set();
const isDev=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
// Temporary prototype control. `build.mjs --production` disables every reset entry point.
const DEMO_RESET_ENABLED = /* @prototype-reset */ true;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lotus=`<svg viewBox="0 0 60 48" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M30 40C11 39 5 27 7 17c11 0 18 6 23 16 5-10 12-16 23-16 2 10-4 22-23 23Z"/><path d="M30 39C18 29 18 16 30 5c12 11 12 24 0 34Z"/><path d="M10 41h40"/></svg>`;
const ornament=`<div class="ornament" aria-hidden="true"><span></span>${lotus}<span></span></div>`;
const crest=(id,cls='')=>`<div class="crest ${cls}"><span class="crest-fallback" aria-hidden="true">${esc(KULS[id].name)}</span><img src="./assets/${id}_emblem.png" alt="${esc(KULS[id].name)} Kul emblem" width="320" height="320"></div>`;
const primary=(text,attrs='')=>`<button class="button primary" ${attrs}>${text}</button>`;
function avatar(key,ceremony=false){
  if(!key) return `<div class="avatar-placeholder">${lotus}<p>A little about you.<br>A character of your own.</p><span>Choose your category and avatar presentation to meet your character.</span></div>`;
  const a=AVATARS[key];
  return `<div class="avatar ${ceremony?'ceremony-avatar':''}" data-avatar="${key}" style="--avatar-ratio:${a.width/a.height};--head-x:${a.headX*100}%;--head-y:${a.headY*100}%;--hat-width:${a.hatWidth*100}%;--hat-anchor:${HAT.anchorY*100}%"><div class="avatar-fallback" aria-hidden="true"><span>◇</span><p>Your character</p></div><img class="character-img" src="${a.src}" alt="${a.label}" width="${a.width}" height="${a.height}">${ceremony?`<div class="hat-layer"><img src="${HAT.src}" alt="A friendly expressive sorting hat" width="${HAT.width}" height="${HAT.height}"><span class="hat-fallback" aria-hidden="true">✧</span></div>`:''}</div>`;
}
function journey(){
  const current={profile:0,quiz:1,ceremony:2,reveal:3,hub:3}[state.step];
  return `<ol class="journey" aria-label="Your journey">${['Your Profile','The Quiz','The Ceremony','Your Kul'].map((s,i)=>`<li class="${i===current?'current':i<current?'done':''}" ${i===current?'aria-current="step"':''}><span class="step-dot">${i<current?'✓':i+1}</span><span>${s}</span></li>`).join('')}</ol>`;
}
function header(){return `<header class="header"><div class="brand"><span class="brand-mark">${lotus}</span><div><span class="brand-title">All Hearts <span>2026</span></span><span class="brand-sub">THE ISHA IT COMMUNITY</span></div></div>${state.step!=='landing'&&state.step!=='hub'?journey():`<span class="header-note">Four Kuls. One Spirit.</span>`}<div class="header-actions"><span class="demo-tag">LOCAL DEMO</span>${DEMO_RESET_ENABLED?'<button class="reset-demo" data-action="reset" title="Start a fresh demo on this browser">Reset Demo</button>':''}</div></header>`;}
function footer(){return `<footer class="footer"><span>IT All Hearts 2026 <span class="footer-dot">·</span> Made for togetherness</span><span>Demo only · Progress saved on this browser</span>${isDev&&DEMO_RESET_ENABLED?`<details class="dev-tools"><summary>Developer tools</summary><p>Synthetic demo only. Reset clears this browser’s profile, answers and result.</p><button class="text-button" data-action="reset">Reset local demo</button></details>`:''}</footer>`;}
function landing(){return `<main id="main" class="landing" tabindex="-1"><div class="landing-frame"><div class="hero-copy"><p class="eyebrow">AN INVITATION TO BELONG</p><h1 tabindex="-1">Four Kuls.<br><em>One Spirit.</em></h1><p class="hero-sub">A world of wonder awaits.</p>${ornament}<p class="hero-intro">Discover your Kul. Embody its qualities.<br>Come together as one.</p>${primary('<span class="google-g" aria-hidden="true">G</span> Continue with Google','data-action="signin"')}<p class="demo-explainer">Simulated sign-in. No Google account is connected.<br>Use a fictional name for this local preview.</p><div class="kul-preview" aria-label="The four Kuls">${Object.keys(KULS).map(id=>`<figure>${crest(id)}<figcaption>${KULS[id].name}</figcaption></figure>`).join('')}</div></div><div class="landing-art" role="img" aria-label="A golden sanctuary overlooking a mountain valley beneath a celestial sky"></div></div><div class="hero-caption"><span>YOUR JOURNEY BEGINS HERE</span><span class="caption-line" aria-hidden="true"></span><span>IT ALL HEARTS · 2026</span></div></main>`;}
function field(name,title,options,help=''){
  return `<fieldset><legend>${title} <span class="required">*</span></legend>${help?`<p class="field-help">${help}</p>`:''}<div class="segments ${options.length===3?'three':''}">${options.map(([value,label])=>`<label class="choice"><input type="radio" name="${name}" value="${value}" ${state.profile[name]===value?'checked':''} required><span>${label}<i aria-hidden="true">✓</i></span></label>`).join('')}</div><p class="field-error" id="error-${name}"></p></fieldset>`;
}
function profile(){return `<main id="main" class="profile-main" tabindex="-1"><section class="profile-panel"><p class="eyebrow">THE ARRIVAL</p><h1 tabindex="-1">Every journey <br>begins somewhere.</h1><p class="lead">Tell us a little about yourself.</p><form id="profile-form" novalidate><div class="name-field"><label for="displayName">Your name <span class="required">*</span></label><input id="displayName" name="displayName" type="text" maxlength="100" placeholder="What shall we call you?" value="${esc(state.profile.displayName)}" autocomplete="off" required aria-describedby="error-displayName"><p class="field-error" id="error-displayName"></p></div>${field('category','I am a…',[['brahmachari','Brahmachari'],['volunteer','Volunteer']])}${field('gender','Avatar presentation',[['male','Male'],['female','Female']])}${field('attendance','Joining the event',[['in_person','In person'],['remote','Remote'],['not_sure','Not sure yet']])}<div class="form-nav"><button type="button" class="text-button" data-action="back">Back</button>${primary('Begin my journey','type="submit"')}</div><p class="small muted">* Required · Your profile does not influence your Kul.</p></form></section><aside class="character-panel"><div class="character-heading"><p class="eyebrow">YOUR CHARACTER</p><p>A new arrival. A world of possibilities.</p></div><div id="character-preview">${avatar(avatarKey(state.profile))}</div><div class="character-ground"></div><p class="character-note">An imagined world.<br>A familiar spirit.</p></aside></main>`;}
function sceneIcon(id){
  const paths={q3a:'M12 60h76M22 60V41m24 19V34m25 26V43M22 43C4 35 8 18 22 26c16-10 21 10 0 17ZM46 37c-16-10-12-26 0-18 14-10 18 12 0 18ZM71 45c-16-8-11-24 0-17 15-10 19 10 0 17ZM17 69h60m-55 8h49',q3b:'M16 77V30Q50-9 84 30v47M26 76V33q24-27 48 0v43M30 49h40M30 63h40M34 39v9m8-11v11m10-14v14m9-11v11M35 54v8m10-9v9m12-8v8m9-9v9M10 78h80',q3c:'M18 72h64M35 69l15-26 16 26M48 42l-8-12 29-19 8 12-29 19ZM35 32l-6 4 8 11 6-4M75 38v8m-4-4h8M24 12v8m-4-4h8M19 53h8m-4-4v8',q3d:'M10 76h80M45 73l5-35 7 35M51 46L37 32m15 9 15-17M27 44C6 35 18 15 33 19 29 0 54 0 59 14 78 5 95 27 78 37 90 49 66 59 56 49 45 60 26 60 27 44ZM14 66h23m28 0h20'};
  return `<svg class="place-icon" viewBox="0 0 100 90" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${id==='q3a'?'<path d="M30 86v-7m28 7v-7"/>':''}<path d="${paths[id]}"/></svg>`;
}
function quiz(){
  const q=QUESTIONS[state.index];
  const answers=shuffle(q.answers,`${state.seed}:${q.id}`);
  const visual=q.layout==='visual-choice';
  return `<main id="main" class="quiz-main ${q.layout}" tabindex="-1"><div class="quiz-progress"><span>THE JOURNEY</span><div class="progress-dots" aria-label="Question ${state.index+1} of 8">${QUESTIONS.map((_,i)=>`<span class="${i===state.index?'current':i<state.index?'done':''}">${i<state.index?'✓':i+1}</span>`).join('')}</div><span>Question <strong>${state.index+1}</strong> of 8</span></div><div class="quiz-layout">${!visual?`<aside class="quiz-art ${q.layout==='reflective'?'reflective-art':'doorway-art'}" aria-hidden="true"><div class="art-caption"><span>${q.layout==='reflective'?'A MOMENT TO LOOK WITHIN':'LET CURIOSITY LEAD THE WAY'}</span><p>${q.layout==='reflective'?'There is no right answer.<br>Only your own.':'Every possibility<br>begins with a little wonder.'}</p></div></aside>`:''}<section class="question-panel"><p class="eyebrow">${esc(q.title)}</p><h1 tabindex="-1" id="question-heading">${esc(q.prompt)}</h1><p class="question-hint">Choose what feels most natural to you.</p><form id="quiz-form"><fieldset class="answers ${visual?'visual-answers':''}" aria-labelledby="question-heading"><legend class="sr-only">Choose one answer</legend>${answers.map(a=>`<label class="answer"><input type="radio" name="answer" value="${a.id}" ${state.answers[q.id]===a.id?'checked':''} required><span class="answer-content">${visual?`<span class="place-art">${sceneIcon(a.id)}</span>`:''}<span class="answer-text">${esc(a.text)}</span><span class="radio-mark" aria-hidden="true"></span></span></label>`).join('')}</fieldset><p id="quiz-error" class="field-error" role="alert"></p><div class="form-nav"><button type="button" class="text-button" data-action="back">Back</button>${primary(state.index===7?'Meet the Sorting Hat':'Continue',`type="submit" ${state.answers[q.id]?'':'disabled'}`)}</div></form><p class="small muted quiz-footnote">Eight choices. No right or wrong answers. Just you.</p></section></div></main>`;
}
function ceremony(){return `<main id="main" class="ceremony" tabindex="-1"><div class="ceremony-shade"></div><div class="ceremony-title"><p class="eyebrow">THE SORTING CEREMONY</p><h1 tabindex="-1">A moment of possibility.</h1><p id="ceremony-line" aria-live="polite">The hat has been expecting you.</p></div><div class="ceremony-stage">${avatar(avatarKey(state.profile),true)}<div class="magic-ring"></div></div><div class="ceremony-controls">${primary('Skip to my Kul','data-action="skip"')}<p>No sound. Just a little wonder.</p></div></main>`;}
function reveal(){const k=KULS[state.assignment.kul];return `<main id="main" class="reveal" tabindex="-1" style="--kul:${k.color};--kul-accent:${k.accent}"><div class="reveal-identity"><p class="eyebrow">FOUR KULS. ONE SPIRIT.</p><div class="crest-orbit">${crest(k.id,'large')}</div><p class="welcome-name">Welcome, ${esc(state.profile.displayName)}.</p><h1 tabindex="-1">${k.name} Kul</h1><p class="archetype">${k.archetype}</p><p class="kul-motto">${k.motto}</p></div><section class="reveal-story"><p class="eyebrow">AN INVITATION TO EMBODY</p><h2>${k.core}</h2><ul class="qualities">${k.qualities.map(t=>`<li>${t}</li>`).join('')}</ul><p class="kul-description">${k.description}</p><blockquote><p>“${k.quote}”</p><cite>— Sadhguru <a href="${k.source}" target="_blank" rel="noopener noreferrer">Read the source<span class="sr-only"> (opens in a new tab)</span></a></cite></blockquote><p class="invitation">Your Kul is not a definition of who you are, but an invitation to embody a quality.</p>${primary('Enter the World','data-action="enter"')}</section></main>`;}
function hub(){const k=KULS[state.assignment.kul];return `<main id="main" class="hub" tabindex="-1"><div class="hub-art"></div><section class="hub-card"><p class="eyebrow">YOUR JOURNEY HAS BEGUN</p>${crest(k.id)}<h1 tabindex="-1">You belong here,<br><em>${esc(state.profile.displayName)}.</em></h1><p class="hub-kul">${k.name} Kul <span>·</span> ${k.core}</p>${ornament}<p class="lead">Four Kuls. One shared celebration.</p><p>The next chapter is still taking shape.<br>For now, carry your Kul’s spirit with you.</p><div class="coming-soon">More of this world will open in time.</div><button class="text-button" data-action="view-kul">Revisit your Kul</button></section></main>`;}
function save(){adapter.save(state);const banner=document.querySelector('#storage-warning');if(banner)banner.hidden=adapter.available;}
function navigate(step,index=state.index){state={...state,step,index};save();history.pushState({step,index},'');render();}
function render(){
  timers.forEach(clearTimeout);timers=[];
  const screens={landing,profile,quiz,ceremony,reveal,hub};
  document.title=`${({landing:'Your journey begins here',profile:'Your Profile',quiz:`Question ${state.index+1} of 8`,ceremony:'The Ceremony',reveal:'Your Kul',hub:'Welcome to your world'})[state.step]} · All Hearts 2026`;
  app.innerHTML=`<div class="shell-header">${header()}${notice?`<div class="notice" role="status">${esc(notice)}</div>`:''}<div id="storage-warning" class="notice" role="status" ${adapter.available?'hidden':''}>Browser storage is unavailable. You can complete this journey, but progress may not survive a refresh.</div></div>${screens[state.step]()}${footer()}`;
  bind();
  chromeObserver.disconnect();
  chromeObserver.observe(app.querySelector('.shell-header'));
  chromeObserver.observe(app.querySelector('.footer'));
  syncViewport();
  document.querySelector('h1')?.focus({preventScroll:true});
  window.scrollTo({top:0,left:0,behavior:'instant'});
  if(state.step==='ceremony') startCeremony();
  if(state.step==='quiz'&&state.index===7){for(const src of ['./assets/hall.jpg',HAT.src,AVATARS[avatarKey(state.profile)]?.src])if(src&&!preloaded.has(src)){const img=new Image();img.src=src;preloaded.add(src);}}
}
function back(){
  if(state.assignment) return navigate('reveal');
  if(state.step==='profile')navigate('landing');
  else if(state.step==='quiz')state.index>0?navigate('quiz',state.index-1):navigate('profile');
}
function startCeremony(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){navigate('reveal');return;}
  timers.push(setTimeout(()=>{const line=document.querySelector('#ceremony-line');if(line)line.textContent='Hmm… an interesting mind. Hopefully not AI-assisted.';},3000));
  timers.push(setTimeout(()=>{const line=document.querySelector('#ceremony-line');if(line)line.textContent='A place among friends awaits.';},5600));
  timers.push(setTimeout(()=>navigate('reveal'),7600));
}
function bind(){
  document.querySelectorAll('img').forEach(img=>{const fail=()=>{img.classList.add('image-failed');img.parentElement.classList.add('asset-missing');};img.addEventListener('error',fail);if(img.complete&&!img.naturalWidth)fail();});
  document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{
    const action=button.dataset.action;
    if(action==='signin')navigate(state.assignment?'reveal':'profile');
    if(action==='back')back();
    if(action==='skip')navigate('reveal');
    if(action==='enter')navigate('hub');
    if(action==='view-kul')navigate('reveal');
    if(action==='reset'&&DEMO_RESET_ENABLED&&window.confirm('Reset this demo? Your saved profile, answers, Kul assignment and demo population counts will be cleared.')){state=adapter.reset();notice='';history.replaceState({step:'landing',index:0},'');render();showToast('Demo reset. A new journey is ready.');}
  }));
  const form=document.querySelector('#profile-form');
  if(form){
    form.addEventListener('input',event=>{
      const name=event.target.name;if(!(name in state.profile))return;
      state.profile[name]=event.target.value;save();
      const error=document.querySelector(`#error-${name}`);if(error)error.textContent='';form.querySelectorAll(`[name="${name}"]`).forEach(input=>input.removeAttribute('aria-invalid'));
      if(name==='category'||name==='gender'){
        const preview=document.querySelector('#character-preview');preview.innerHTML=avatar(avatarKey(state.profile));
        preview.querySelector('img')?.addEventListener('error',e=>{e.target.classList.add('image-failed');e.target.parentElement.classList.add('asset-missing');});
      }
    });
    form.addEventListener('submit',event=>{
      event.preventDefault();const errors=profileErrors(state.profile);
      for(const [name,message] of Object.entries(errors)){document.querySelector(`#error-${name}`).textContent=message;form.querySelectorAll(`[name="${name}"]`).forEach(input=>{input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',`error-${name}`);});}
      if(Object.keys(errors).length){form.querySelector(`[name="${Object.keys(errors)[0]}"]`).focus();return;}
      state.profile.displayName=state.profile.displayName.trim();navigate('quiz',0);
    });
  }
  const quizForm=document.querySelector('#quiz-form');
  if(quizForm){
    quizForm.addEventListener('change',event=>{state.answers[QUESTIONS[state.index].id]=event.target.value;save();quizForm.querySelector('button[type="submit"]').disabled=false;});
    quizForm.addEventListener('submit',event=>{
      event.preventDefault();
      if(!state.answers[QUESTIONS[state.index].id])return;
      if(state.index<7)navigate('quiz',state.index+1);
      else try{state=adapter.commit(state);navigate('ceremony');}catch(error){document.querySelector('#quiz-error').textContent=error.message;}
    });
  }
}
window.addEventListener('popstate',event=>{
  if(state.assignment){state.step=event.state?.step==='hub'?'hub':'reveal';}
  else if(event.state&&['landing','profile','quiz'].includes(event.state.step)){
    state.step=event.state.step;state.index=Math.max(0,Math.min(7,event.state.index||0));
    if(state.step==='quiz'&&Object.keys(profileErrors(state.profile)).length)state.step='profile';
  }else state.step='landing';
  save();render();
});
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){state=adapter.load().state;notice='The local demo was updated in another tab.';render();}});
history.scrollRestoration='manual';
history.replaceState({step:state.step,index:state.index},'');
render();
