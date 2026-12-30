/* Tests for wobdoo.js. Run: node test/wobdoo.test.js   (a few seconds: it goes through all 5 million pairs)
   They work with the .tecy next to wobdoo.js, whatever it is. The first one compares it with the table of SECURITY.md:
   if you change the dictionary, node test/wobdoo.audit.js gives the new table.
   The last two check the pages and the hashes of README.md. */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..");
const vm = require("node:vm");
const Wobdoo = require("../wobdoo.js");
const { createHash } = require("node:crypto");
const LEVELS = [1, 2, 3, 4, 5];
const tecy = list => list.map((s, i) => `${s}\t${list.length - i}\n`).join("");
const code = readFileSync(require.resolve("../wobdoo.js"), "utf8");
// Every polished syllable that can exist, by the rule written in wobdoo.js, and a Wobdoo with only those.
const POLISHED = new RegExp(/const POLISHED = \/(.+)\/;/.exec(code)[1]);
const polished = (() => {
  const az = [..."abcdefghijklmnopqrstuvwxyz"], pairs = az.flatMap(a => az.map(b => a + b));
  return [...pairs, ...pairs.flatMap(ab => az.map(c => ab + c))].filter(s => POLISHED.test(s));
})();
const Soft = Wobdoo.from(tecy(polished));
// cuts a word of polished syllables back into them
const CUT = /(?:[qg]u(?=[ei])|[^aeiou-]+)[aeiou](?:[nrs](?![aeiou])|l(?![aeioul]))?/g;

// The real chance of drawing a word of exactly n syllables: every allowed cut adds its own.
const open = (level, book = Wobdoo) => {
  const list = book.syllables(level), set = new Set(list), first = new Map();
  for (const s of list) first.set(s[0], (first.get(s[0]) || 0) + 1);
  const chance = (text, n, last) => {
    if (n === 0) return text === "" ? 1 : 0;
    if (text === "" || text[0] === last) return 0;
    let total = 0;
    for (let i = 1; i <= text.length; i++) if (set.has(text.slice(0, i))) total += chance(text.slice(i), n - 1, text[i - 1]);
    return total / (list.length - (first.get(last) || 0));
  };
  return { list, set, first, chance };
};
const fair = (counts, expected, name) => {                                            // chi-square, 7 standard deviations
  const chi = counts.reduce((sum, n, i) => sum + (n - expected[i]) ** 2 / expected[i], 0), free = counts.length - 1;
  assert.ok(Math.abs(chi - free) < 7 * Math.sqrt(2 * free), `${name}: ${chi}`);
};

test("the figures written in SECURITY.md are those of this dictionary", () => {
  const rows = [...readFileSync(path.join(ROOT, "SECURITY.md"), "utf8").matchAll(/^\| (\d) \| ([\d,]+) \| ([\d.]+) \|/gm)];
  assert.deepEqual(rows.map(row => [Number(row[1]), Number(row[2].replace(",", "")), Number(row[3])]),
    LEVELS.map(level => [level, Wobdoo.syllables(level).length, Wobdoo.bits("10/" + level)]));
});

test("difficulties: no repeats, each one contains the previous one", () => {
  for (const level of LEVELS) {
    const list = Wobdoo.syllables(level);
    assert.equal(new Set(list).size, list.length);
    assert.ok(list.every(s => /^[a-z]{2,3}$/.test(s)));
    if (level > 1) assert.deepEqual(list.slice(0, Wobdoo.syllables(level - 1).length), Wobdoo.syllables(level - 1));
  }
});

