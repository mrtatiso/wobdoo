/* WOBDOO · passphrases made of syllables. This file is only the code: the syllables come from a .tecy file.

   A .tecy, as made by tecy (https://github.com/mrtatiso/tecy), has one syllable per line, the most used first. The count
   after the tab is optional and not used, only the order. Only the syllables of 2 or 3 letters are used.

   Node        const Wobdoo = require("./wobdoo.js")       takes the .tecy next to wobdoo.js
               import "./wobdoo.js"                        the same, and leaves Wobdoo ready to use
   Terminal    node wobdoo.js 10/3                         the one of the current folder, or else that one (--help)
                                                           if there are several: wobdoo.tecy, or else the first by name
   Web page    <script src="wobdoo.js"></script>           can't look for files: give it the text, with from()
               const mine = Wobdoo.from(text)              and then mine.generate(), mine.bits()...

   Wobdoo.from([text1, text2])                 several, mixed: all weigh the same, however long each one is
   Wobdoo.from(text, { accents: true })        also syllables with accents, ñ, or other alphabets. Without it, only a to z.

   You ask for quantity/difficulty:
     quantity    how many syllables in total, 10 to 1000. They are split at random into words of 2 or 3.
     difficulty  which syllables are used, 1 to 5. It changes how hard they read, not how long they are:
                 all have 2 or 3 letters, so 10 syllables never pass 30 letters.
                 5 is all of them; 1, the easiest that still give 80 bits with 10 syllables. A .tecy too small for that
                 is refused. SECURITY.md has the figures of the wobdoo.tecy that comes with this file.

   Wobdoo.generate()               the same as "10/3"
   Wobdoo.generate("10/5")         10 syllables, the whole dictionary
   Wobdoo.recipe(128, 3)           like "14/3": the shortest one with at least 128 bits at difficulty 3
   Wobdoo.bits("10/5")             guaranteed bits, worked out from the syllables loaded
   Wobdoo.years("10/5")            average years to guess it, at 1e12 guesses per second. An estimate.
   Wobdoo.password()               "10/3" with capitals and 2 digits
   Wobdoo.alias()                  a name, like "blofrido": one word of 2 or 3 of the 128 easiest syllables.
                                   NOT a password: it can have as little as 14 bits
   Wobdoo.syllables(5)             the syllables of a difficulty

   A second argument changes the look: Wobdoo.generate("10/3", { separator: ".", capital: true, digits: 2 })
   The figures assume that the attacker has the .tecy and knows your recipe. See SECURITY.md.

   MIT License

   Copyright (c) 2026 tat (https://github.com/mrtatiso/wobdoo)

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE. */
(root => {
  "use strict";
  // ---- difficulty ----
  // Each one contains the previous one. First the polished syllables that end in a vowel; then the other polished ones;
  // then the open ones; then the rest. Inside each group, in the order of the .tecy.
  // Polished: a soft beginning, one vowel (or que, qui, gue, gui) and, at most, n, r, s or l at the end.
  // Words made only of them can be cut in only one way. Between two vowels, either all the consonants begin the second
  // syllable, or the first one (n, r, s, l) ends the first. Both at once would need a beginning like "nt" or "sc", and
  // there is none: only "ll", and l-l is forbidden by the rule below. test/wobdoo.test.js proves it.
  // Open: one or two vowels with at most one consonant on each side.
  const POLISHED = /^(?:(?:[bcdfgpt]r|[bcfgp]l|ch|ll|[bcdfghjklmnprstvyz])[aeiou]|[qg]u[ei])[nrsl]?$/;
  const OPEN = /^[^aeiou]?[aeiou]{1,2}[^aeiou]?$/;

  // Inside a word, a syllable never starts with the letter the previous one ends with: ca-llo yes, cal-llo no.
  // next: for each final letter, the syllables that may follow it. fewest: the smallest of those numbers.
  // one: whether every word can be cut in only one way.
  const poolOf = some => {
    const all = Object.freeze(some);
    const next = new Map([...new Set(all.map(s => s.at(-1)))].map(end => [end, all.filter(s => s[0] !== end)]));
    return { all, next, fewest: Math.min(...[...next.values()].map(some => some.length)), one: all.every(s => POLISHED.test(s)) };
  };

  // ---- randomness ----
  // The only source: the system's secure generator.
  const source = root.crypto || (typeof require === "function" ? require("crypto").webcrypto : undefined);
  if (!source || !source.getRandomValues) throw new Error("Wobdoo: there is no secure random generator here (crypto.getRandomValues)");
  const urandom = n => source.getRandomValues(new Uint8Array(n));

  // 0 to n-1, all equally likely: 16 bits, drawn again if they fall in the incomplete last block.
  const below = n => {
    const limit = 65536 - 65536 % n;
    for (;;) {
      const [hi, lo] = urandom(2);
      const x = hi << 8 | lo;
      if (x < limit) return x % n;
    }
  };

  // ---- what was asked for ----
  const fail = message => { throw new RangeError("Wobdoo: " + message); };
  const whole = (name, x, min, max) => Number.isInteger(x) && x >= min && x <= max ? x : fail(`${name} must be a whole number from ${min} to ${max}`);
  const STANDARD = "10/3";
  const LEAST = 10;                                                                   // never below 80 bits
  const LOOK = { separator: "-", capital: false, digits: 0 };

  const read = recipe => {
    const match = /^(\d+)\/(\d+)$/.exec(recipe) || fail('write quantity/difficulty, like "10/3"');
    return { quantity: whole("quantity", Number(match[1]), LEAST, 1000), level: whole("difficulty", Number(match[2]), 1, 5) };
  };
  const style = (options = {}) => {
    for (const key of Object.keys(options)) if (!Object.hasOwn(LOOK, key)) fail(`unknown option "${key}"`);
    const look = { ...LOOK, ...Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) };
    whole("digits", look.digits, 0, 100);
    // Without a visible limit between words, different draws would give the same text.
    // Only what can't be taken for part of a word: a loose accent would join the letter before it.
    if (typeof look.separator !== "string" || !/^[\p{P}\p{S}\p{Nd}\s]*$/u.test(look.separator)) fail("separator can only have signs, digits and spaces");
    if (look.separator === "" && !look.capital) fail("an empty separator needs capital: true");
    return look;
  };

  // ---- generate ----
  // Words of 2 or 3 at random; the last ones are whatever makes the total exact.
  const split = quantity => {
    const sizes = [];
    for (let left = quantity; left > 0; left -= sizes.at(-1)) sizes.push(left <= 3 ? left : left === 4 ? 2 : 2 + below(2));
    return sizes;
  };
  const draw = (size, { all, next }) => {
    let word = all[below(all.length)];
    for (let left = size - 1; left > 0; left--) {
      const some = next.get(word.at(-1));
      word += some[below(some.length)];
    }
    return word;
  };

  // ---- how hard it is to guess ----
  // Bits = -log2 of the chance of the likeliest result.
  //
  // One text can come from several draws, and their chances add up. How many, at most:
  //   all polished         1. See POLISHED.
  //   the others           2 for a word of 2 syllables and 3 for a word of 3. All syllables have 2 or 3 letters, so
  //                        the length of the word says how many have 3, and only their order is left to choose:
  //                        4 letters 2+2; 5 letters 2+3 or 3+2; 6 letters 3+3. With 3 syllables it is the same.
  // Chance of each draw: 1 / all for the first syllable, and at most 1 / fewest for the others.
  // The split into words is not counted: the worst one is taken. So bits() can fall short, never overstate.
  // test/wobdoo.test.js checks all of this, and test/wobdoo.audit.js works out the real bits of any .tecy.
  const total = ({ all, fewest, one }, quantity, digits) => {
    const word = size => Math.log2(all.length) + (size - 1) * Math.log2(fewest) - (one ? 0 : Math.log2(size));   // size: the most cuts
    let least = Infinity;
    for (let threes = quantity % 2; threes * 3 <= quantity; threes += 2) {
      least = Math.min(least, threes * word(3) + (quantity - threes * 3) / 2 * word(2));
    }
    return Math.floor((least + 3 * digits) * 10 + 1e-6) / 10;                          // rounded down to 1 decimal
  };

  // ---- the dictionary ----
  // Only 2 or 3 letters, because the figures rest on it. Only letters with one upper case that comes back to the same
  // letter: otherwise "capital" could make two results equal, or leave no visible limit between words.
  // That also leaves out every letter beyond U+FFFF, so s[0], s.at(-1) and s.length always mean whole letters.
  const FLOOR = 80;                                                                   // bits, with the fewest syllables
  const cased = c => c !== c.toUpperCase() && c.toUpperCase().length === 1 && c.toUpperCase().toLowerCase() === c;
  const useful = (s, accents) => accents ? /^\p{Ll}{2,3}$/u.test(s) && s.length <= 3 && [...s].every(cased) : /^[a-z]{2,3}$/.test(s);
  const parse = (text, accents) => {
    if (typeof text !== "string") fail("a dictionary must be the text of a .tecy file");
    const found = [];
    text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((line, i) => {
      if (line.trim() === "") return;
      const match = /^([^\s\d]+)(?:\t\d+)?$/.exec(line.trim()) || fail(`line ${i + 1} is not from a .tecy: a syllable, a tab and a count`);
      const s = match[1].normalize("NFC").toLowerCase();
      if (useful(s, accents)) found.push(s);
    });
    return found;
  };
  const load = (texts, options = {}) => {
    for (const key of Object.keys(options)) if (key !== "accents") fail(`unknown option "${key}"`);
    const files = [texts].flat().map(text => parse(text, Boolean(options.accents)));
    // mixed by turns: the first of each file, then the second of each...
    const mixed = new Set();
    for (let i = 0; files.some(file => i < file.length); i++) for (const file of files) if (i < file.length) mixed.add(file[i]);
    // the easiest first; accents don't count for the shape
    const shaped = [...mixed].map(s => [s, s.normalize("NFD").replace(/\p{M}/gu, "")]);
    const like = shape => shaped.filter(([, plain]) => shape.test(plain)).map(([s]) => s);
    const soft = like(POLISHED);
    const names = soft.filter(s => !/[nrsl]$/.test(s)).slice(0, 128);
    const order = [...new Set([...soft.filter(s => !/[nrsl]$/.test(s)), ...soft, ...like(OPEN), ...mixed])].slice(0, 65536);   // the most below() can choose from

    // the smallest beginning of the list that reaches FLOOR; from there to all of them, in equal proportions.
    // Here the letter with the most beginnings counts even if no syllable ends with it. That number of free syllables
    // never goes down as the list grows, so every longer list reaches FLOOR too.
    const starts = new Map();
    let least = 0, most = 0, reached = 0;
    while (least < order.length && !(reached >= FLOOR)) {
      const c = order[least++][0];
      starts.set(c, (starts.get(c) || 0) + 1);
      most = Math.max(most, starts.get(c));
      reached = total({ all: { length: least }, fewest: least - most, one: false }, LEAST, 0);
    }
    if (!(reached >= FLOOR)) {
      fail(`this dictionary is too small: ${order.length} useful syllables (2 or 3 letters${options.accents ? "" : ", a to z without accents"}) don't reach ${FLOOR} bits with ${LEAST} syllables. ` +
        `Leave tecy running longer, or mix several${options.accents ? "" : ", or allow accents"}`);
    }
    const sizes = [0, 1, 2, 3, 4].map(i => Math.round(least * (order.length / least) ** (i / 4)));
    return { order, sizes, names };
  };
  const from = (texts, options) => {
    const dictionary = load(texts, options);
    return make(() => dictionary);
  };

  // ---- a Wobdoo with one dictionary ----
  // get: gives it, the first time it is needed
  const make = get => {
    const ready = [];
    const pool = level => {
      const { order, sizes } = get();
      return ready[level] ||= poolOf(order.slice(0, sizes[level - 1]));
    };
    const generate = (recipe = STANDARD, options) => {
      const { quantity, level } = read(recipe), { separator, capital, digits } = style(options);
      const parts = split(quantity).map(size => {
        const word = draw(size, pool(level));
        return capital ? word[0].toUpperCase() + word.slice(1) : word;
      });
      if (digits) parts.push(Array.from({ length: digits }, () => 2 + below(8)).join(""));
      return parts.join(separator);
    };
    const bits = (recipe = STANDARD, options) => {
      const { quantity, level } = read(recipe);
      return total(pool(level), quantity, style(options).digits);
    };
    // On average the right one shows up halfway: 2^(bits - 1) guesses.
    const years = (recipe, options, guessesPerSecond = 1e12) => {
      if (!(guessesPerSecond > 0 && guessesPerSecond < Infinity)) fail("guessesPerSecond must be a number above 0");
      return 2 ** (bits(recipe, options) - 1) / guessesPerSecond / 31557600;
    };
    const recipe = (wanted, level = 3, options) => {
      whole("difficulty", level, 1, 5);
      const { digits } = style(options);
      if (typeof wanted !== "number" || !(wanted > 0)) fail("bits must be a number above 0");
      for (let quantity = LEAST; quantity <= 1000; quantity++) if (total(pool(level), quantity, digits) >= wanted) return quantity + "/" + level;
      return fail("that many bits need more than 1000 syllables");
    };

    // A name, not a secret. It is not a difficulty, so generate(), bits() and recipe() don't know it.
    // The 128 most used of the easiest syllables. They all start with a consonant and end in a vowel, so any may follow
    // any other. With a dictionary that doesn't have so many, difficulty 1.
    const alias = () => {
      const { names } = get();
      return draw(2 + below(2), names.length === 128 ? { all: names, next: { get: () => names } } : pool(1));
    };

    const password = () => generate("10/3", { capital: true, digits: 2 });
    const syllables = level => pool(whole("difficulty", level, 1, 5)).all;
    return Object.freeze({ generate, recipe, bits, years, password, alias, syllables, urandom, from });
  };

  // ---- where the .tecy comes from ----
  // There are no syllables in this file. In Node, those of the .tecy next to it; anywhere else, those given to from().
  const node = typeof module === "object" && module.exports && typeof __dirname === "string";
  const tecys = folder => require("fs").readdirSync(folder, { withFileTypes: true })
    .filter(x => !x.isDirectory() && /\.tecy$/i.test(x.name)).map(x => x.name)
    .sort((a, b) => (b === "wobdoo.tecy") - (a === "wobdoo.tecy") || (a < b ? -1 : 1)).map(name => require("path").join(folder, name));
  let own;
  const beside = () => own ||= (() => {
    const file = node && tecys(__dirname)[0];
    if (!file) fail(`there is no dictionary${node ? ": put a .tecy next to wobdoo.js, or load one" : ". Load a .tecy"} with const mine = Wobdoo.from(text), and use mine.generate()`);
    return load(require("fs").readFileSync(file, "utf8"));
  })();

  const Wobdoo = make(beside);

  root.Wobdoo = Wobdoo;
  if (node) {
    module.exports = Wobdoo;
    if (require.main === module) terminal();
  }

  function terminal() {
    const help = `node wobdoo.js [quantity/difficulty] [options]
  10/5               10 syllables in total, difficulty 5 of 5 (10/3)
  --bits 128/3       instead: at least 128 bits at difficulty 3
  --alias            instead: a name for a user, not a password
  --separator .      between words (-)
  --capital          first letters in upper case
  --digits 2         digits at the end (0)
  --count 5          how many to generate (1)
  --tecy my.tecy     the dictionary to use. Several times: mixed
  --mix              all the .tecy nearby, mixed
  --accents          also the syllables with accents or from other alphabets
  --info             also show the recipe, the guaranteed bits and the time to guess it

  Without --tecy or --mix: the .tecy of this folder or, if there is none, the one next to wobdoo.js.
  If there are several, only wobdoo.tecy or, without it, the first by name. The one used is always shown.`;
    const choose = v => {
      if (v.tecy && v.mix) fail("only one: --tecy or --mix");
      const here = v.tecy ? [] : tecys(process.cwd()), near = here.length || v.tecy ? here : tecys(__dirname);
      const files = v.tecy ?? (v.mix ? near : near.slice(0, 1));
      if (!files.length) fail("there is no .tecy in this folder or next to wobdoo.js. Choose one with --tecy");
      const names = files.map(file => require("path").relative("", file)).join(" + ");
      let chosen;
      try { chosen = from(files.map(file => require("fs").readFileSync(file, "utf8")), { accents: v.accents }); }
      catch (error) { throw new Error(`${names}: ${error.message}${v.tecy ? "" : "\nChoose another with --tecy"}`); }
      const others = v.tecy ? 0 : near.length - files.length;
      console.error(`dictionary: ${names}, ${chosen.syllables(5).length} syllables${others ? ` (${others} more .tecy nearby: choose with --tecy, or --mix them)` : ""}`);
      return chosen;
    };
    try {
      const { values: v, positionals } = require("util").parseArgs({ allowPositionals: true, options: {
        bits: { type: "string" }, separator: { type: "string" }, capital: { type: "boolean" }, digits: { type: "string" },
        count: { type: "string" }, info: { type: "boolean" }, alias: { type: "boolean" }, help: { type: "boolean" },
        tecy: { type: "string", multiple: true }, mix: { type: "boolean" }, accents: { type: "boolean" } } });
      if (v.help) return console.log(help);
      if (positionals.length > 1 || positionals.length && v.bits !== undefined) fail("only one: quantity/difficulty or --bits");
      if (v.alias && Object.keys(v).some(key => !["alias", "count", "tecy", "mix", "accents"].includes(key)) || v.alias && positionals.length) fail("--alias only goes with --count and the dictionary");
      const options = { separator: v.separator, capital: v.capital, digits: v.digits === undefined ? undefined : v.digits.trim() ? Number(v.digits) : NaN };
      const { generate, bits, years, recipe, alias } = choose(v);
      let asked = positionals[0] ?? STANDARD;
      if (v.bits !== undefined) {
        const match = /^(\d+)(?:\/(\d+))?$/.exec(v.bits) || fail("--bits: write 128 or 128/3");
        asked = recipe(Number(match[1]), Number(match[2] ?? 3), options);
      }
      const count = whole("count", v.count === undefined ? 1 : Number(v.count), 1, 10000);
      for (let i = 0; i < count; i++) console.log(v.alias ? alias() : generate(asked, options));
      if (v.info) console.error(`${asked}: ${bits(asked, options)} bits guaranteed, about ${years(asked, options).toPrecision(2)} years to guess at 1e12 guesses per second`);
    } catch (error) {
      console.error(error.message + "\n\n" + help);
      process.exitCode = 1;
    }
  }
})(globalThis);
