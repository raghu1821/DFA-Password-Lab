// Run with "node test.cjs" from the project folder. No packages required.
const assert = require('node:assert/strict');
const M = require('./dist/dfa.js');
const reference = s => s.length >= 8 && !/[^!-~]/.test(s) &&
  /[A-Z]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s) && /[^A-Za-z0-9]/.test(s);
const witness = new Map([[M.start,'']]);
let checked=0;
function check(s) {
  const r=M.run(s);
  assert.equal(r.accepted,reference(s),JSON.stringify(s));
  assert.equal(r.steps.length,[...s].length);
  assert.equal(r.q,r.path.at(-1));
  assert.ok(r.path.length<=13);
  let last=M.start;
  for(const e of r.steps){
    assert.equal(e.from,last);
    assert.equal(e.to,M.table[last][e.k]);
    last=e.to;
  }
  checked++;
  return r;
}
for(const [sample,expected] of M.examples) assert.equal(check(sample).accepted,expected);
assert.equal(new Set(M.states).size,105);
for(const [q,s] of witness){
  assert.equal(check(s).q,q);
  assert.equal(M.table[q].length,5);
  // Every transition must keep the reachable state set closed.
  for(const [k,c] of M.classes.entries()){
    const dest=M.table[q][k];
    assert.ok(M.states.includes(dest));
    if(!witness.has(dest)) witness.set(dest,s+c.sample);
  }
  for(let n=0;n<128;n++){
    const value=s+String.fromCharCode(n);
    const r=check(value);
    if(q===M.trap || n<33 || n>126) assert.equal(r.q,M.trap);
    else {
      const bits=Number(/[A-Z]/.test(value)) + 2*Number(/[a-z]/.test(value)) +
        4*Number(/[0-9]/.test(value)) + 8*Number(/[^A-Za-z0-9]/.test(value));
      assert.equal(r.q,16*Math.min(8,value.length)+bits);
    }
  }
  for(const bad of ['🙂','é','क','\u00a0','\u200d']) assert.equal(check(s+bad).q,M.trap);
}
assert.equal(witness.size,M.states.length);
assert.deepEqual(M.table[M.trap],[M.trap,M.trap,M.trap,M.trap,M.trap]);
for(const value of ['Ab<12345','Ab>12345','AA&aaaa0','abcde#1G','A#12345a','aaaaaaaaAAA111!!! ',
  'A1#'+ 'a'.repeat(10000),'ab1234#A\t','\nOrbit#42','0#A🙂abcd']) check(value);
console.log('PASS: '+checked+' sample runs. '+witness.size+' reachable states. '+witness.size*M.classes.length+' transitions verified.');

// Test the actual offline PDF streams, including offsets, options and privacy.
const {generate}=require('./dist/pdf.js');
function pdf(input,options){
  const bytes=generate(M.run(input),options);
  const s=Buffer.from(bytes).toString('ascii');
  assert.ok(s.startsWith('%PDF-1.4\n'));
  const start=Number(s.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
  assert.equal(s.slice(start,start+4),'xref');
  const offsets=s.slice(start).split('\n');
  const objects=Number(offsets[1].split(' ')[1])-1;
  for(let id=1;id<=objects;id++){
    const off=Number(offsets[id+2].slice(0,10));
    assert.ok(s.startsWith(id+' 0 obj\n',off));
  }
  for(const [,size,stream] of s.matchAll(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/g)){
    assert.equal(Number(size),stream.length);
  }
  return s;
}
const show={hidden:false};
for(const [input,ok] of M.examples){
  const data=pdf(input,show);
  assert.ok(data.includes(ok?'(ACCEPTED)':'(REJECTED)'));
  assert.ok(data.includes('(Figure 1. DFA path)'));
  assert.ok(data.includes('(Table 1. Transition trace)'));
}
const privateInput='Sky?!9AA';
const secret=pdf(privateInput);
assert.ok(!secret.includes(privateInput));
assert.ok(!secret.includes('(S) Tj') && !secret.includes('(?) Tj'));
assert.equal((secret.match(/\(Hidden\) Tj/g)||[]).length,8);
assert.ok(pdf(privateInput,show).includes(privateInput));
assert.ok(!pdf(privateInput,{includeTrace:false}).includes('Table 1.'));
assert.ok(!pdf(privateInput,{includeGraph:false}).includes('Figure 1.'));
assert.throws(()=>pdf('',{includeGraph:false,includeTrace:false}));
assert.ok(pdf('aB1#()\\/<>%&$',show).includes('aB1#\\(\\)\\\\/<>%&$'));
assert.ok(pdf('abc🙂',show).includes('U+1F642'));
for(const length of [10,12,13,14,15,16,17,18,20,21,22,40,41,42,45,101,500]){
  const data=pdf('Orbit#42'+'x'.repeat(length-8),show);
  let expected=1;
  for(const [,a,b,total] of data.matchAll(/\(Steps (\d+)-(\d+) of (\d+)\)/g)){
    assert.equal(Number(a),expected);
    assert.equal(Number(total),length);
    expected=Number(b)+1;
  }
  assert.equal(expected,length+1);
  assert.equal((data.match(/\(Self-loop\) Tj/g)||[]).length,length-8);
}
console.log('PASS: PDF structure, complete traces, visibility settings and special characters.');