test("polished syllables: only one cut, for texts of any length", () => {
  // Look for a text with two cuts: follow both at once, keeping only what one is ahead of the other and the last
  // letter of the one behind. There are few such situations, so all of them can be visited.
  // All the polished syllables there can be are here, so it also holds for any dictionary that has only some of them.
  const list = polished, seen = new Set(), pending = [];
  const visit = (ahead, last) => { const key = ahead + " " + last; if (!seen.has(key)) { seen.add(key); pending.push([ahead, last]); } };
  for (const a of list) for (const b of list) if (a !== b && b.startsWith(a)) visit(b.slice(a.length), a.at(-1));
  while (pending.length) {
    const [ahead, last] = pending.pop();
    for (const s of list) {
      if (s[0] === last) continue;
      assert.notEqual(s, ahead, "two cuts");
      if (ahead.startsWith(s)) visit(ahead.slice(s.length), s.at(-1));
      else if (s.startsWith(ahead)) visit(s.slice(ahead.length), ahead.at(-1));
    }
  }
  assert.ok(list.length > 500 && seen.size > 0);
});

// what bits() promises for a word, worked out here on its own
const promised = (level, size) => {
  const { list, first } = open(level), fewest = list.length - Math.max(...list.map(s => first.get(s.at(-1)) || 0));
  return Math.log2(list.length) + (size - 1) * Math.log2(fewest) - (list.every(s => POLISHED.test(s)) ? 0 : Math.log2(size));
};

test("every word of 2 syllables, one by one: at most 2 cuts, and the promise holds for all of them", () => {
  for (const level of LEVELS) {
    const { list, set, first } = open(level);
    const each = new Map(list.map(s => [s.at(-1), 1 / list.length / (list.length - (first.get(s.at(-1)) || 0))]));
    let most = 0, likeliest = 0;
    for (const a of list) for (const b of list) {
      if (a.at(-1) === b[0]) continue;
      const text = a + b;
      let ways = 0, real = 0;
      for (let i = 1; i < text.length; i++) {
        if (text[i - 1] !== text[i] && set.has(text.slice(0, i)) && set.has(text.slice(i))) { ways++; real += each.get(text[i - 1]); }
      }
      if (ways > most) most = ways;
      if (real > likeliest) likeliest = real;
    }
    assert.ok(most <= 2);
    assert.ok(-Math.log2(likeliest) >= promised(level, 2));
  }
});

test("a word of 3 syllables has at most 3 cuts: only the order of the lengths 2 and 3 is left to choose", () => {
  const ways = new Map();
  for (const a of [2, 3]) for (const b of [2, 3]) for (const c of [2, 3]) ways.set(a + b + c, (ways.get(a + b + c) || 0) + 1);
  assert.equal(Math.max(...ways.values()), 3);
});

test("at least 80 bits at every difficulty, and 10 syllables never pass 30 letters", () => {
  for (const level of LEVELS) assert.ok(Wobdoo.bits("10/" + level) >= 80);
  for (const level of LEVELS) for (let i = 0; i < 2000; i++) {
    const letters = Wobdoo.generate("10/" + level).replaceAll("-", "").length;
    assert.ok(letters >= 20 && letters <= 30);
  }
});

test("bits() never overstates, and no syllable starts with the letter the previous one ends with", () => {
  for (const level of LEVELS) {
    const { chance } = open(level), least = { 2: promised(level, 2), 3: promised(level, 3) };
    for (let i = 0; i < 2000; i++) {
      let whole = new Map([[0, 1]]);                                                   // syllables so far: likeliest way
      for (const word of Wobdoo.generate("12/" + level).split("-")) {
        const real = { 2: chance(word, 2), 3: chance(word, 3) };
        assert.ok(real[2] + real[3] > 0, word);                                        // 0 = no allowed way to get it
        for (const size of [2, 3]) assert.ok(-Math.log2(real[size]) + 1e-9 >= least[size], word);
        const longer = new Map();
        for (const [n, p] of whole) for (const size of [2, 3]) longer.set(n + size, Math.max(longer.get(n + size) || 0, p * real[size]));
        whole = longer;
      }
      // whole results: the likeliest way to split them that adds up to 12 is worse than promised
      assert.ok(-Math.log2(whole.get(12)) >= Wobdoo.bits("12/" + level));
    }
  }
});

test("more quantity always gives more bits", () => {
  for (let quantity = 11; quantity <= 200; quantity++) for (const level of LEVELS) {
    assert.ok(Wobdoo.bits(quantity + "/" + level) > Wobdoo.bits(quantity - 1 + "/" + level), quantity + "/" + level);
  }
});

