import {createInspector,demoAdapter} from './model.js';
import {mountInspector} from './view.js';
import {registerBody} from './proposal.js';

// Build constants are replaced by scripts/build.mjs. No React import in the client.
window.__ModuleLoader__.load({
  id:PLUGIN_ID,
  factory(require) {
    const React=require('react'), h=React.createElement;
    return {
      inject:SLOT==='actionCards'?['actionCards']:SLOT==='sidebar.right.pane.tab'?['slots','sidebarRightTabs']:['slots'],
      apply(ctx) {
        ctx.effect(()=>{
          const style=document.createElement('style');
          style.textContent=PLUGIN_CSS;
          document.head.append(style);
          return ()=>style.remove();
        });
        if(SLOT==='actionCards') return registerBody(ctx,React);
        let storage=typeof ctx.get==='function'?(ctx.get('hostStore')||ctx.get('storage')):(ctx.hostStore||ctx.storage);
        if(!storage) try{storage=window.localStorage;}catch{/* Optional in isolated previews. */}
        const store=createInspector(demoAdapter({storage,key:PLUGIN_ID+'.sample.v2'}));
        function Panel() {
          const ref=React.useRef(null);
          React.useEffect(()=>mountInspector(ref.current,store,SLOT),[]);
          return h('div',{className:'dui-root dui-host-panel'+(SLOT==='main'?' dui-panel--host-clearance':'')},
            h('small',null,'示例数据 · 不会修改工作区'),h('div',{ref}));
        }
        function mount(def,view) {
          ctx.effect(()=>ctx.slots.inject(def.name,()=>ctx.slots.register(def,view)));
        }
        const key='dui-inspect';
        if(SLOT==='sidebar.right.pane.tab'){
          const title=()=> '规则检查示例';
          ctx.effect(()=>ctx.sidebarRightTabs.register({id:key,kind:'ruleinspector',title,guide:[{id:key,order:60,title}]}));
        }
        if(SLOT==='settings.section') mount({name:SLOT,id:key,label:'规则检查示例',order:60},Panel);
        else mount({name:SLOT,key},Panel);
        if(SLOT==='main') mount({name:'sidebar.panellist',id:key,order:60,label:'规则检查示例'},({size=18})=>
          h('svg',{width:size,height:size,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor','aria-hidden':true},
            h('path',{d:'M4 2h12v16H4z M7 6h6 M7 10l2 2 4-4'})));
      },
    };
  },
});
