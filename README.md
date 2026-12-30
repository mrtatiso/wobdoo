<img width="1200" height="400" alt="wobdoo" src="https://github.com/user-attachments/assets/7be0b66a-df9c-4504-b626-49267f5dc510" />

# Wobdoo

Strong passphrases made of short syllables, easy to say and to type. No dependencies.

```
$ node wobdoo.js --info
dictionary: wobdoo.tecy, 2284 syllables
revhor-ruyenmex-yalrem-chivinmod
10/3: 93 bits guaranteed, about 1.6e+8 years to guess at 1e12 guesses per second
```

Ten syllables, always 30 letters or fewer. Every recipe gives at least 80 bits, and `bits()` never promises more than there is: [SECURITY.md](SECURITY.md) explains why, and the audit checks it.

Difficulty goes from 1 to 5. The low ones are the easiest to say. Higher ones give more bits with the same ten syllables, but they use more of the dictionary, and at 5, which uses all of it, some words are hard to pronounce.

## Use it

**In the browser.** Open <https://mrtatiso.github.io/wobdoo/>. To use it offline, download `wobdoo.html` and `wobdoo.tecy`, open the page and choose the `.tecy` in it. It works offline and connects to nothing.

**In the terminal.** With Node 20 or later:

```
node wobdoo.js 10/5              10 syllables, difficulty 5 of 5
node wobdoo.js --bits 128        at least 128 bits
node wobdoo.js --alias           a user name, not a password
node wobdoo.js --help            everything else
```

**In your app.**

```js
const Wobdoo = require("./wobdoo.js");      // Node: takes the wobdoo.tecy next to it
Wobdoo.generate("10/3");
Wobdoo.bits("10/3");
```

A web page can't look for files, so give it the text of the dictionary:

```js
const mine = Wobdoo.from(await (await fetch("wobdoo.tecy")).text());
mine.generate("10/3");
```

The top of `wobdoo.js` lists all the functions.

## Your own dictionary

The syllables are not in the code: they come from a `.tecy` file, one syllable per line, the most used first. [tecy](https://github.com/mrtatiso/tecy) makes them from Wikipedia, or you can write your own.

`wobdoo.tecy` is a fixed copy, so its figures don't change. The table that keeps growing is [scrap.tecy](https://github.com/mrtatiso/tecy/blob/main/scrap.tecy), in the tecy repository: download it to use the latest one.

```
node wobdoo.js --tecy my.tecy
node wobdoo.js --tecy my.tecy --tecy another.tecy      mixed
node wobdoo.js --tecy my.tecy --accents                also accents, ñ and other alphabets
node test/wobdoo.audit.js my.tecy                      its real bits
```

The figures come from the file you load, and one too small to be safe is refused.

## Files

| file | |
|---|---|
| `wobdoo.js` | the code |
| `wobdoo.tecy` | the dictionary: a fixed copy of the table of tecy, the one audited here |
| `wobdoo.html` | the page, with the code inside; you give it the `.tecy` |
| `index.html` | the same page for the site: it loads `wobdoo.tecy` by itself |
| `wobdoo.build.js` | updates both pages and the hashes below: run it after any change |
| `test/` | tests and audits |

## To publish another dictionary

1. Replace `wobdoo.tecy`.
2. `node test/wobdoo.audit.js`, and copy its figures to the table of `SECURITY.md`.
3. `node wobdoo.build.js`
4. `node test/wobdoo.test.js`

Phrases already made are still good.

## Test

```
node test/wobdoo.test.js         tests
node test/wobdoo.audit.js        the real bits of every difficulty
```

`test/wobdoo.verify.c` works out the same bits again in C, by brute force; how to run it is at its top. No network needed.

## Licence

MIT, see [LICENSE](LICENSE). You can use it for anything, as long as copies keep the notice, which includes the address of this repository.

## Verify

```
sha256sum wobdoo.js wobdoo.tecy wobdoo.html index.html
```

v1.0.1:

```
b425dcea75ee790ff445d215c427f26fda5a85ba288245e4cffa95d24be20293  wobdoo.js
204265e682fe006f25969344f02a53ea77ead809b40ecb234929de4fbc4d3ca7  wobdoo.tecy
1b759edfc4147a70bba539838e7b6c3cdffce1399afc8ad34dfdcdc9a6088e3c  wobdoo.html
4ac774ed4cb91d98e2f742f7754a1d9f9497e3ce23c67c6aa4c791abe1f78deb  index.html
```