test("the quantity is exact, in words of 2 or 3", () => {
  for (const level of [1, 2]) for (const quantity of [10, 11, 12, 13, 50, 1000]) for (let i = 0; i < 20; i++) {
    const sizes = Soft.generate(quantity + "/" + level).split("-").map(word => word.match(CUT).length);
    assert.equal(sizes.reduce((a, b) => a + b), quantity);
    assert.ok(sizes.every(size => size === 2 || size === 3));
  }
});

test("syllables come out equally often", () => {
  // the first of each word: the others depend on the one before
  for (const level of [1, 2]) {
    const list = Soft.syllables(level), seen = new Map(list.map(s => [s, 0]));
    let words = 0;
    for (let i = 0; i < 100; i++) for (const word of Soft.generate("1000/" + level).split("-")) { words++; const s = word.match(CUT)[0]; seen.set(s, seen.get(s) + 1); }
    fair([...seen.values()], list.map(() => words / list.length), "difficulty " + level);
  }
  // with other syllables a word can't always be cut back, so its first letter is counted instead
  const { list, first } = open(5), letters = [...first.keys()].filter(c => first.get(c) >= 20), seen = new Map();
  let words = 0;
  for (let i = 0; i < 100; i++) for (const word of Wobdoo.generate("1000/5").split("-")) { words++; seen.set(word[0], (seen.get(word[0]) || 0) + 1); }
  fair(letters.map(c => seen.get(c)), letters.map(c => words * first.get(c) / list.length), "difficulty 5");
});

test("look: separator, capitals and digits", () => {
  assert.match(Wobdoo.password(), /^([A-Z][a-z]+-){4,5}[2-9]{2}$/);
  assert.ok(Math.abs(Wobdoo.bits("10/3", { digits: 2 }) - Wobdoo.bits("10/3") - 6) < 0.11);
  for (const digits of [1, 2, 100]) assert.match(Wobdoo.generate("10/1", { digits }), new RegExp(`^([a-z]+-)+[2-9]{${digits}}$`));
  for (const separator of [".", " ", "_", "::", "·", "\n", "1", "\u{1F642}"]) assert.match(Wobdoo.generate("10/1", { separator }).split(separator).join("-"), /^([a-z]{4,9}-){3,4}[a-z]{4,9}$/);
  assert.match(Wobdoo.generate("10/1", { separator: "", capital: true }), /^([A-Z][a-z]+){4,5}$/);
});

test("alias(): one easy word of 2 or 3 syllables, and difficulty 0 is not a recipe", () => {
  const easy = Wobdoo.syllables(1).slice(0, 128), set = new Set(easy), seen = new Set(), sizes = { 2: 0, 3: 0 };
  assert.ok(easy.every(s => POLISHED.test(s) && /[aeiou]$/.test(s)));
  for (let i = 0; i < 20000; i++) {
    const parts = Wobdoo.alias().match(CUT);
    assert.ok(parts.every(s => set.has(s)));
    sizes[parts.length]++;
    for (const s of parts) seen.add(s);
  }
  assert.equal(sizes[2] + sizes[3], 20000);
  fair([sizes[2], sizes[3]], [10000, 10000], "2 or 3");
  assert.equal(seen.size, 128);
  for (const wrong of ["10/0", "2/0"]) assert.throws(() => Wobdoo.generate(wrong), /Wobdoo/);
});

test("recipe() gives the shortest one that is enough", () => {
  for (const level of LEVELS) for (const wanted of [20, 70, 100, 128, 256]) {
    const found = Wobdoo.recipe(wanted, level), quantity = Number(found.split("/")[0]);
    assert.ok(Wobdoo.bits(found) >= wanted);
    if (quantity > 10) assert.ok(Wobdoo.bits(quantity - 1 + "/" + level) < wanted);
  }
});

