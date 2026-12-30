# Security of Wobdoo

## What the attacker is assumed to know

Everything except the result: `wobdoo.js`, the `.tecy`, and the exact recipe and options you used. Knowing the format gives them no extra advantage, because the figures already count on it.

## Where the randomness comes from

Only from `crypto.getRandomValues`, the secure generator of the browser or Node, seeded by the operating system. Without it, Wobdoo stops with an error. `Math.random` is never used.

To choose among *n* options, 16 random bits are drawn. If they fall in the incomplete last block they are discarded and drawn again, so all options are equally likely.

## What `bits()` guarantees

The likeliest result has a chance of at most 2^-bits (min-entropy). Any other result is as hard to guess, or harder.

- **Only polished syllables** (a soft beginning, one vowel and at most n, r, s or l at the end): a text can be cut in only one way. The test proves it for every syllable of that kind that can exist, and for any length, so it holds for any `.tecy`. With `wobdoo.tecy`, that is difficulty 1.
- **Any other list**: one text can come from several draws ("ba" + "nal", "ban" + "al"), and their chances add up. All syllables have 2 or 3 letters, so the length of a word says how many of each it has, and only their order is left to choose:
  - With 2 syllables, at most 2 cuts. All pairs are also checked, one by one.
  - With 3 syllables, at most 3.
- **The split into words** of 2 or 3 syllables is random, but it isn't counted as security: the figure takes the worst split.
- **The rule between syllables** (none starts with the letter the previous one ends with) leaves fewer options after the first. The figure uses the smallest number that can remain.
- **Words** are drawn separately and their limits are always visible, so their bits add up. That is why a separator, or capitals, is required. The separator can only have signs, digits and spaces: a letter or a loose accent could pass for part of a word.

The figures come from the syllables loaded, so each `.tecy` has its own. With the `wobdoo.tecy` that comes here and 10 syllables:

| Difficulty | Syllables | `bits()` guarantees | Real minimum |
|---|---|---|---|
| 1 | 391 | 85.5 | 85.538 |
| 2 | 608 | 86.5 | 86.861 |
| 3 | 945 | 93.0 | 93.263 |
| 4 | 1,469 | 99.4 | 99.610 |
| 5 | 2,284 | 105.8 | 105.818 |

Fewer than 10 syllables are refused, and so is a `.tecy` too small to reach 80 bits with them, so no recipe is below 80. `password()` is "10/3" with capitals and 2 digits: 99 bits.

`node test/wobdoo.test.js` checks all of this. `node test/wobdoo.audit.js` works out the bits again on its own: from Wobdoo it takes only the syllables of each difficulty, it adds up every way to form the same text, and it finds the likeliest text of 2 and of 3 syllables among all that exist. That is the last column of the table.

`test/wobdoo.verify.c` checks the figures again in another language and by brute force: it writes every word of 2 and of 3 syllables. It gives the same five minimums. It belongs to this project too: nobody from outside has audited Wobdoo yet.

It counts on each allowed syllable being equally likely; `test/wobdoo.test.js` checks that with samples. Run both again if a rule changes, and the audit if the `.tecy` does.

## The .tecy

`wobdoo.js` has no syllables inside: they always come from a `.tecy`. It doesn't need to be secret: the attacker is assumed to have it. What counts is how many useful syllables it has.

- Only syllables of 2 or 3 letters are used. That keeps the bound on cuts (2 or 3) true for any list.
- Difficulty 1 takes the easiest syllables, as many as needed for 80 bits with 10 syllables without counting on a single cut, and 5 takes all of them.
- By default only a to z. With `accents`, some sites may refuse the phrase, and some keyboards can't type it. Letters beyond U+FFFF, which JavaScript counts as two, are left out.
- The file is read once. If tecy adds to it later, the next run has another dictionary and other figures. Phrases already made are still good.
- In the terminal, the `.tecy` of the current folder is used before the one next to `wobdoo.js`, and its name is always shown. If a folder has several, `wobdoo.tecy` goes first. `--tecy` chooses another.

`node test/wobdoo.audit.js my.tecy` works out the real bits of any file.

## Aliases are not passwords

`alias()`, level 0 on the page, gives a name of 2 or 3 easy syllables. It can have as little as 14 bits, so it is guessed at once. Use it for user names, never as a secret. It is separate from the difficulties: `generate("10/0")` is refused.

## What the page can do

`index.html`, the page of the site, is the same as `wobdoo.html` below with one difference: it may connect to its own site (`connect-src 'self'`), only to load `wobdoo.tecy`.

`wobdoo.html` carries a Content Security Policy that forbids every connection (`default-src 'none'`) and runs only its own two scripts, recognized by their hash. It has no syllables: you choose the `.tecy`. Script code that someone manages to insert into the text of the page doesn't run. It does not protect against someone who replaces the whole file, against browser extensions, or against a device that is already compromised.

The page remembers the difficulty, never the phrase. The `.tecy` is read inside the page: it isn't sent or stored, so it has to be chosen again after reloading. `node wobdoo.build.js` puts `wobdoo.js` and the hashes into both pages. Run it after changing the code, the page script or the style: the test fails until then.

## What `years()` means

The average time to find the result by trying one by one: 2^(bits−1) guesses at the speed you give, 10^12 per second by default. That speed is an assumption, not a measurement. A slow password hash makes it far lower; more hardware makes it higher.

## What no figure covers

- Choosing the prettiest of several results, or changing it by hand. Use the first one.
- Reusing it on several sites, or having it stolen, seen or copied.
- A site that stores it badly.
- A device or a web page that is already compromised.
