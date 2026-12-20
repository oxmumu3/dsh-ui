import * as ui from '../registry/dom/index.js';
import {createInspector,demoAdapter} from '../tasks/inspector/model.js';
import {mountInspector} from '../tasks/inspector/view.js';
import registry from '../registry.json';
import source from '../tasks/inspector/view.js?raw';

const $=selector=>document.querySelector(selector);
const {el}=ui, cfg=registry.tasks[0];
let slot='main',store,cleanup,unsubscribe;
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
  const {phase}=store.get(),fault=$('#fault').value;
  const stages={
    idle:'点「检查规则」找出冲突。',checking:'正在读取规则。',failed:'读取失败，请恢复正常回执再重试。',
    applying:'正在提交，请稍候。',unknown:'点「核对结果」，只读回刚才的修改，避免重复提交。',
    verifying:'正在核对这一次提交。',done:'已核对，修改已生效。重置示例可再试一次。',
    conflict:'来源有变化。恢复正常回执，重新读取后再决定。',
  };
  const tips={
    lost:'点「应用 1 项变更」，试试写入成功却没收到回执的情况。',
    none:'点「应用 1 项变更」，查看正常回执。',
    offline:'点「重新检查」模拟读取失败。',conflict:'点「应用 1 项变更」，模拟来源在提交前发生变化。',
  };
  $('#hint').textContent=slot==='settings.section'?
    (fault==='offline'?'切换「只看异常」模拟保存失败，检查原设置是否保留。':'切换「只看异常」，再回到主面板查看筛选。'):
    stages[phase]||(slot==='actionCards'&&fault==='offline'?'切回主面板，点「重新检查」模拟读取失败。':tips[fault]);
}
$('#fault').onchange=hint;
function mount(){
  cleanup?.();
  cleanup=mountInspector(sample,store,slot);
  hint();theme();
}
function reset(preview){
  unsubscribe?.();
  store=createInspector(demoAdapter({fault:()=>$('#fault').value}),{preview});
  unsubscribe=store.subscribe(hint);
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
  const name=labels[cfg.slots.indexOf(slot)];
  const cli='npx --no-install dsh-ui';
  const args=' template '+template.id+' ./example';
  const cmd=cli+args;
  const task=slot==='actionCards'?'验证只记录一次确认，决策后隐藏按钮。':
    slot==='settings.section'?'验证开关与保存结果一致。':'先筛选异常，模拟写入后丢失回执，核对新目录，确认只提交一次。';
  const files=slot==='actionCards'?'tasks/inspector/proposal.js':'tasks/inspector/model.js 和 view.js';
  const notes='为 DeepSeek Harness 制作'+name+'。在空目录用 dsh-ui '+registry.version+' 生成 '+template.id+
    '。先读生成目录中的 DESIGN.md，用 dsh-ui journey 核对减法契约，编辑 '+files+'，保留宿主 React 和卸载清理。'+task+
    '审阅本地代码后，在生成目录运行 node prepare.mjs 和 npx --no-install dsh-ui audit case.json --trust。换成真实业务后变更用例并复跑，分别报告本地模拟和真实宿主的验证结果。';
  const body=$('#handoff');
  body.replaceChildren(el('h2',{},name+' · '+template.id),el('p',{},template.summary+'。'+task),
    el('h2',{},'交给创造模式'),ui.createCodeSnippet({code:notes,language:'任务说明'}),
    el('h2',{},'在自己的项目里生成'),el('p',{},'在 npm 项目根目录（Node >= 22.13）运行。离线环境也可将第一行换为 npm install -D ./oxmumu3-dsh-ui-'+registry.version+'.tgz。'),
    snippet('npm install -D @oxmumu3/dsh-ui@'+registry.version+'\n'+cli+' --version\n'+cmd+' --dry-run\n'+cmd),
    el('details',{},[el('summary',{},'已下载 dsh-ui '+registry.version+' 源码'),snippet('node bin/dsh-ui.mjs'+args+' --dry-run\nnode bin/dsh-ui.mjs'+args)]),
    el('h2',{},'验证刚生成的插件'),el('p',{},'编辑 example 下的 '+files+'。先审阅本地代码，再在项目根目录构建并验证。预览使用模拟宿主，只测试本目录的 client.js。'),
    snippet('npm install -D esbuild@0.28.2 react@19.3.1 react-dom@19.3.1 playwright@1.66.0\nnpx --no-install playwright install chromium --only-shell\nnode ./example/prepare.mjs\n'+cli+' audit ./example/case.json --trust'),
    el('p',{},'源码仓将 npx --no-install dsh-ui 换成 node bin/dsh-ui.mjs。每次改动后重跑构建与验收。上线前还要在真实宿主核对权限、写入和重启结果。'),
    el('details',{},[el('summary',{},'查看界面源码 · '+cfg.entry),ui.createCodeSnippet({language:'JavaScript',code:source})]));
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
  const spec=registry.primitives.find(p=>p.id===$('#primitive').value)||registry.primitives[0];
  const area=$('#live'),msg=el('p',{role:'status'});
  const say=text=>()=>msg.textContent=text;
  const btn=(label,fn)=>ui.createButton({label,onClick:fn});
  const finish=decision=>()=>{
    area.replaceChildren(ui.createActionCard({title:'检查保存目录',decision}),btn('重置示例',show),msg);
    msg.textContent='需要重新体验时，可重置示例。';
    area.querySelector('button')?.focus();
  };
  const settleApproval=(decisionLabel,stateName)=>()=>{
    area.replaceChildren(
      ui.createCard({
        title:'workspace.rules.json',
        body:el('div',{},[ui.createStatusIndicator({state:stateName,label:decisionLabel})]),
      }),
      btn('重置示例',show),
      msg,
    );
    msg.textContent=decisionLabel+' · 需要重新体验时，可重置示例。';
    area.querySelector('button')?.focus();
  };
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
    'action-card':()=>ui.createActionCard({title:'检查保存目录',scope:'只读检查示例工作区。',confirmLabel:'开始',onConfirm:finish('示例检查完成'),onDismiss:finish('已跳过')}),
    'execution-trace':()=>ui.createExecutionTrace({steps:[{title:'读取快照',state:'done',stateLabel:'完成',detail:'workspace/snapshots'}]}),
    'approval-banner':()=>ui.createApprovalBanner({scope:'workspace.rules.json',onApprove:settleApproval('已确认示例授权','done'),onDeny:settleApproval('已拒绝示例授权','wait')}),
    'code-snippet':()=>snippet('npx --no-install dsh-ui list'),
    tooltip:()=>ui.createTooltip({target:ui.createKbd('⌘ K'),text:'打开搜索'}),
    'revision-controller':()=>[
      ui.createCard({title:'版本与迟到回执隔离',body:'同一对象原地演进（v1 → v2），停止或改稿后自动丢弃过期 v1 回执。'}),
      btn('模拟改稿并拦截旧回执',say('已切至版本 v2，迟到的 v1 回执已被丢弃')),
    ],
    'transaction-gate':()=>[
      ui.createCard({title:'五态回执与防重门禁',body:'回执丢失时进入待核对锁定态，禁止盲目重发副作用。'}),
      btn('模拟回执未知',say('结果待核对 · 已锁定写入，仅允许只读查询')),
    ],
    'collection-focus':()=>[
      ui.createCard({title:'列表移除焦点接续',body:'按回车将当前未读项归档后，焦点自动落到下一项或空态恢复键。'}),
      btn('模拟按回车归档',say('当前项已移出筛选视图，焦点已移至下一项')),
    ],
    'draft-store':()=>[
      ui.createCard({title:'草稿与已提交版本隔离',body:'清空或修补失败草稿不会误撤回上一版已生效方案，回退不继承旧执行许可。'}),
      btn('模拟清空草稿',say('仅清空未提交草稿，上一版已生效记录保持不变')),
    ],
    'session-handoff':()=>[
      ui.createCard({title:'会话交接与错误通道隔离',body:'预填草稿不覆盖已有输入且不伪称已发送；后台轮询不擦除写操作报错。'}),
      btn('模拟填入会话草稿',say('草稿已填入待发送（未自动提交，原输入已保护）')),
    ],
  };
  const renderDemo=demos[spec.id]||(()=>ui.createCard({title:spec.title,body:spec.role}));
  area.replaceChildren(...[renderDemo()].flat(),msg);
  $('#api').replaceChildren(el('h2',{},spec.title),el('p',{},spec.role),snippet('npx --no-install dsh-ui init --flavor dom\nnpx --no-install dsh-ui add '+spec.id),
    el('p',{},'Host React · '+spec.factories.react.join(', ')),el('p',{},'DOM · '+spec.factories.dom.join(', ')));
  if(spec.id==='action-card') {
    $('#api').append(el('p',{},'让用户确认前，说明操作会影响什么。确认后传入 decision 收起按钮。未收到回执时先核对，避免重复提交。'),
      ui.createCodeSnippet({language:'JavaScript',code:`import { createActionCard } from './src-ui/index.js';
const target = document.querySelector('#card');
function render(decision) {
  target.replaceChildren(createActionCard({
    title: '检查目录', scope: '只读示例数据', decision,
    confirmLabel: '开始',
    onConfirm: () => render('示例检查完成'),
    onDismiss: () => render('已跳过')
  }));
}
render();`}));
  }
  theme();
}
registry.primitives.forEach(p=>$('#primitive').add(new Option(p.title,p.id)));
$('#primitive').onchange=show;
