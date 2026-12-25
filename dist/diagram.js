/* Shared geometry keeps state labels and self-loops consistent in the app and PDF. */
(function(root) {
'use strict';
// A path never goes back to an earlier state. Once length saturates, only
// previously unseen classes can change its mask. Compress consecutive loops.
function makeGraph(result){
  const nodes = result.path.map((q,i)=>({q,i,first:0,last:0}));
  for(const step of result.steps){
    const node = nodes[result.aliases.get(step.to)];
    if(step.from !== step.to) node.first = step.index;
    node.last = step.index;
  }
  return nodes;
}
function geometry(n,compact){
  // The sample path rounds the right-hand bend through a ninth position.
  if(!compact && n <= 9 && n >= 6) {
    const positions = [[87,79],[253,79],[419,79],[585,79],[685,161],[585,243],[419,243],[253,243],[87,243]];
    if(n===6 || n===7) {
      return {w:756,h:322,r:31,pts:[[111,79],[303,79],[495,79],[627,161],[495,243],[303,243],[111,243]],bend:3};
    }
    return {w:756,h:322,r:30,pts:positions,bend:4};
  }
  const cols = compact?3:n>9?5:Math.max(2,Math.min(n,5));
  const rows = Math.ceil(n/cols), w = compact?392:756;
  const gap = compact?109:127, h = compact?Math.max(254,rows*gap+14):Math.max(300,rows*gap+22);
  const xGap = Math.min((w-(compact?122:166))/(cols-1),compact?144:185);
  const pts = Array.from({length:n},(_,i)=>{
    const row = Math.floor(i/cols);
    const col = row%2 ? cols-1-i%cols : i%cols;
    return [n===1?w/2:(w-(cols-1)*xGap)/2+col*xGap, h/2+(row-(rows-1)/2)*gap];
  });
  return {w,h,r:compact?26:29,pts,bend:-1};
}

const diagram={makeGraph,geometry};
if(typeof module==='object' && module.exports) module.exports=diagram;
else root.PathDiagram=diagram;
})(globalThis);
