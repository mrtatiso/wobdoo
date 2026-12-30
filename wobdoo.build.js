/* Run it after changing wobdoo.js, wobdoo.tecy or the page: node wobdoo.build.js
     wobdoo.html   gets wobdoo.js inside, so that the page is a single file, and the hashes of its policy
     index.html    is made from it, for the site: the same page, but it loads the wobdoo.tecy next to it. Don't edit it.
     README.md     gets the sha256 of the files in its last section. The version there is changed by hand. */
"use strict";
const { readFileSync, writeFileSync } = require("node:fs"), path = require("node:path"), { createHash } = require("node:crypto");
const file = name => path.join(__dirname, name), text = name => readFileSync(file(name), "utf8");
const sha256 = (content, form) => createHash("sha256").update(content).digest(form);

// the text with whatever is between `from` and `to` replaced
const put = (whole, from, to, content) => {
  const start = whole.indexOf(from), end = whole.indexOf(to, start + from.length);
  if (start < 0 || end < 0) throw new Error("missing: " + from);
  return whole.slice(0, start + from.length) + content + whole.slice(end);
};
const policy = (html, more = "") => {
  const hashes = tag => [...html.matchAll(new RegExp(`<${tag}>(.*?)</${tag}>`, "gs"))].map(match => `'sha256-${sha256(match[1], "base64")}'`).join(" ");
  return put(html, 'Content-Security-Policy" content="', '"', `default-src 'none'; script-src ${hashes("script")}; ${more}style-src ${hashes("style")}; base-uri 'none'; form-action 'none'`);
};

const page = policy(put(text("wobdoo.html"), "<script>", "</script>", "\n" + text("wobdoo.js").trim().replaceAll("</script>", "<\\/script>") + "\n"));
writeFileSync(file("wobdoo.html"), page);

const END = "}\n</script>\n</body>";
if (page.split(END).length !== 2) throw new Error("wobdoo.html: its script must end the page");
const site = put(page, "<!-- ", " -->", "For GitHub Pages: wobdoo.html, but it loads the wobdoo.tecy next to it. It connects only to its own site, and only these scripts and this style run.")
  .replace(END, () => `
  // On a site, the wobdoo.tecy next to this page loads by itself. If it can't, choose one by hand.
  fetch("wobdoo.tecy").then(answer => answer.ok ? answer.text() : Promise.reject()).then(syllables => { if (!book) load([[syllables], "wobdoo.tecy"]); }).catch(() => {});
${END}`);
writeFileSync(file("index.html"), policy(site, "connect-src 'self'; "));

const signed = ["wobdoo.js", "wobdoo.tecy", "wobdoo.html", "index.html"];
const readme = text("README.md"), verify = readme.lastIndexOf("## Verify");
if (verify < 0) throw new Error("README.md: missing its Verify section");
writeFileSync(file("README.md"), readme.slice(0, verify) +
  put(readme.slice(verify), ":\n\n```\n", "```", signed.map(name => `${sha256(readFileSync(file(name)), "hex")}  ${name}\n`).join("")));
console.log("wobdoo.html, index.html and the hashes of README.md are up to date");
