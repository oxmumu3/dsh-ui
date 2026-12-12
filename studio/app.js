import * as ui from '../registry/dom/index.js';
import {createInspector,demoAdapter} from '../tasks/inspector/model.js';
import {mountInspector} from '../tasks/inspector/view.js';
import registry from '../registry.json';
import source from '../tasks/inspector/view.js?raw';

const $=selector=>document.querySelector(selector);
const {el}=ui, cfg=registry.tasks[0];
let slot='main',store,cleanup;
const labels=['主面板','右侧栏','行动卡','设置'];
$('#version').textContent='v'+registry.version;
const sample=$('#sample');
function resize() {
  const width=Number($('#size').value);
  $('.window').style.width=(width||1080)+'px';
}
for(const width of cfg.widths)$('#size').add(new Option(width+' px',width));
$('#size').onchange=resize;
$('#font').onchange=()=>sample.style.setProperty('--dsh-content-font-size',$('#font').value+'px');
new ResizeObserver(()=>{$('#width').value='实际宽度 '+sample.clientWidth+' px';}).observe(sample);
function theme(){
  const name=$('#theme').value;
  document.body.dataset.theme=/dark/i.test(name)?'dark':'light';
  document.body.toggleAttribute('data-ds-dark-theme',/dark/i.test(name));
  document.querySelectorAll('.dui-root').forEach(node=>node.setAttribute('data-dui-skin',name.startsWith('paper')?'paper':'native'));
}
$('#theme').onchange=theme;
function hint(){
  const fault=$('#fault').value;
  $('#hint').textContent=slot==='actionCards'?'这里演示同一任务在行动卡内的布局。独立模板会向宿主记录确认，不会写文件。':
    ({none:'试试选「异常」，再将模拟情况切到「写入后丢失回执」，应用变更并核对结果。',lost:'写入后将故意丢弃回执。可在等待时切换槽位，再核对结果。',offline:'重新检查，或在设置里切换偏好。恢复正常回执后可重试。',conflict:'应用时模拟来源变化。恢复正常回执后重新读取。'})[fault];
}
$('#fault').onchange=hint;
function mount(){
  cleanup?.();
  cleanup=mountInspector(sample,store,slot);
  hint();theme();
}
function reset(preview){
  store=createInspector(demoAdapter({fault:()=>$('#fault').value}),{preview});
  mount();
}
$('#reset').onclick=()=>reset(false);
$('#slots').append(ui.createSegmentedControl({options:registry.templates.map((t,i)=>({value:t.slot,label:labels[i]})),
 value:slot,ariaLabel:'插件槽位',onChange:value=>{
    slot=value;
    $('#size').value=String(({'sidebar.right.pane.tab':320,actionCards:480,'settings.section':560})[slot]||0);
    resize();mount();
 }}));
reset(true);
if(new URLSearchParams(location.search).has('fixture')){
  document.body.classList.add('fixture');
}

const snippet=code=>ui.createCodeSnippet({code,language:'Shell'});
function guide() {
  const template=registry.templates.find(t=>t.slot===slot);
  const cmd='node bin/dsh-ui.mjs template '+template.id+' ./example';
  const notes='为 DeepSeek Harness 制作'+labels[cfg.slots.indexOf(slot)]+'界面。先读 QUICK-UI.md 和 node bin/dsh-ui.mjs context inspector --slot '+slot+' 的结果。'+
    '以 '+template.id+' 为起点。保留 Host React、作用域样式与清理。把模拟数据替换成真实业务适配器。先验证关键动作，再报告运行过的宿主和未验证项。';
  const body=$('#handoff');
  body.replaceChildren(el('h2',{},template.id),el('p',{},template.summary),snippet(cmd+' --dry-run\n'+cmd),
    el('h2',{},'交给创造模式'),ui.createCodeSnippet({code:notes,language:'任务说明'}),
    el('h2',{},'复跑演示用例'),el('p',{},'需要已安装的开发依赖与隔离的 Chromium。仅运行你信任的样例。'),
    snippet('node bin/dsh-ui.mjs audit docs/inspector.case.json --trust'),
    el('details',{},[el('summary',{},'查看演示源码 · '+cfg.entry),ui.createCodeSnippet({language:'JavaScript',code:source})]));
}
function panel(id){
  for(const btn of document.querySelectorAll('.mast button')){
    const active=btn.dataset.panel===id;
    btn.setAttribute('aria-pressed',String(active));
    $('#'+btn.dataset.panel).hidden=!active;
  }
  if(id==='guide')guide();
  if(id==='gallery')show();
}
for(const b of document.querySelectorAll('.mast button')) b.onclick=()=>panel(b.dataset.panel);
$('#take').onclick=()=>{panel('guide');$('#guide h1').tabIndex=-1;$('#guide h1').focus();};

