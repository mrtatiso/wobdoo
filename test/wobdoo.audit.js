/* Auditor for wobdoo.js. Run: node test/wobdoo.audit.js   (it ends with an error if bits() promises too much)

   It audits the .tecy next to wobdoo.js. Another: node test/wobdoo.audit.js my.tecy [another.tecy ...] [--accents]   (several: mixed)

   For wobdoo.verify.c: node test/wobdoo.audit.js --print 3   writes the syllables of a difficulty and what bits() says

   It works out the real bits on its own and compares them with what Wobdoo.bits() says. From Wobdoo it takes only the
   list of syllables: the attacker is assumed to know it, together with the recipe and the rules, which are these:
     - the first syllable of a word is any of the list
     - each of the others is any that doesn't start with the letter the previous one ends with
     - a word has 2 or 3 syllables, and its limits are visible

   Real bits = -log2 of the chance of the likeliest result. If several draws give the same text, their chances add up.

   There are 11 thousand million draws of 3 syllables, so they are not listed one by one. Instead the texts are followed
   letter by letter, keeping all the ways to cut each one at the same time. A beginning is left only when nothing that
   starts with it can beat the likeliest text found so far, so the result is exact and covers every text. */
"use strict";
const Wobdoo = require("../wobdoo.js");
const args = process.argv.slice(2), print = args.includes("--print") ? Number(args.splice(args.indexOf("--print"), 2)[1]) : 0;
const files = args.filter(arg => arg !== "--accents");
const audited = files.length ? Wobdoo.from(files.map(file => require("node:fs").readFileSync(file, "utf8")), { accents: args.includes("--accents") }) : Wobdoo;

if (print) {
  const figures = Array.from({ length: 991 }, (_, i) => `${i + 10} ${audited.bits(`${i + 10}/${print}`)}`);
  require("node:fs").writeSync(1, [...audited.syllables(print), ...figures].join("\n") + "\n");
  process.exit();
}

// how many syllables may follow each final letter
const rules = list => {
  const starts = new Map();
  for (const s of list) starts.set(s[0], (starts.get(s[0]) || 0) + 1);
  return last => list.length - (starts.get(last) || 0);
};

// The likeliest text of `size` syllables. Returns { chance, text }.
const likeliest = (list, size) => {
  const after = rules(list), tree = { next: new Map(), end: false };
  for (const s of list) {
    let node = tree;
    for (const c of s) { if (!node.next.has(c)) node.next.set(c, { next: new Map(), end: false }); node = node.next.get(c); }
    node.end = true;
  }
  const chance = new Map([["", 1 / list.length], ...[...new Set(list.map(s => s.at(-1)))].map(c => [c, 1 / after(c)])]);
  const most = Math.max(...[...chance.values()]);                                     // of any syllable, after any other
  // ends: the most syllables that can finish below this place while reading one text
  const count = node => node.ends = Math.max(0, ...[...node.next.values()].map(child => count(child) + child.end));
  count(tree);
  // The most ways to finish `left` syllables. The last one has no choice: it ends where the text ends.
  const ways = (left, node = tree) => left === 1 ? 1 : node.ends * tree.ends ** (left - 2);
  let best = { chance: 0, text: "" };

  // a way to cut the text so far: syllables finished, place in the tree of the one under way, last letter before it, chance
  const follow = (text, cuts) => {
    const branches = [];
    for (const c of new Set(cuts.flatMap(way => [...way.node.next.keys()]))) {
      const later = [];
      let whole = 0, limit = 0;
      for (const { done, node, last, p } of cuts) {
        const child = node.next.get(c);
        if (!child || node === tree && c === last) continue;
        const ended = p * chance.get(last);
        if (child.next.size) { later.push({ done, node: child, last, p }); limit += ended * most ** (size - done - 1) * ways(size - done, child); }
        if (!child.end) continue;
        if (done + 1 === size) whole += ended;
        else { later.push({ done: done + 1, node: tree, last: c, p: ended }); limit += ended * chance.get(c) * most ** (size - done - 2) * ways(size - done - 1); }
      }
      if (whole > best.chance) best = { chance: whole, text: text + c };
      if (later.length) branches.push({ c, later, limit });
    }
    branches.sort((a, b) => b.limit - a.limit);
    for (const { c, later, limit } of branches) if (limit > best.chance) follow(text + c, later);
  };
  follow("", [{ done: 0, node: tree, last: "", p: 1 }]);
  return best;
};

// The same, the slow way: every draw, one by one. Only for short lists: it checks that likeliest() is right.
const listed = (list, size) => {
  const after = rules(list), texts = new Map();
  const add = (text, left, p) => {
    if (left === 0) { texts.set(text, (texts.get(text) || 0) + p); return; }
    for (const s of list) if (s[0] !== text.at(-1)) add(text + s, left - 1, p / (text ? after(text.at(-1)) : list.length));
  };
  add("", size, 1);
  return Math.max(...[...texts.values()].reduce((top, p) => p > top[0] ? [p] : top, [0]));
};

// Real bits of a whole result: of all the ways to split it into words, the one that gives fewest.
const phrase = (quantity, two, three) => {
  let least = Infinity;
  for (let threes = 0; threes * 3 <= quantity; threes++) {
    const left = quantity - threes * 3;
    if (left % 2 === 0) least = Math.min(least, threes * three + left / 2 * two);
  }
  return least;
};

let wrong = 0;
const check = (ok, message) => { if (!ok) { wrong++; console.error("WRONG  " + message); } };

// 1. the auditor itself, on short lists full of texts with several cuts
const few = letters => Wobdoo.syllables(5).filter(s => [...s].every(c => letters.includes(c)));
for (const list of [["ba", "be", "bi", "bo"], ["ba", "ban", "nal", "al", "an", "ana"], few("anlbi"), few("esrto"), few("aiuhn")]) for (const size of [2, 3]) {
  const fast = likeliest(list, size).chance, slow = listed(list, size);
  check(Math.abs(fast / slow - 1) < 1e-9, `the auditor disagrees with the full list: ${list.length} syllables, words of ${size}`);
}

// 2. what Wobdoo promises, for every difficulty and every quantity
const rows = [];
for (let level = 1; level <= 5; level++) {
  const list = audited.syllables(level), two = likeliest(list, 2), three = likeliest(list, 3);
  const bits = [two, three].map(found => -Math.log2(found.chance));
  for (let quantity = 10; quantity <= 1000; quantity++) {
    const real = phrase(quantity, ...bits), says = audited.bits(quantity + "/" + level);
    check(says <= real + 1e-9, `${quantity}/${level}: bits() says ${says}, the real ones are ${real.toFixed(3)}`);
    if (quantity === 10) rows.push({ level, syllables: list.length, says, real: real.toFixed(3), "word of 2": bits[0].toFixed(4), "word of 3": bits[1].toFixed(4), "likeliest of 3": three.text });
  }
  // each digit is one of 8
  check(audited.bits("10/" + level, { digits: 2 }) <= phrase(10, ...bits) + 6 + 1e-9, `10/${level} with 2 digits`);
}
console.table(rows);
console.log(wrong ? `${wrong} wrong` : "bits() never promises more than there is: 5 difficulties, 10 to 1000 syllables");
process.exitCode = wrong ? 1 : 0;
