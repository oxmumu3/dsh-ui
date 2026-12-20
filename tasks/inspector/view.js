import { el, createButton, createSegmentedControl, createStatusIndicator as status, createSwitch,
  createSettingsRow, createExecutionTrace } from '../../registry/dom/index.js';
import {sample} from './model.js';

const node=(tag,cls,body)=>el(tag,{className:'dui-'+cls},body);
const line=(name,value)=>node('div','compare-line',[el('span',{},name),el('code',{},value)]);
export function diff({before,after}) {
  return node('div','compare',[line('当前',before),line('改为',after)]);
}
function button(label,onClick,busy=false,variant='primary') {
  const b=createButton({label,onClick,variant,disabled:busy});
  b.setAttribute('aria-busy',String(busy));
  return b;
}
const phases={
  ready:['error','有 1 处规则冲突'], applying:['running','正在应用变更…'],
  unknown:['wait','暂时无法确认是否生效'],verifying:['running','正在核对结果…'],
  conflict:['wait','来源已更新，请重新检查'],done:['done','变更已生效'],
};
export function mountInspector(root,store,slot='main') {
  const card=slot==='actionCards';
  root.classList.add('dui-root','dui-inspector');
  root.setAttribute('data-slot',slot);
  function render(){
    const s=store.get(), {phase}=s;
    const active=root.contains(document.activeElement)?document.activeElement:null;
    const key=active?.getAttribute('data-focus');
    const traceOpen=root.querySelector('details')?.open;
    const heading=node('h2','inspect-heading','工作区规则');
    const wrap=node('div','inspect-body',[]);
    const display=(state,label)=>el('div',{'aria-live':'polite',role:'status'},status({state,label}));
    if(slot==='settings.section') {
      wrap.append(heading,createSettingsRow({title:'只看异常',description:'检查完成后收起通过的规则。',control:
        createSwitch({checked:s.preference,ariaLabel:'只看异常',onChange:store.setPreference})}),
        el('p',{role:'status'},s.notice));
    } else if(['idle','checking','failed'].includes(phase)){
      wrap.append(heading,node('p','inspect-note',phase==='failed'?'暂时读不到规则，未做任何修改。':'比对工作区规则和快照，只在确认后修改示例数据。'),
        button(phase==='checking'?'检查中…':phase==='failed'?'重试':'检查规则',store.check,phase==='checking'));
    } else {
      const done=phase==='done';
      const [state,label]=phases[phase];
      const banner=display(state,label);
      const refresh=done?button('再次检查',store.check,false,'secondary'):
        phase==='conflict'?button('重新读取',store.check):null;
      const showDirectory=card||(s.selected==='directory'&&(!done||s.filter!=='error'));
      if(!card) wrap.append(node('div','inspect-header',[heading,
        phase==='ready'?button('重新检查',store.check,false,'ghost'):!showDirectory?refresh:null]));
      wrap.append(node('div','inspect-state',[banner,!card?node('span','inspect-note',s.checkedAt?'上次检查 '+s.checkedAt:'演示快照'):null]));
      const grid=node('div','inspect-grid',[]);
      const list=node('div','inspect-list',[]);
      const detail=node('section','inspect-detail',[]);
      if(!card) {
        list.append(createSegmentedControl({options:[{label:'全部',value:'all'},{label:'异常',value:'error'}],value:s.filter,ariaLabel:'筛选规则',onChange:store.filter}));
        const directoryLabel={ready:'冲突',applying:'应用中',unknown:'待核对',verifying:'核对中',conflict:'待重查',done:'通过'};
        const rows=[
          ['directory','快照保存目录',state,directoryLabel[phase]],
          ['format','文件命名格式','done','通过'],
          ['retention','历史保留时长','done','通过'],
        ].filter(row=>s.filter==='all'||row[2]!=='done');
        if(!rows.length) list.append(node('p','inspect-note','没有异常规则'));
        for(const [id,name,kind,text] of rows) {
          list.append(el('button',{type:'button',className:'dui-inspect-item','data-item':id,'aria-pressed':String(s.selected===id),
            onClick:()=>store.select(id)},[el('span',{},name),status({state:kind,label:text})]));
        }
        grid.append(list);
      }
      const selected=card?'directory':s.selected;
      if(selected!=='directory'){
        detail.append(node('h3','inspect-title',selected==='format'?'文件命名格式':'历史保留时长'),
          node('p','inspect-note',selected==='format'?'按日期和序号命名，未发现重复。':'保留最近 30 天的快照，符合规则。'));
      } else {
        const ready=phase==='ready';
        detail.append(node('h3','inspect-title',done?'新快照将写入归档目录':ready?'两条规则都在改保存目录':'快照保存目录'),
          node('p','inspect-note',done?'旧快照仍保留在原位置。':'只改后续快照的保存位置，已有文件不会移动。'),
          node('code','inspect-file',sample.target),
          done?line('已生效',sample.after):ready?diff(sample):line('目标目录',sample.after));
        if(ready) detail.append(button('应用 1 项变更',()=>{if(card) store.select('directory');return store.apply();}));
        if(phase==='unknown'){
          if(store.canLookup) detail.append(node('p','inspect-note','只读取本次操作的结果，不会重复提交。'),button('核对结果',store.lookup));
          else detail.append(node('p','inspect-note','无法自动读取结果。请手动核对目录和操作编号，避免重复提交。'),line('操作编号',s.id));
        }
        if(phase==='applying'||phase==='verifying') detail.append(button(label,null,true));
        if(refresh && showDirectory) detail.append(refresh);
        if(!card){
          const trace=el('details',{open:!!traceOpen},[el('summary',{},'检查记录'),createExecutionTrace({steps:[
            {state:'done',stateLabel:'已读取',title:'工作区规则',detail:sample.target},
            {state,stateLabel:done?'已核实':'当前状态',title:label,detail:s.id??'尚未提交变更'},
          ]})]);
          detail.append(trace);
        }
      }
      if(card||s.filter!=='error'||!done) grid.append(detail);
      wrap.append(grid);
    }
    wrap.querySelectorAll('button,summary').forEach((b,i)=>b.setAttribute('data-focus',b.getAttribute('data-item')||b.getAttribute('role')+'-'+i));
    root.replaceChildren(wrap);
    if(active||root.dataset.restore==='true'){
      // The filter callback rerenders synchronously before the original button can receive focus.
      const same=active?.getAttribute('role')==='radio'
        ? wrap.querySelector('[role="radio"][aria-checked="true"]')
        : [...wrap.querySelectorAll('[data-focus]')].find(b=>b.getAttribute('data-focus')===key&&!b.disabled);
      const next=same||wrap.querySelector('.dui-btn--primary:enabled, .dui-inspect-detail .dui-btn:enabled, [aria-checked="true"], button:enabled');
      next?.focus({preventScroll:true});
      root.dataset.restore=String(!next);
    }
  }
  render();
  const off=store.subscribe(render);
  return ()=>{off();root.replaceChildren();};
}