function show(){
  const spec=registry.primitives.find(p=>p.id===$('#primitive').value);
  const area=$('#live'),msg=el('p',{role:'status'});
  const say=text=>()=>msg.textContent=text;
  const btn=(label,fn)=>ui.createButton({label,onClick:fn});
  const demos={
    'panel-shell':()=>ui.createPanelShell({children:'工作区内容',topbar:ui.createTopbar({brand:'检查记录',draggable:false})}),
    topbar:()=>ui.createTopbar({brand:'本地快照',draggable:false,right:btn('检查',say('检查完成'))}),
    section:()=>ui.createSection({title:'通知',description:'仅在发现冲突时提示。',children:ui.createSwitch({ariaLabel:'冲突通知'})}),
    colophon:()=>ui.createColophon({name:'dsh-ui',version:registry.version}),
    button:()=>btn('保存快照',say('已保存示例快照')),
    'segmented-control':()=>ui.createSegmentedControl({options:['全部','异常'].map(value=>({value,label:value})),value:'全部',onChange:v=>say(v)()}),
    tabs:()=>ui.createTabs({items:['概览','记录'].map(id=>({id,label:id})),activeId:'概览',onChange:s=>say(s)()}),
    switch:()=>ui.createSwitch({ariaLabel:'自动检查',onChange:v=>say(v?'已开启':'已关闭')()}),
    input:()=>ui.createSearchField({label:'搜索规则',id:'search',onChange:q=>say(q?'正在筛选 '+q:'显示全部')()}),
    'settings-row':()=>ui.createSettingsRow({title:'仅显示异常',control:ui.createSwitch({ariaLabel:'仅显示异常'})}),
    card:()=>ui.createCard({title:'工作区',body:'3 条规则 · 1 处冲突'}),
    'list-row':()=>ui.createListRow({title:'快照保存目录',meta:'今天',onClick:say('workspace/snapshots')}),
    'status-indicator':()=>['running','wait','error','done'].map(state=>ui.createStatusIndicator({state})),
    dialog:()=>{
      const dlg=ui.createDialog({title:'检查详情',body:'快照保存目录有冲突。'});
      return [btn('查看详情',e=>dlg.openModal(e.currentTarget)),dlg];
    },
    feedback:()=>ui.createEmptyState({title:'未找到异常',description:'请尝试调整筛选条件。',actionLabel:'查看全部',onAction:say('3 条检查记录')}),
    'action-card':()=>ui.createActionCard({title:'检查保存目录',summary:'只读检查工作区。',confirmLabel:'开始',onConfirm:say('示例检查完成'),onDismiss:say('已跳过')}),
    'execution-trace':()=>ui.createExecutionTrace({steps:[{title:'读取快照',state:'done',stateLabel:'完成',detail:'workspace/snapshots'}]}),
    'approval-banner':()=>ui.createApprovalBanner({scope:'workspace.rules.json',onApprove:say('已确认示例'),onDeny:say('已拒绝')}),
    'code-snippet':()=>snippet('node bin/dsh-ui.mjs list'),
    tooltip:()=>ui.createTooltip({target:ui.createKbd('⌘ K'),text:'打开搜索'}),
  };
  area.replaceChildren(...[demos[spec.id]()].flat(),msg);
  $('#api').replaceChildren(el('h2',{},spec.title),el('p',{},spec.role),snippet('node bin/dsh-ui.mjs add '+spec.id),
    el('p',{},'Host React · '+spec.factories.react.join(', ')),el('p',{},'DOM · '+spec.factories.dom.join(', ')));
  theme();
}
registry.primitives.forEach(p=>$('#primitive').add(new Option(p.title,p.id)));
$('#primitive').onchange=show;
