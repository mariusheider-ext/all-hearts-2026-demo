import { QUESTIONS, KULS, QUIZ_VERSION } from './data.js';
export const IDS = Object.keys(KULS);
export const DEFAULT_COUNTS = Object.freeze({nandi:12,garuda:12,naga:12,gaja:12});
export const MAX_POPULATION_SPREAD = 2;
export function shuffle(items, seed) {
  let hash=2166136261;
  for(const c of String(seed)) hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
  const out=[...items];
  for(let i=out.length-1;i>0;i--){ hash=(Math.imul(hash,1664525)+1013904223)>>>0; const j=Math.floor((hash/4294967296)*(i+1)); [out[i],out[j]]=[out[j],out[i]]; }
  return out;
}
export function score(answerIds) {
  if(!Array.isArray(answerIds)||answerIds.length!==QUESTIONS.length||new Set(answerIds).size!==QUESTIONS.length) throw new Error('Please answer all eight questions.');
  const scores=Object.fromEntries(IDS.map(id=>[id,0]));
  for(const q of QUESTIONS) {
    const answers=q.answers.filter(a=>answerIds.includes(a.id));
    if(answers.length!==1) throw new Error('One valid answer is required for each question.');
    scores[answers[0].primary]+=3; scores[answers[0].secondary]+=1;
  }
  return scores;
}
function validOrder(order){return Array.isArray(order)&&order.length===4&&new Set(order).size===4&&IDS.every(id=>order.includes(id));}
export function rank(scores,tieOrder) {
  if(!validOrder(tieOrder)||!IDS.every(id=>Number.isFinite(scores?.[id])&&scores[id]>=0)) throw new Error('Invalid ranking inputs.');
  return [...IDS].sort((a,b)=>scores[b]-scores[a]||tieOrder.indexOf(a)-tieOrder.indexOf(b));
}
export function assign(ranking,counts,maxSpread=MAX_POPULATION_SPREAD) {
  if(!validOrder(ranking)||!IDS.every(id=>Number.isSafeInteger(counts?.[id])&&counts[id]>=0&&counts[id]<Number.MAX_SAFE_INTEGER)||!Number.isSafeInteger(maxSpread)||maxSpread<1) throw new Error('Invalid population configuration.');
  const min=Math.min(...IDS.map(id=>counts[id]));
  return ranking.find(id=>counts[id]-min<maxSpread);
}
export function avatarKey(profile) {
  return ['brahmachari','volunteer'].includes(profile?.category)&&['male','female'].includes(profile?.gender)?`${profile.category}_${profile.gender}`:null;
}
export function profileErrors(profile) {
  const errors={};
  if(typeof profile?.displayName!=='string'||!profile.displayName.trim()||profile.displayName.trim().length>100) errors.displayName='Enter a name of 1–100 characters.';
  if(!['brahmachari','volunteer'].includes(profile?.category)) errors.category='Choose a category.';
  if(!['male','female'].includes(profile?.gender)) errors.gender='Choose an avatar presentation.';
  if(!['in_person','remote','not_sure'].includes(profile?.attendance)) errors.attendance='Choose how you plan to join.';
  return errors;
}
export function createState(seed) {
  return {version:1,quizVersion:QUIZ_VERSION,seed,step:'landing',index:0,profile:{displayName:'',category:'',gender:'',attendance:''},answers:{},counts:{...DEFAULT_COUNTS},assignment:null};
}
export function finalize(state,maxSpread=MAX_POPULATION_SPREAD) {
  if(state.assignment) return state;
  if(Object.keys(profileErrors(state.profile)).length) throw new Error('Complete your profile before the ceremony.');
  if(Object.keys(state.answers).length!==8||!QUESTIONS.every(q=>q.answers.some(a=>a.id===state.answers[q.id]))) throw new Error('Please complete all eight questions.');
  const scores=score(Object.values(state.answers));
  const kul=assign(rank(scores,shuffle(IDS,`${state.seed}:ties`)),state.counts,maxSpread);
  return {...state,step:'ceremony',counts:{...state.counts,[kul]:state.counts[kul]+1},assignment:{kul,quizVersion:QUIZ_VERSION,participantId:`demo-${state.seed}`}};
}
export function restoreState(value) {
  if(!value||value.version!==1||value.quizVersion!==QUIZ_VERSION||typeof value.seed!=='string'||!value.seed.length) throw new Error('Stored demo is incompatible.');
  const fresh=createState(value.seed);
  // Rebuild a known schema, never render arbitrary cached HTML or properties.
  for(const field of Object.keys(fresh.profile)) if(typeof value.profile?.[field]==='string') fresh.profile[field]=value.profile[field].slice(0,100);
  fresh.answers=Object.fromEntries(QUESTIONS.filter(q=>q.answers.some(a=>a.id===value.answers?.[q.id])).map(q=>[q.id,value.answers[q.id]]));
  assign(IDS,value.counts);
  fresh.counts=Object.fromEntries(IDS.map(id=>[id,value.counts[id]]));
  fresh.index=Number.isInteger(value.index)?Math.max(0,Math.min(7,value.index)):0;
  const validProfile=!Object.keys(profileErrors(fresh.profile)).length;
  if(value.assignment) {
    if(!validProfile||!IDS.includes(value.assignment.kul)||Object.keys(fresh.answers).length!==8) throw new Error('Stored result is incomplete.');
    fresh.assignment={kul:value.assignment.kul,quizVersion:QUIZ_VERSION,participantId:`demo-${fresh.seed}`};
    fresh.step=value.step==='hub'?'hub':'reveal';
  } else {
    fresh.step=['landing','profile','quiz'].includes(value.step)?value.step:'profile';
    if(fresh.step==='quiz'&&!validProfile) fresh.step='profile';
    if(fresh.step==='quiz') { const missing=QUESTIONS.findIndex(q=>!fresh.answers[q.id]); if(missing>=0) fresh.index=Math.min(fresh.index,missing); }
  }
  return fresh;
}