test("as a web page script: works with the text of a .tecy, without one it says so, and it needs a secure generator", () => {
  const page = vm.createContext({ crypto: globalThis.crypto || require("node:crypto").webcrypto, text: tecy(polished) });
  vm.runInContext(code, page);
  assert.equal(vm.runInContext('Wobdoo.from(text).generate("20/1")', page).match(CUT).length, 20);
  for (const use of ["generate()", 'bits("10/3")', "alias()", "password()", "syllables(1)", "recipe(100)"]) {
    assert.throws(() => vm.runInContext("Wobdoo." + use, page), /there is no dictionary.*Wobdoo\.from/, use);
  }
  assert.throws(() => vm.runInContext(code, vm.createContext({})), /no secure random generator/);
});

test("wobdoo.js alone, without a .tecy, says so", () => {
  const { mkdtempSync, copyFileSync } = require("node:fs"), path = require("node:path"), { spawnSync } = require("node:child_process");
  const folder = mkdtempSync(path.join(require("node:os").tmpdir(), "wobdoo-"));
  copyFileSync(require.resolve("../wobdoo.js"), path.join(folder, "wobdoo.js"));
  const alone = require(path.join(folder, "wobdoo.js"));
  assert.throws(() => alone.generate(), /there is no dictionary: put a \.tecy next to wobdoo\.js/);
  assert.equal(typeof alone.from(tecy(polished)).generate(), "string");
  const run = spawnSync(process.execPath, ["wobdoo.js"], { cwd: folder, encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /there is no \.tecy/);
});

test("what is wrong or would weaken the result is refused", () => {
  for (const wrong of ["", "12", "1/5", "0/1", "2/5", "9/5", "1001/1", "12/0", "12/6", "12/10", "12/1.5", "-12/1", "a/b", 12, null, {}]) {
    assert.throws(() => Wobdoo.generate(wrong), /Wobdoo/, String(wrong));
  }
  for (const wrong of [{ separator: "" }, { separator: "a" }, { separator: "\u0301" }, { separator: "-\u0327" }, { separator: "\u200b" }, { separator: 1 }, { digits: -1 }, { digits: "2" }, { words: 3 }]) {
    assert.throws(() => Wobdoo.generate("12/1", wrong), /Wobdoo/);
  }
  assert.throws(() => Wobdoo.recipe(1e6, 1), /Wobdoo/);
  assert.throws(() => Wobdoo.recipe(NaN, 1), /Wobdoo/);
});

// ---- .tecy dictionaries ----
const ALL = Wobdoo.syllables(5);

test("from(): only useful syllables, easiest first, and the difficulties of any size reach 80 bits", () => {
  for (const size of [450, 700, 1200, ALL.length]) {
    const mine = Wobdoo.from(tecy(ALL.slice(0, size)));
    assert.equal(mine.syllables(5).length, size);
    for (const level of LEVELS) {
      assert.ok(mine.bits("10/" + level) >= 80, size + "/" + level);
      if (level > 1) assert.deepEqual(mine.syllables(level).slice(0, mine.syllables(level - 1).length), mine.syllables(level - 1));
      assert.match(mine.generate("10/" + level), /^([a-z]{4,9}-){3,4}[a-z]{4,9}$/);
    }
    assert.match(mine.alias(), /^[a-z]{4,9}$/);
  }
  const odd = "\uFEFF" + tecy(ALL).replaceAll("\n", "\r\n") + "\nñu\t9\na\t5\nción\t5\nBA\nx̣a\t3\n";
  assert.deepEqual(new Set(Wobdoo.from(odd).syllables(5)), new Set(ALL));
  assert.ok(Wobdoo.from(odd, { accents: true }).syllables(5).includes("ñu"));
});

test("from(): bits() never overstates with a hostile dictionary", () => {
  // most start with the same letter, and texts can be cut in several ways
  const az = [..."abcdefghijklmnopqrstuvwxyz"], list = [];
  for (const x of az) for (const y of az) { list.push("a" + x + y); if (x < "n") list.push(x + y); }
  const mine = Wobdoo.from(tecy(list));
  for (const level of LEVELS) {
    const all = mine.syllables(level), set = new Set(all), first = new Map();
    for (const s of all) first.set(s[0], (first.get(s[0]) || 0) + 1);
    const seen = new Map();
    for (const a of all) for (const b of all) if (a.at(-1) !== b[0]) seen.set(a + b, (seen.get(a + b) || 0) + 1 / all.length / (all.length - (first.get(a.at(-1)) || 0)));
    let top = 0;
    for (const p of seen.values()) if (p > top) top = p;
    assert.ok(mine.bits("10/" + level) <= -5 * Math.log2(top) + 1e-9, "level " + level);
    assert.ok(mine.bits("10/" + level) >= 80);
  }
});

test("from(): several are mixed by turns, whatever their counts", () => {
  const a = ALL.filter((_, i) => i % 2), b = ALL.filter((_, i) => i % 2 === 0);
  assert.deepEqual(new Set(Wobdoo.from([tecy(a), tecy(b)]).syllables(5)), new Set(ALL));
  assert.deepEqual(Wobdoo.from([tecy(a), tecy(a)]).syllables(5), Wobdoo.from(tecy(a)).syllables(5));
});

test("from(): other alphabets, and letters whose capital is ambiguous are left out", () => {
  const cyr = [..."бвгдзклмнпрст"].flatMap(x => [..."аеиоу"].flatMap(y => [x + y, ...[..."бвгдзклмнпрст"].map(z => x + y + z)]));
  assert.throws(() => Wobdoo.from(tecy(cyr)), /too small: 0 /);
  const mine = Wobdoo.from(tecy([...cyr, "ßa", "ıb"]), { accents: true });
  assert.ok(!mine.syllables(5).some(s => /[ßı]/.test(s)));
  assert.match(mine.generate("10/5", { separator: "", capital: true }), /^(\p{Lu}\p{Ll}+){4,5}$/u);
});

test("from(): letters beyond U+FFFF, which take two UTF-16 units, are left out", () => {
  const deseret = Array.from({ length: 40 }, (_, i) => String.fromCodePoint(0x10428 + i));     // they do have capitals
  const odd = deseret.flatMap(x => deseret.flatMap(y => [x + y, x + "a", "a" + y, "ba" + x]));
  assert.throws(() => Wobdoo.from(tecy(odd), { accents: true }), /too small: 0 /);
  const mine = Wobdoo.from(tecy([...odd, ...ALL]), { accents: true });
  assert.deepEqual(new Set(mine.syllables(5)), new Set(ALL));
  // of all the letters there are, only those of one unit pass
  const found = [];
  for (let c = 0x10000; c <= 0x10FFFF; c++) {
    const letter = String.fromCodePoint(c);
    if (/\p{Ll}/u.test(letter)) found.push("a" + letter);
  }
  assert.ok(found.length > 100);
  assert.throws(() => Wobdoo.from(tecy(found), { accents: true }), /too small: 0 /);
});

test("from(): what is too small or not a .tecy is refused", () => {
  assert.throws(() => Wobdoo.from(tecy(ALL.slice(0, 200))), /too small: 200 /);
  assert.throws(() => Wobdoo.from(tecy(ALL.filter(s => s[0] === "a"))), /too small/);
  for (const wrong of ["", [], ["\n"]]) assert.throws(() => Wobdoo.from(wrong), /too small: 0 /);
  assert.throws(() => Wobdoo.from("de\t5\nhello there world"), /line 2 /);
  assert.throws(() => Wobdoo.from("<html>\n<body class=x>"), /Wobdoo/);
  for (const wrong of [undefined, null, 5, {}]) assert.throws(() => Wobdoo.from(wrong), /Wobdoo/);
  assert.throws(() => Wobdoo.from("de", { accent: true }), /unknown option/);
});

test("terminal: a .tecy nearby is used and named; several, only the first unless --mix", () => {
  const { mkdtempSync, writeFileSync } = require("node:fs"), path = require("node:path");
  const { spawnSync } = require("node:child_process");
  const folder = mkdtempSync(path.join(require("node:os").tmpdir(), "wobdoo-"));
  const run = (...args) => spawnSync(process.execPath, [require.resolve("../wobdoo.js"), ...args], { cwd: folder, encoding: "utf8" });
  writeFileSync(path.join(folder, "b.tecy"), tecy(ALL.slice(0, 900)));
  assert.match(run().stderr, /^dictionary: b\.tecy, 900 syllables\n$/);
  writeFileSync(path.join(folder, "a.tecy"), tecy(ALL.slice(900)));
  assert.match(run().stderr, new RegExp(`^dictionary: a\\.tecy, ${ALL.length - 900} syllables \\(1 more`));
  writeFileSync(path.join(folder, "wobdoo.tecy"), tecy(ALL.slice(0, 1000)));                // the published one goes first
  assert.match(run().stderr, /^dictionary: wobdoo\.tecy, 1000 syllables \(2 more/);
  require("node:fs").rmSync(path.join(folder, "wobdoo.tecy"));
  assert.match(run("--mix").stderr, new RegExp(`^dictionary: a\\.tecy \\+ b\\.tecy, ${ALL.length} syllables\n$`));
  assert.match(run("--tecy", "b.tecy", "--alias").stdout, /^[a-z]{4,9}\n$/);
  writeFileSync(path.join(folder, "a.tecy"), "de\t5\n");
  const small = run();
  assert.equal(small.status, 1);
  assert.equal(small.stdout, "");
  assert.match(small.stderr, /a\.tecy: .*too small/);
});

test("terminal: an option left empty is an error, not a 0", () => {
  const { spawnSync } = require("node:child_process");
  const run = (...args) => spawnSync(process.execPath, [require.resolve("../wobdoo.js"), ...args], { cwd: ROOT, encoding: "utf8" });
  for (const name of ["digits", "count"]) for (const empty of ["", " "]) {
    const wrong = run("--" + name, empty);
    assert.equal(wrong.status, 1);
    assert.equal(wrong.stdout, "");
    assert.match(wrong.stderr, new RegExp(`${name} must be a whole number`));
  }
  assert.match(run("--digits", "0").stdout, /^[a-z]+(-[a-z]+)+\n$/);
  assert.match(run("--digits", "2").stdout, /^([a-z]+-)+[2-9]{2}\n$/);
});

const page = path.join(ROOT, "wobdoo.html");
test("the page: the same library, no syllables, and a policy that runs only what is in it and connects to nothing", () => {
  const html = readFileSync(page, "utf8"), policy = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const inside = tag => [...html.matchAll(new RegExp(`<${tag}>(.*?)</${tag}>`, "gs"))].map(match => match[1]);
  const hash = text => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;
  assert.ok(inside("script")[0].trim() === code.trim().replaceAll("</script>", "<\\/script>"), "out of date: run node wobdoo.build.js");
  assert.equal([...html.matchAll(/<script/g)].length, 2 + [...code.matchAll(/<script/g)].length);    // nothing but the library and the page
  assert.equal(policy, `default-src 'none'; script-src ${inside("script").map(hash).join(" ")}; style-src ${inside("style").map(hash).join(" ")}; base-uri 'none'; form-action 'none'`);
});

test("both pages and the sha256 of README.md are what wobdoo.build.js makes", () => {
  const { mkdtempSync, copyFileSync } = require("node:fs"), { execFileSync } = require("node:child_process");
  const folder = mkdtempSync(path.join(require("node:os").tmpdir(), "wobdoo-"));
  for (const name of ["wobdoo.js", "wobdoo.tecy", "wobdoo.html", "index.html", "README.md", "wobdoo.build.js"]) copyFileSync(path.join(ROOT, name), path.join(folder, name));
  execFileSync(process.execPath, [path.join(folder, "wobdoo.build.js")]);
  for (const name of ["wobdoo.html", "index.html", "README.md"]) {
    assert.ok(readFileSync(path.join(folder, name)).equals(readFileSync(path.join(ROOT, name))), name + " is out of date: run node wobdoo.build.js");
  }
  const site = readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(site, /content="default-src 'none'; [^"]*connect-src 'self'; /);                       // only its own site
});
