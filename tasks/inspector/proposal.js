export function registerBody(ctx,React) {
  const h=React.createElement;
  function Body({proposal,summary,decision,act,fallback}) {
    const [result,report]=React.useState(null);
    const lock=React.useRef(false);
    if(proposal?.details?.target!=='workspace.rules.json') return fallback??summary;
    const phase=(decision||result?.decision)?.phase;
    async function send(verb) {
      if(lock.current||phase) return;
      lock.current=true;
      report({status:'pending'});
      let receipt;
      try{receipt=await act(verb);} catch{/* Do not retry an unknown write. */}
      report(receipt??{status:'unconfirmed'});
      lock.current=receipt?.status!=='refused';
    }
    const text=phase?({reviewed:'已记录确认',dismissed:'已取消',replaced:'已被新建议替代'}[phase]||'当前状态 '+phase):
      ({pending:'正在提交…',accepted:'等待宿主处理',unconfirmed:'未收到回执，请重新打开会话核对。',refused:'本次操作被拒绝，未修改。'})[result?.status];
    const btn=(verb,label,kind)=>h('button',{type:'button',className:'dui-btn dui-btn--base dui-btn--'+kind,onClick:()=>send(verb)},label);
    return h('div',{className:'dui-root dui-inspect-body'},summary,
      h('p',null,'仅记录你已检查 workspace.rules.json，不改文件。'),
      text?h('p',{role:'status'},text):null,
      !phase&&(!result||result.status==='refused')?h('div',{className:'dui-action-card-btns'},
        btn('dismiss','取消','ghost'),btn('review','确认已检查','primary')):null);
  }
  ctx.effect(()=>ctx.actionCards.register({action:'starter.review',locale:PLUGIN_ID,Body}));
}
