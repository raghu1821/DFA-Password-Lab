(() => {
'use strict';
const $ = id => document.getElementById(id);
const M = window.DFA, password = $('password');
const icons = {
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>',
  panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 9 4 3-4 3Z"/>',
  flask:'<path d="M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10"/>',
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14"/>',
  cap:'<path d="m2 9 10-5 10 5-10 5L2 9Zm4 2v6q6 4 12 0v-6m4-2v7"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon:'<path d="M20.9 13A9 9 0 1 1 11 3a7 7 0 0 0 9.9 10Z"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3" d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
  down:'<path d="m6 9 6 6 6-6"/>', up:'<path d="m6 15 6-6 6 6"/>',
  left:'<path d="m15 6-6 6 6 6"/>', right:'<path d="m9 6 6 6-6 6"/>',
  lock:'<rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  eye:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  hide:'<path d="M3 3 21 21M9.5 5.3Q11 5 12 5c7 0 10 7 10 7a18 18 0 0 1-3 4m-3 2.2a10 10 0 0 1-4 .8C5 19 2 12 2 12a18 18 0 0 1 3.3-4.3M10 10a3 3 0 0 0 4 4"/>',
  shield:'<path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5l-8-3Z"/><path d="m8.5 12 2.3 2.3 4.7-5"/>',
  nodes:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="12" cy="18" r="3"/><path d="M9 6h6M7.5 9l3 6m6-6-3 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  expand:'<path d="M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"/>',
  shrink:'<path d="M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6"/>',
  play:'<path fill="currentColor" d="M6 4.8q0-1.8 1.7-.8l12 7q1.7 1 0 2l-12 7q-1.7 1-1.7-.8Z"/>',
  pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  prev:'<path d="M5 5v14m14-14L9 12l10 7Z"/>', next:'<path d="M19 5v14M5 5l10 7-10 7Z"/>',
  reset:'<path d="M4 5v6h6M4 11a8.5 8.5 0 1 1 2 7"/>',
  list:'<path d="M9 6h12M9 12h12M9 18h12M3 5l1 1 2-2m-3 8h2m-2 6h2"/>',
  check:'<circle cx="12" cy="12" r="9.2"/><path d="m8 12 2.7 2.7L16 9.3"/>',
  tick:'<path d="m5 12 4.5 4.5L19 7"/>',
  no:'<circle cx="12" cy="12" r="9.2"/><path d="m9 9 6 6m0-6-6 6"/>',
  circle:'<circle cx="12" cy="12" r="9"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>'
};
function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));
function iconButton(id, glyph, label) {
  const b = $(id);
  b.innerHTML = icon(glyph); b.title = label; b.setAttribute('aria-label',label);
}
function escapeText(s) {
  return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
}
let result, graph, cursor = 0, timer = null, masked = false, pageStart = 0;
const pageSize = 20;
function alias(q) {return 'q' + result.aliases.get(q);}
function subscript(n) {return 'q<tspan dy="5" font-size="15">'+n+'</tspan>';}
function stateText(q) {
  if(q === M.trap) return 'Trap';
  const letters = ['U','L','D','S'].filter((v,i)=> q & (1<<i));
  return '(' + Math.floor(q / 16) + ', ' + (letters.length ? '{'+letters.join(', ')+'}' : '∅') + ')';
}
function currentQ(){return cursor ? result.steps[cursor-1].to : M.start;}
function charLabel(c) {
  if(masked) return '•';
  if(c === ' ') return '␣';
  if(c === '\t') return '⇥';
  return M.classify(c) === 4 ? '×' : escapeText(c);
}
function badge(id, name, tone) {
  const b = $(id); b.className = 'badge ' + tone;
  b.innerHTML = (tone ? icon(tone==='good'?'check':'no') : '') + name;
}
function validate(){
  const {steps,accepted,count,mask,firstInvalid} = result;
  const n = steps.length;
  badge('verdict',!n?'Empty':accepted?'Accepted':'Rejected',!n?'':accepted?'good':'bad');
  $('length').textContent = n + (n === 1 ? ' character' : ' characters');
  $('clear').disabled = !n;
  $('invalid').hidden = !firstInvalid;
  $('invalid').textContent = firstInvalid ? 'Character ' + firstInvalid + ' enters the trap state. Use visible ASCII characters without spaces. Checks below cover the valid prefix.' : '';
  const met = [count >= M.MIN,...M.classes.slice(0,4).map(c => !!(mask & c.bit))];
  const complete = met.filter(Boolean).length;
  $('score').textContent = complete + ' / 5';
  $('score').className = complete === 5 && !firstInvalid ? 'complete' : '';
  document.querySelectorAll('#checks li>span').forEach((s,i)=>{
    s.className = met[i]?'met':'';
    s.innerHTML = icon(met[i]?'check':'circle')+'<span class="sr">'+(met[i]?'Met':'Missing')+': </span>';
  });
  document.querySelectorAll('.meter b').forEach((b,i)=>b.classList.toggle('met',i<complete));
}

