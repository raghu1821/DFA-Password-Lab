/* The classifier and the DFA are independent of the interface. */
(function (root) {
  'use strict';
  const MIN = 8;
  const classes = [
    {name: 'Uppercase', bit: 1, sample: 'A', range: 'A–Z'},
    {name: 'Lowercase', bit: 2, sample: 'a', range: 'a–z'},
    {name: 'Digit', bit: 4, sample: '0', range: '0–9'},
    {name: 'Symbol', bit: 8, sample: '#', range: 'ASCII punctuation'},
    {name: 'Other', bit: 0, sample: ' ', range: 'All other characters'}
  ];
  const start = 0, accepting = MIN * 16 + 15, trap = accepting + 1;
  function classify(c) {
    const n = c.codePointAt(0);
    if (n >= 65 && n <= 90) return 0;
    if (n >= 97 && n <= 122) return 1;
    if (n >= 48 && n <= 57) return 2;
    return n >= 33 && n <= 126 ? 3 : 4;
  }
  // A state is encoded by 16 × capped length + the four class bits.
  function transition(q, category) {
    if (q === trap || category === 4) return trap;
    const length = Math.min(MIN, Math.floor(q / 16) + 1);
    return 16 * length + ((q & 15) | classes[category].bit);
  }
  // Expand the reachable states and build the complete transition table once.
  const states = [start], known = new Set(states), table = {};
  for (const q of states) {
    table[q] = classes.map((_, k) => {
      const next = transition(q, k);
      if (!known.has(next)) { states.push(next); known.add(next); }
      return next;
    });
  }
  function run(text) {
    const steps = [], path = [start], aliases = new Map([[start, 0]]);
    let q = start, firstInvalid = 0;
    for (const char of text) {
      const k = classify(char), next = table[q][k];
      if (!aliases.has(next)) {
        aliases.set(next, path.length);
        path.push(next);
      }
      if (next === trap && !firstInvalid) firstInvalid = steps.length + 1;
      steps.push({char, k, from: q, to: next, index: steps.length + 1});
      q = next;
    }
    const lastValid = firstInvalid ? steps[firstInvalid - 1].from : q;
    return {steps, path, aliases, q, firstInvalid, accepted: q === accepting,
      mask: lastValid & 15, count: Math.floor(lastValid / 16)};
  }
  const examples = [
    ['Orbit#42', true, 'Meets all five rules'],
    ['orbit#42', false, 'Missing uppercase'],
    ['ORBIT#42', false, 'Missing lowercase'],
    ['Orbit#Go', false, 'Missing digit'],
    ['Orbit425', false, 'Missing symbol'],
    ['Go#4', false, 'Too short'],
    ['Orb it#42', false, 'Contains a space'],
    ['Orbit#4200', true, 'Loops after acceptance'],
    ['aaaaaaaaA1!', true, 'Required classes arrive late'],
    ['Orbit#42é', false, 'Non-ASCII character'],
    ['', false, 'Empty input']
  ];
  const machine = {MIN, classes, start, accepting, trap, states, table, classify, run, examples};
  if (typeof module === 'object' && module.exports) module.exports = machine;
  else root.DFA = machine;
})(globalThis);
