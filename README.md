<img width="1200" height="400" alt="wobdoo" src="https://github.com/user-attachments/assets/91ba25dc-fde5-4d14-a145-9e2ef9952e0c" />

# Wobdoo

Strong passphrases made of short syllables, easy to say and to type. No dependencies.

```
$ node wobdoo.js --info
dictionary: wobdoo.tecy, 2284 syllables
revhor-ruyenmex-yalrem-chivinmod
10/3: 93 bits guaranteed, about 1.6e+8 years to guess at 1e12 guesses per second
```

Ten syllables, always 30 letters or fewer. Every recipe gives at least 80 bits, and `bits()` never promises more than there is: [SECURITY.md](SECURITY.md) explains why, and the audit checks it.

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

v1.0.0:

```
bf125b972a5b93d1bbbe24ae408ccbf52631713b7f57b464ee6207a2b8bed944  wobdoo.js
204265e682fe006f25969344f02a53ea77ead809b40ecb234929de4fbc4d3ca7  wobdoo.tecy
dccb09201945b2de9aee6fbcfc1e44057a56f469b09fee312386e8e76144460f  wobdoo.html
843543fbc2f06e65c9cad29ce05e67a6562ee0f2cecc25107c1618ced0d96a6f  index.html
```