const {makeGraph,geometry}=window.PathDiagram;
function renderGraph(){
  const box = $('diagram');
  const compact = box.clientWidth < 525 && box.clientWidth > 0;
  const {w,h,r,pts,bend} = geometry(graph.length,compact);
  const key = $('trap-key'); key.hidden = !result.firstInvalid;
  const colors = {base:'var(--line-strong)',lit:'var(--violet)',fail:'var(--red)',start:'var(--dim)'};
  let html = '<svg role="group" aria-label="DFA path. Select a state to inspect it." viewBox="0 0 '+w+' '+h+'"><defs>';
  for(const [id,color] of Object.entries(colors)){
    html += '<marker id="arrow-'+id+'" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0 10 5 0 10 2 5Z" fill="'+color+'"/></marker>';
  }
  html += '</defs>';
  const line = (d,tone) => '<path class="edge '+tone+'" d="'+d+'" marker-end="url(#arrow-'+tone+')"'+(tone==='start'?' style="stroke:var(--dim)"':'')+'/>';
  const label = (x,y,content,tone) => '<text class="edge-label '+tone+'" x="'+x+'" y="'+y+'">'+content+'</text>';
  const firstX = pts[0][0], firstY = pts[0][1];
  html += line('M'+(firstX-r-(compact?28:43))+' '+firstY+'H'+(firstX-r-5),'start');
  for(const node of graph.slice(1)){
    const i=node.i, s=result.steps[node.first-1], [x,y]=pts[i-1], [u,v]=pts[i];
    const tone=cursor<node.first ? 'base' : node.q===M.trap?'fail':'lit';
    let d,tx,ty;
    if(i === bend || i === bend+1){
      if(i === bend){
        d='M'+(x+r+3)+' '+y+' Q'+u+' '+y+' '+u+' '+(v-r-6);
        tx=(x+u)/2+33;ty=y-18;
      }else{
        d='M'+x+' '+(y+r+3)+' Q'+x+' '+v+' '+(u+r+6)+' '+v;
        tx=(x+u)/2+33;ty=v+18;
      }
    }else if(y===v){
      const sign=Math.sign(u-x);
      d='M'+(x+sign*(r+3))+' '+y+'H'+(u-sign*(r+6));
      tx=(x+u)/2; ty=y-19;
    }else{
      d='M'+x+' '+(y+r+3)+'V'+(v-r-6);
      tx=x+(x>w/2?20:-20);ty=(y+v)/2;
    }
    html+=line(d,tone)+label(tx,ty,charLabel(s.char),tone);
  }
  for(const node of graph){
    const {i,q,first,last}=node, [x,y]=pts[i];
    const here=currentQ()===q, accept=q===M.accepting, trap=q===M.trap;
    if(last>first){
      // Keep loops on the opposite side of any vertical incoming/outgoing edge.
      const prior=pts[i-1], next=i+1<graph.length?pts[i+1]:null;
      const sign=next && next[1]>y ? -1 : prior && prior[1]<y ? 1 : y>=h/2?1:-1;
      const b = y+sign*(r-5), top=y+sign*(r+36);
      const tone=cursor<=first?'base':trap?'fail':'lit';
      const done=Math.max(0,Math.min(last,cursor)-first);
      html+=line('M'+(x-17)+' '+b+' C'+(x-44)+' '+top+' '+(x+44)+' '+top+' '+(x+17)+' '+(b+sign*3),tone);
      const txt=last-first===1 ? charLabel(result.steps[first].char) : '×'+(done||last-first);
      html+=label(x+(x>w-100?-43:43),y+sign*(r+15),txt,tone+' loop-label');
    }
    const klass='node'+(cursor>=first?' seen':'')+(here?' active':'')+(accept?' accept':'')+(trap?' trap':'');
    const name=alias(q)+', '+stateText(q)+(accept?', accepting':'')+(here?', current':'');
    html+='<g class="'+klass+'" transform="translate('+x+' '+y+')" tabindex="0" role="button" aria-label="Inspect '+name+'" data-node="'+i+'"><title>'+name+'</title>'+
      '<circle class="halo" r="'+(r+5)+'"/><circle class="ring" r="'+r+'"/>'+
      (accept?'<circle class="inner" r="'+(r-5)+'"/>':'')+
      '<text y="0.5">'+subscript(i)+'</text></g>';
  }
  const focus = box.contains(document.activeElement) ? document.activeElement.dataset.node : null;
  box.innerHTML=html+'</svg>';
  if(focus != null) box.querySelector('[data-node="'+focus+'"]')?.focus({preventScroll:true});
  const minHeight=compact ? Math.min(545,h*(box.clientWidth/w)) : graph.length>9?330:255;
  const px=Math.round(minHeight)+'px';
  if(box.style.minHeight!==px) box.style.minHeight=px;
}
function stepResult(s){
  if(s.to===M.trap) return s.from===M.trap?'Trap loop':'Invalid input';
  if(s.to===s.from) return 'Self-loop';
  if(s.to===M.accepting) return 'Accepted';
  if(s.index===result.steps.length) return 'Rejected';
  return 'Continue';
}
function renderRows(){
  const {steps}=result, n=steps.length;
  const end=Math.min(n,pageStart+pageSize);
  $('trace-count').textContent=n>pageSize?(pageStart+1)+'–'+end+' of '+n:n+(n===1?' transition':' transitions');
  $('earlier').hidden=$('later').hidden=n<=pageSize;
  $('earlier').disabled=pageStart===0; $('later').disabled=end>=n;
  let html='';
  for(let i=pageStart;i<end;i++){
    const s=steps[i], final=i===n-1, active=s.index===cursor;
    const tone=s.to===M.trap?'bad':s.to===M.accepting?'good':final?'bad':'';
    let shown = charLabel(s.char);
    if(!masked && s.k===4 && s.char!==' ') shown='U+'+s.char.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
    html+='<tr data-step="'+s.index+'" class="'+(active?'selected':s.index>cursor?'future':'')+'"><td><button aria-label="Go to step '+s.index+'"'+(active?' aria-current="step"':'')+'>'+s.index+'</button></td>'+
      '<td><code class="char">'+shown+'</code></td><td>'+M.classes[s.k].name+'</td><td><code>'+alias(s.from)+'</code><span class="motion">→</span><code>'+alias(s.to)+'</code></td>'+
      '<td class="'+tone+'">'+stepResult(s)+'</td></tr>';
  }
  $('rows').innerHTML=html||'<tr><td colspan="5">No transitions yet. Type a sample password to begin.</td></tr>';
}
function showStep(value,follow=true){
  const total=result.steps.length;
  cursor=Math.max(0,Math.min(total,Number(value)));
  if(follow) pageStart=Math.floor(Math.max(0,cursor-1)/pageSize)*pageSize;
  $('play').disabled=$('seek').disabled=!total;
  $('reset').disabled=$('prev').disabled=!cursor;
  $('next').disabled=cursor>=total;
  $('step').textContent='Step '+cursor+' / '+total;
  $('seek').max=Math.max(1,total); $('seek').value=cursor;
  $('seek').style.setProperty('--progress',(total?cursor/total*100:0)+'%');
  const status='Step '+cursor+' of '+total+', '+alias(currentQ())+', '+stateText(currentQ());
  $('seek').setAttribute('aria-valuetext',status);
  const edge=result.steps[cursor-1];
  $('transition').hidden=!edge || (cursor===total && timer===null);
  $('transition').innerHTML=edge?'δ('+alias(edge.from)+', '+charLabel(edge.char)+') = '+alias(edge.to):'';
  $('announcement').textContent=status;
  renderGraph();renderRows();
}
function stop(){
  if(timer!==null) clearInterval(timer);
  timer=null; $('play').innerHTML=icon('play')+'Play';
  $('machine').classList.remove('playing');
}
function start(){
  if(!result.steps.length) return;
  if(cursor>=result.steps.length) showStep(0);
  $('machine').classList.add('playing');
  $('play').innerHTML=icon('pause')+'Pause';
  timer=setInterval(()=>{
    showStep(cursor+1);
    if(cursor>=result.steps.length) stop();
  },900/Number($('speed').value));
}
function jump(n){stop();showStep(n);}
function update(){
  stop(); result=M.run(password.value);graph=makeGraph(result);
  validate();showStep(result.steps.length);
}
function toggleMask(){
  masked=!masked;
  password.type=masked?'password':'text';
  iconButton('visibility',masked?'hide':'eye',masked?'Show password':'Hide password');
  showStep(cursor,false);
}
function loadExample(i){
  usingExample=true;
  password.value=M.examples[i][0]; closeExamples();
  if(masked){masked=false;password.type='text';iconButton('visibility','eye','Hide password');}
  update();
  if(location.hash!=='#simulator') location.hash='simulator';
}
password.addEventListener('input',update);
$('visibility').onclick=toggleMask;
$('clear').onclick=()=>{password.value='';update();password.focus();};
$('rules-toggle').onclick=()=>{
  const open=$('checks').classList.toggle('revealed');
  $('rules-toggle').setAttribute('aria-expanded',String(open));
  iconButton('rules-toggle',open?'up':'down',open?'Hide requirements':'Show requirements');
};
$('seek').oninput=()=>jump($('seek').value);
$('prev').onclick=()=>jump(cursor-1);
$('next').onclick=()=>jump(cursor+1);
$('reset').onclick=()=>jump(0);
$('play').onclick=()=>timer===null?start():stop();
$('speed').onchange=()=>{if(timer!==null){stop();start();}};
$('earlier').onclick=()=>{stop();pageStart-=pageSize;renderRows();};
$('later').onclick=()=>{stop();pageStart+=pageSize;renderRows();};
$('rows').onclick=e=>{
  const r=e.target.closest('[data-step]');
  if(!r) return;
  const viaKeyboard=e.detail===0; jump(r.dataset.step);
  if(viaKeyboard) $('rows').querySelector('[aria-current]')?.focus({preventScroll:true});
};
$('collapse').onclick=()=>{
  const open=$('trace-body').hidden;
  $('trace-body').hidden=!open;
  $('collapse').setAttribute('aria-expanded',String(open));
  iconButton('collapse',open?'up':'down',open?'Collapse trace':'Expand trace');
};
function toggleExpand(){
  const on=document.body.classList.toggle('expanded');
  document.querySelectorAll('.topbar,.intro,.validator,.trace,footer').forEach(el=>el.inert=on);
  iconButton('expand',on?'shrink':'expand',on?'Exit expanded graph':'Expand graph');
  $('expand').focus({preventScroll:true});renderGraph();
}
$('expand').onclick=toggleExpand;
$('theme').onclick=()=>{
  const light=document.documentElement.classList.toggle('light');
  iconButton('theme',light?'moon':'sun',light?'Switch to dark mode':'Switch to light mode');
};
const menu=$('example-menu');
menu.innerHTML=[0,1,5,6,7,8].map(i=>'<button data-example="'+i+'"><code>'+escapeText(M.examples[i][0])+'</code><small>'+M.examples[i][2]+'</small></button>').join('')+'<button id="all-examples">View all test cases</button>';
function closeExamples(){menu.hidden=true;$('examples').setAttribute('aria-expanded','false');}
$('examples').onclick=()=>{
  if(!menu.hidden){closeExamples();return;}
  stop();menu.hidden=false;$('examples').setAttribute('aria-expanded','true');
};
$('all-examples').onclick=()=>{closeExamples();location.hash='tests';};
document.addEventListener('click',e=>{
  if(!e.target.closest('.examples-wrap')) closeExamples();
  const b=e.target.closest('[data-example]');
  if(b){loadExample(Number(b.dataset.example));$('examples').focus({preventScroll:true});}
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||$('detail').open) return;
  if(!menu.hidden){closeExamples();$('examples').focus();}
  else if(document.body.classList.contains('expanded')) toggleExpand();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
function openDetail(title,body){
  stop();$('detail-title').textContent=title;$('detail-content').innerHTML=body;
  $('detail').showModal();
}
// Generate from the entire run, independent of the currently displayed trace page.
// A typed value is always private by default, even when the input is visible.
let usingExample=true;
password.addEventListener('input',()=>{usingExample=false;});
$('export').onclick=()=>{
  const run=result, total=run.steps.length;
  const reveal=usingExample && !masked && total>0 && M.examples.some(([sample])=>sample===password.value);
  const count=total+(total===1?' transition':' transitions');
  openDetail('Export PDF',
    '<p class="export-summary">A4 report with the final result and the full run, regardless of the playback position.</p>'+
    '<fieldset class="export-options"><legend class="sr">Include in the PDF</legend>'+
    '<label><input id="pdf-graph" type="checkbox" checked>'+icon('nodes')+'DFA diagram</label>'+
    '<label><input id="pdf-trace" type="checkbox" checked>'+icon('list')+'Transition trace <small>'+count+'</small></label>'+
    '</fieldset>'+
    '<div class="export-privacy"'+(total?'':' hidden')+'><label><input id="pdf-reveal" type="checkbox" '+(reveal?'checked ':'')+(masked?'disabled ':'')+'>Show input characters</label>'+
    '<p id="export-note"></p></div>'+
    '<p id="export-warning" role="alert" hidden></p>'+
    '<div class="export-actions"><button id="cancel-pdf" class="secondary">Cancel</button>'+
    '<button id="save-pdf" class="primary">'+icon('download')+'Download PDF</button></div>');
  const graphChoice=$('pdf-graph'), traceChoice=$('pdf-trace'), revealChoice=$('pdf-reveal');
  const download=$('save-pdf'),warning=$('export-warning');
  function reflect(){
    const empty=!graphChoice.checked && !traceChoice.checked;
    download.disabled=empty;
    warning.hidden=!empty;
    warning.textContent=empty?'Select at least one item to export.':'';
    $('export-note').textContent=masked?
      'The password is hidden in the simulator. The PDF will show character types only.':
      revealChoice.checked?'The PDF will contain the input. Use fictional examples only.':
      'The PDF will hide each character but keep its type and state transitions.';
  }
  [graphChoice,traceChoice,revealChoice].forEach(c=>c.onchange=reflect);
  reflect();
  $('cancel-pdf').onclick=()=>$('detail').close();
  download.onclick=()=>{
    if(download.disabled) return;
    try {
      const hidden=masked||!revealChoice.checked;
      const bytes=window.TracePDF.generate(run,{hidden,
        includeGraph:graphChoice.checked,includeTrace:traceChoice.checked});
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const part=graphChoice.checked?(traceChoice.checked?'DFA-Trace':'DFA'):'Trace';
      const file='StateTrace-'+part+'-'+(run.accepted?'Accepted':'Rejected')+(hidden && total?'-Masked':'')+'.pdf';
      const link=document.createElement('a');
      link.href=url;link.download=file;
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      $('detail').close();
      $('announcement').textContent='PDF prepared for download. '+file;
    } catch(error) {
      warning.textContent='The PDF could not be created. Try a shorter example or reload the app.';
      warning.hidden=false;
    }
  };
};
$('close').onclick=()=>$('detail').close();
$('detail').onclick=e=>{if(e.target===$('detail')){
  const r=$('detail').getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) $('detail').close();
}};
function symbolGuide(){
  const all=Array.from({length:94},(_,i)=>String.fromCharCode(33+i)).filter(c=>M.classify(c)===3);
  openDetail('Allowed special characters','<p>Any of these 32 ASCII punctuation marks satisfies the symbol rule.</p><code>'+escapeText(all.join(' '))+'</code><p>Letters A–Z, a–z and digits 0–9 are also allowed. Spaces, accented letters and emoji enter the trap state.</p>');
}
$('symbols').onclick=$('theory-symbols').onclick=symbolGuide;
$('help').onclick=()=>openDetail('Reading the DFA path',
  '<p>The arrow into q₀ marks the start. Each labeled edge consumes one input character. Press Play to follow the path or select any node to inspect its state.</p>'+
  '<p>Lavender edges show completed transitions. A halo marks the current state. A green double ring marks an accepting state. A red node is a trap that cannot be left.</p>'+
  '<p>The password verdict always checks the whole input. Playback changes only the step you are inspecting. Repeated self-loops are grouped on the graph, with each transition listed below.</p>'+
  '<p>Labels are local to this input. The DFA theory page shows every reachable state and transition.</p>');
