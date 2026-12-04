import { createState,restoreState,finalize } from './domain.js';
export const STORAGE_KEY='all-hearts-2026-demo-v1';
export function createLocalAdapter(storage,makeSeed=()=>crypto.randomUUID()) {
  let available=true;
  return {
    get available(){return available;},
    load(){
      let raw;
      try { raw=storage.getItem(STORAGE_KEY); } catch { available=false;return {state:createState(makeSeed()),recovered:true}; }
      try {return {state:raw?restoreState(JSON.parse(raw)):createState(makeSeed()),recovered:false};}
      catch {return {state:createState(makeSeed()),recovered:true};}
    },
    save(state){try{storage.setItem(STORAGE_KEY,JSON.stringify(state)); available=true;}catch{available=false;} return state;},
    commit(state){
      // Reuse any assignment already committed by this attempt in another tab.
      try { const cached=JSON.parse(storage.getItem(STORAGE_KEY)); if(cached?.seed===state.seed&&cached.assignment) return restoreState(cached); }catch{available=false;}
      const result=finalize(state); this.save(result); return result;
    },
    reset(){const state=createState(makeSeed()); this.save(state); return state;}
  };
}
