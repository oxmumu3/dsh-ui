// Only the adapter owns writes. Losing a response never authorizes another write.
export const sample = {
  target: 'workspace.rules.json',
  before: 'workspace/snapshots',
  after: 'workspace/archive/snapshots',
};

export function demoAdapter({delay=460,fault=()=> 'none',storage,key='dsh-ui.inspector.v2'}={}) {
  const wait=()=>new Promise(resolve=>setTimeout(resolve,delay));
  let record=null;
  const read=()=>storage?JSON.parse(storage.getItem(key)||'null'):record;
  function put(value) {
    if(storage) storage.setItem(key,JSON.stringify(value));
    record=value;
  }
  return {
    async inspect() {
      await wait();
      if(fault()==='offline') throw Error('示例读取失败');
      return read();
    },
    async apply(id,expected) {
      await wait();
      const current=read();
      if(current?.id===id) return current;
      if(current || fault()==='conflict' || expected!==sample.before) return {status:'conflict'};
      const result={id,value:sample.after,status:'applied'};
      put(result);
      if(fault()==='lost') throw Error('receipt lost');
      return result;
    },
    async lookup() { await wait(); return read(); },
    preferences() { return storage?JSON.parse(storage.getItem(key+'.prefs')||'false'):this.saved||false; },
    save(value) {
      if(fault()==='offline') throw Error('示例保存失败');
      if(storage) storage.setItem(key+'.prefs',JSON.stringify(value));
      this.saved=value;
    },
  };
}

export function createInspector(adapter=demoAdapter(),{preview=false,uid=()=>crypto.randomUUID()}={}) {
  const listeners=new Set();
  let preference=false, notice='';
  try { preference=adapter.preferences?.()??false; } catch {notice='无法读取偏好';}
  let state=Object.freeze({
    phase:preview?'ready':'idle', filter:preference?'error':'all', selected:'directory',
    preference,notice,id:null, checkedAt:null,
  });
  function change(patch) {
    state=Object.freeze({...state,...patch});
    for(const notify of listeners) notify(state);
  }
  // A snapshot can also recover a missing response, but only for the same operation.
  const readReceipt=typeof adapter.lookup==='function' ? id=>adapter.lookup(id)
    : typeof adapter.inspect==='function' ? ()=>adapter.inspect() : null;
  function isApplied(receipt) {
    const id=receipt?.id;
    const validId=(typeof id==='string' && id.trim().length>0)||Number.isFinite(id);
    return validId && receipt.status==='applied' && receipt.value===sample.after;
  }
  function reconcile(receipt,id) {
    if(isApplied(receipt) && receipt.id===id)
      change({phase:'done',filter:'all',selected:'directory'});
    else change({phase:'unknown'});
  }
  return {
    get:()=>state,
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
    async check(){
      if(!['idle','failed','conflict','ready','done'].includes(state.phase)) return;
      change({phase:'checking'});
      try{
        const receipt=await adapter.inspect();
        const done=isApplied(receipt);
        if(receipt!=null && !done) return change({phase:'failed'});
        change({phase:done?'done':'ready',id:receipt?.id??null,checkedAt:new Date().toLocaleTimeString(),
          selected:'directory',filter:done?'all':state.filter});
      }catch{change({phase:'failed'});}
    },
    filter(filter){change({filter,selected:'directory'});},
    select(selected){change({selected});},
    async apply(){
      if(state.phase!=='ready'||state.selected!=='directory') return;
      const id=uid();
      change({phase:'applying',id});
      let receipt;
      try{receipt=await adapter.apply(id,sample.before);}catch{/* Unknown until read back. */}
      if(receipt?.status==='conflict') change({phase:'conflict'});
      else reconcile(receipt,id);
    },
    async lookup(){
      if(state.phase!=='unknown'||!readReceipt) return;
      const id=state.id;
      change({phase:'verifying'});
      let receipt;
      try {receipt=await readReceipt(id);} catch {/* Preserve unknown. */}
      reconcile(receipt,id);
    },
    canLookup:!!readReceipt,
    setPreference(value){
      try {adapter.save(value);change({preference:value,filter:value&&state.phase!=='done'?'error':'all',selected:'directory',notice:'偏好已保存'});}
      catch{change({notice:'保存失败，保留原设置'});}
    },
  };
}