function inspectNode(el){
  const node=graph[Number(el.dataset.node)], {q,first,last}=node;
  const types=M.classes.slice(0,4).filter(c=>q&c.bit).map(c=>c.name.toLowerCase()).join(', ');
  const status=q===M.trap?'Trap state':q===M.start?'Start state':q===M.accepting?'Accepting state':'Non-accepting state';
  let body='<p>'+status+' · '+(first===last?'Step '+first:'Steps '+first+'–'+last)+'</p>';
  if(q===M.trap) body+='<p>An unsupported character was read. All subsequent input stays in this state, so the string is rejected.</p>';
  else body+='<code>'+stateText(q)+'</code><p>Length counter: '+Math.floor(q/16)+(q>=128?' (capped at 8)':'')+'<br>Types seen: '+(types||'none')+'</p>'+
    '<p>'+(q===M.accepting?'All five rules are satisfied. More allowed characters will keep the DFA here.':'If the input ended here, the DFA would reject it.')+'</p>';
  if(last>first) body+='<p>Self-loops at this state: '+(last-first)+'.</p>';
  openDetail('State '+alias(q),body+'<button class="primary" id="visit">View step '+first+'</button>');
  $('visit').onclick=()=>{$('detail').close();jump(first);};
}
$('diagram').onclick=e=>{const el=e.target.closest('[data-node]');if(el) inspectNode(el);};
$('diagram').onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-node]')){e.preventDefault();inspectNode(e.target);}};
function drawTests(run){
  let passed=0;
  const answer=ok=>'<span class="'+(ok?'good':'bad')+'">'+(ok?'Accepted':'Rejected')+'</span>';
  $('test-rows').innerHTML=M.examples.map(([sample,expected,description],i)=>{
    const actual=run?M.run(sample).accepted:null;
    if(actual===expected) passed++;
    return '<tr><td><code>'+escapeText(sample||'ε (empty)')+'</code></td><td>'+description+'</td><td data-title="Expected">'+answer(expected)+'</td><td data-title="Actual">'+(run?answer(actual):'—')+'</td><td data-title="Test">'+
      (run?(actual===expected?'<span class="good">Pass</span>':'<span class="bad">Fail</span>'):'—')+
      '</td><td><button class="link" data-example="'+i+'">Simulate</button></td></tr>';
  }).join('');
  if(run) badge('test-status',passed+' / '+M.examples.length+' passed',passed===M.examples.length?'good':'bad');
}
$('run').onclick=()=>{drawTests(true);$('run').innerHTML=icon('reset')+'Run again';};
$('state-count').textContent=M.states.length;
$('state-picker').innerHTML=[...M.states].sort((a,b)=>a-b).map(q=>'<option value="'+q+'">'+stateText(q)+'</option>').join('');
function updateTable(){
  const q=Number($('state-picker').value);
  $('theory-rows').innerHTML=M.classes.map((c,i)=>{
    const dest=M.table[q][i];
    return '<tr><td>'+c.name+'</td><td><code>'+(i===4?'Space':c.sample)+'</code></td><td class="'+(dest===M.trap?'bad':dest===M.accepting?'good':'')+'"><code>'+stateText(dest)+'</code></td></tr>';
  }).join('');
}
$('state-picker').onchange=updateTable;
function route(){
  stop();closeExamples();
  if(document.body.classList.contains('expanded')) toggleExpand();
  if($('detail').open) $('detail').close();
  const page=['tests','theory'].includes(location.hash.slice(1))?location.hash.slice(1):'simulator';
  document.querySelectorAll('[data-page]').forEach(a=>{
    const selected=a.dataset.page===page;
    $(a.dataset.page).hidden=!selected;
    if(selected) a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  if(page==='simulator') renderGraph();
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
document.querySelectorAll('nav a,.brand').forEach(a=>a.onclick=e=>{
  e.preventDefault();const next=a.getAttribute('href');
  if(location.hash===next) route(); else location.hash=next;
});
drawTests(false);updateTable();update();route();
let lastWidth=0;
new ResizeObserver(entries=>{
  const width=entries[0].contentRect.width;
  if(width>0 && width!==lastWidth) {lastWidth=width;renderGraph();}
}).observe($('diagram'));
})();
