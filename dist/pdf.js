/* Offline PDF 1.4 renderer. All geometry is vector, with selectable text.
   The only input to the layout is the exact DFA run used by the simulator.
   Keep this module DOM-free so the same bytes can be checked with Node. */
(function(root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const M = node ? require('./dfa.js') : root.DFA;
  const D = node ? require('./diagram.js') : root.PathDiagram;
  const W=595.28, H=841.89, left=72, right=W-72, width=right-left;
  const ink='212538', muted='51596D', violet='5239A4', pale='F1EEFC', line='D7DCE7';
  const green='07654E', red='A22839', paper='FFFFFF';
  // Standard PDF Type 1 font advances, from ReportLab, in thousandths of an em.
  const metrics = [
    [250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541],
    [250,333,555,500,500,1000,833,278,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,333,278,333,581,500,333,500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,394,220,394,520]
  ];
  const num=n=>String(Math.round(n*100)/100);
  const xy=(x,y)=>num(x)+' '+num(H-y);
  const rgb=color=>color.match(/../g).map(h=>num(parseInt(h,16)/255)).join(' ');
  const wordWidth=(s,size,font)=>[...s].reduce((sum,c)=>sum+(font===3?600:metrics[font-1][c.charCodeAt(0)-32]),0)*size/1000;
  // All data is represented by printable ASCII. Other code points use U+ notation.
  // Escaping here applies to *every* text operand, including parentheses and slashes.
  function literal(s){
    if(/[^\x20-\x7e]/.test(s)) throw new Error('Unexpected PDF text encoding');
    return '('+s.replace(/[\\()]/g,'\\$&')+')';
  }
  function pageCanvas() {
    const ops=[];
    function text(value,x,y,size=12,font=1,color=ink,align='left'){
      const s=String(value);
      const dx=align==='left'?0:wordWidth(s,size,font)/(align==='right'?1:2);
      ops.push(rgb(color)+' rg BT /F'+font+' '+num(size)+' Tf '+xy(x-dx,y)+' Td '+literal(s)+' Tj ET');
    }
    function draw(path,fill,stroke,weight=1){
      ops.push((fill?rgb(fill)+' rg ':'')+(stroke?rgb(stroke)+' RG '+num(weight)+' w ':'')+
        path+(fill && stroke?' B':fill?' f':' S'));
    }
    function rect(x,y,w,h,fill,stroke){
      draw(xy(x,y+h)+' '+num(w)+' '+num(h)+' re',fill,stroke,.65);
    }
    function rule(x,y,u,v,color=line,weight=.65){
      draw(xy(x,y)+' m '+xy(u,v)+' l',null,color,weight);
    }
    function circle(x,y,r,fill,stroke,weight=1.1) {
      const k=r*.55228475;
      const points=[[r,-k,k,-r,0,-r],[-k,-r,-r,-k,-r,0],[-r,k,-k,r,0,r],[k,r,r,k,r,0]];
      draw(xy(x+r,y)+' m '+points.map(([a,b,c,d,e,f])=>
        xy(x+a,y+b)+' '+xy(x+c,y+d)+' '+xy(x+e,y+f)+' c').join(' '),fill,stroke,weight);
    }
    function arrow(path,x,y,angle,color) {
      draw(path,null,color,1.15);
      const ux=Math.cos(angle),uy=Math.sin(angle);
      const wing=sign=>xy(x-6*ux+sign*2.7*uy,y-6*uy-sign*2.7*ux);
      draw(xy(x,y)+' m '+wing(1)+' l '+wing(-1)+' l h',color);
    }
    return {text,rect,rule,circle,arrow,stream:()=>ops.join('\n')+'\n'};
  }
  // Uncompressed ASCII streams keep byte offsets identical to JS string lengths.
  function serialize(pages) {
    const objects=[
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(6+2*i)+' 0 R').join(' ')+'] >>',
      ...['Times-Roman','Times-Bold','Courier-Bold'].map(f=>
        '<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>')
    ];
    pages.forEach((p,i)=>{
      const stream=p.stream();
      objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+
        '] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents '+(7+2*i)+' 0 R >>',
        '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
    });
    let file='%PDF-1.4\n', xref='0000000000 65535 f \n';
    objects.forEach((obj,i)=>{
      xref+=String(file.length).padStart(10,'0')+' 00000 n \n';
      file+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';
    });
    const start=file.length;
    file+='xref\n0 '+(objects.length+1)+'\n'+xref+'trailer\n<< /Size '+(objects.length+1)+
      ' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
    return new TextEncoder().encode(file);
  }
  function inputName(step,hidden,short=false) {
    if(hidden) return short?'*':'Hidden';
    if(step.k!==4) return step.char;
    if(step.char===' ') return short?'sp':'Space';
    if(short) return 'other';
    return 'U+'+step.char.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  }
  function reason(run) {
    if(run.firstInvalid) return 'Character '+run.firstInvalid+' is outside the allowed alphabet. The DFA enters the trap state.';
    if(run.accepted) return 'The input has at least eight characters and includes all four required character types.';
    if(!run.steps.length) return 'The empty input leaves the DFA in its non-accepting start state.';
    const missing=[];
    if(run.count<M.MIN) missing.push('length of 8 or more');
    for(const [i,type] of ['uppercase letter','lowercase letter','digit','symbol'].entries()){
      if(!(run.mask & (1<<i))) missing.push(type);
    }
    return 'Missing requirements: '+missing.join(', ')+'.';
  }
  function header(p,run,hidden,continued) {
    p.text('BCS503  /  Assignment 2',left,47,10,2,violet);
    p.text('Password Validation System Using Finite Automata',right,47,10,1,muted,'right');
    p.rule(left,57,right,57);
    p.text(continued?'Transition trace (continued)':'DFA validation result',left,88,16,2);
    const tone=run.accepted?green:red;
    p.rect(right-84,70,84,24,run.accepted?'E3F4EC':'FBE9EC');
    p.text(run.accepted?'ACCEPTED':'REJECTED',right-42,86,11,2,tone,'center');
    const n=run.steps.length;
    const safeSample=!hidden && !run.firstInvalid && n>0 && n<=24;
    const sample=!n?'Empty string':hidden?'Characters hidden':safeSample?run.steps.map(s=>s.char).join(''):'See character labels below';
    p.text('Input',left,116,12,2,muted);
    p.text(sample,left+36,116,safeSample?11:12,safeSample?3:1);
    p.text(n+(n===1?' character':' characters')+'     /     Final state q'+run.aliases.get(run.q),right,116,12,1,muted,'right');
    if(!continued) p.text(reason(run),left,136,12,1);
  }
  function diagram(p,run,hidden) {
    const nodes=D.makeGraph(run),n=nodes.length;
    const {w,h,r,pts,bend}=D.geometry(n,false);
    const scale=(width-12)/w, cx=x=>left+6+x*scale;
    const rows=n>10?3:n>5?2:1;
    const top=179, height=rows===3?235:rows===2?190:96;
    const cy=y=>top+height/2+(y-h/2)*scale;
    const point=(x,y)=>xy(cx(x),cy(y));
    p.text('Figure 1. DFA path',left,168,14,2);
    p.text(n+(n===1?' state visited':' states visited'),right,168,11,1,muted,'right');
    p.rect(left,top,width,height,'FBFAFE',line);
    const [sx,sy]=pts[0];
    p.arrow(point(sx-r-43,sy)+' m '+point(sx-r-4,sy)+' l',cx(sx-r-4),cy(sy),0,muted);
    for(const a of nodes.slice(1)){
      const i=a.i, [x,y]=pts[i-1],[u,v]=pts[i];
      const color=a.q===M.trap?red:violet;
      let path,ex,ey,angle,tx,ty;
      if(i===bend) {
        ex=u;ey=v-r-5;angle=Math.PI/2;
        path=point(x+r+1,y)+' m '+point(u-17,y)+' '+point(u,y+8)+' '+point(ex,ey)+' c';
        tx=u-20;ty=y-13;
      } else if(i===bend+1) {
        ex=u+r+5;ey=v;angle=Math.PI;
        path=point(x,y+r+1)+' m '+point(x,v-8)+' '+point(x-17,v)+' '+point(ex,ey)+' c';
        tx=x-20;ty=v+26;
      } else if(y===v){
        const sign=Math.sign(u-x);
        ex=u-sign*(r+5);ey=y;angle=sign>0?0:Math.PI;
        path=point(x+sign*(r+1),y)+' m '+point(ex,ey)+' l';
        tx=(x+u)/2;ty=y-12;
      } else {
        ex=x;ey=v-r-5;angle=Math.PI/2;
        path=point(x,y+r+1)+' m '+point(ex,ey)+' l';
        tx=x+(x>w/2?27:-27);ty=(y+v)/2+6;
      }
      p.arrow(path,cx(ex),cy(ey),angle,color);
      const mark=inputName(run.steps[a.first-1],hidden,true);
      p.text(mark,cx(tx),cy(ty),mark.length>2?9:11.5,3,color,'center');
    }
    for(const a of nodes) {
      const [x,y]=pts[a.i],trap=a.q===M.trap,accept=a.q===M.accepting;
      const color=trap?red:accept?green:violet;
      if(a.last>a.first) {
        const prior=pts[a.i-1], next=a.i+1<n?pts[a.i+1]:null;
        const d=next && next[1]>y?-1:prior && prior[1]<y?1:y>=h/2?1:-1;
        const b=y+d*(r-5), peak=y+d*(r+38), end=b+d*5;
        const path=point(x-17,b)+' m '+point(x-49,peak)+' '+point(x+49,peak)+' '+point(x+17,end)+' c';
        p.arrow(path,cx(x+17),cy(end),Math.atan2(end-peak,-32),color);
        const label=a.last-a.first===1?inputName(run.steps[a.first],hidden,true):'x'+(a.last-a.first);
        const inward=x>w/2?-1:1;
        p.text(label,cx(x+inward*34),cy(y+d*(r+18))+3,10,3,color,inward>0?'left':'right');
      }
      p.circle(cx(x),cy(y),r*scale,trap?'FBE9EC':accept?'E3F4EC':pale,color,1.25);
      if(accept) p.circle(cx(x),cy(y),r*scale-3.3,null,green,1);
      p.text('q'+a.i,cx(x),cy(y)+3.6,11.5,2,color,'center');
    }
    const notes=['q0 is the start.'];
    if(run.path.includes(M.accepting)) notes.push('A double circle marks acceptance.');
    if(run.firstInvalid) notes.push('Red marks the trap.');
    if(nodes.some(a=>a.last-a.first>1)) notes.push('xN counts loops.');
    p.text(notes.join('  '),left,top+height+16,10.5,1,muted);
    const key=[];
    if(hidden && run.steps.length) key.push('An asterisk replaces each input character.');
    else if(run.firstInvalid) key.push('The graph uses sp for a space and other for unsupported characters.');
    if(!key.length && n===1) key.push('No input was read, so there are no transitions.');
    if(key.length) p.text(key.join(' '),left,top+height+31,10.5,1,muted);
    return top+height+(key.length?61:46);
  }
  function action(s,run) {
    if(s.to===M.trap) return s.from===M.trap?'Trap loop':'Enter trap';
    if(s.from===s.to) return 'Self-loop';
    if(s.to===M.accepting) return 'Accepting state';
    if(s.index===run.steps.length) return 'Non-accepting';
    return 'Continue';
  }
  const col=[22,86,164,233,284,375], rowHeight=23;
  function trace(p,run,hidden,y,first,count) {
    const total=run.steps.length;
    p.text('Table 1. Transition trace'+(first?' (continued)':''),left,y,14,2);
    if(total) p.text('Steps '+(first+1)+'-'+(first+count)+' of '+total,right,y,11,1,muted,'right');
    y+=10;
    p.rect(left,y,width,25,'EDEBF7');
    ['Step','Input','Class','From','To','Action'].forEach((name,j)=>p.text(name,left+col[j],y+16.5,11.5,2,ink,'center'));
    y+=25;
    if(!total){
      p.text('No transitions. The empty string is rejected at q0.',left+9,y+21,12,1,muted);
      return;
    }
    for(let i=first;i<first+count;i++){
      const s=run.steps[i], last=i===total-1;
      const tone=s.to===M.trap?red:s.to===M.accepting?green:last?red:ink;
      if(last || i%2) p.rect(left,y,width,rowHeight,last?(run.accepted?'EAF7F1':'FCF0F2'):'F7F8FB');
      p.rule(left,y,right,y,line,.45);
      const values=[s.index,inputName(s,hidden),M.classes[s.k].name,'q'+run.aliases.get(s.from),'q'+run.aliases.get(s.to),action(s,run)];
      values.forEach((v,j)=>{
        const glyph=j===1 && !hidden && s.k!==4;
        p.text(v,left+col[j],y+15.5,j===1 && String(v).length>6?10.5:12,glyph?3:j===5 && tone!==ink?2:1,j===5?tone:ink,'center');
      });
      y+=rowHeight;
    }
    p.rule(left,y,right,y);
  }
  function generate(run,{hidden=true,includeGraph=true,includeTrace=true}={}) {
    if(!includeGraph && !includeTrace) throw new Error('Choose a diagram or transition trace.');
    const pages=[],total=run.steps.length;
    let first=0;
    do {
      const p=pageCanvas();
      header(p,run,hidden,first>0);
      const y=first?150:includeGraph?diagram(p,run,hidden):170;
      if(includeTrace){
        const capacity=Math.floor((H-72-y-35)/rowHeight);
        const remaining=total-first;
        let count=Math.min(remaining,capacity);
        // Leave at least four rows on the next page when splitting a table.
        if(remaining>capacity && remaining-capacity<4) count=remaining-4;
        trace(p,run,hidden,y,first,count);
        first+=count;
      }
      pages.push(p);
    } while(includeTrace && first<total);
    pages.forEach((p,i)=>{
      p.rule(left,H-57,right,H-57);
      p.text('Dept. of CSE',left,H-40,10.5,1,muted);
      p.text('2026-2027',W/2,H-40,10.5,1,muted,'center');
      p.text('Page '+(i+1)+' of '+pages.length,right,H-40,10.5,1,muted,'right');
    });
    return serialize(pages);
  }
  if(node) module.exports={generate};
  else root.TracePDF={generate};
})(globalThis);
