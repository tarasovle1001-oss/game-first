// Wraps the single-file build: the script inside index.html is run through javascript-obfuscator (names, strings into an encoded table).
const fs = require("fs"); const Obf = require("javascript-obfuscator");
const [src, out] = process.argv.slice(2);
const html = fs.readFileSync(src, "utf8");
const m = html.match(/<script type="module" crossorigin>([\s\S]*?)<\/script>/);
if (!m) throw new Error("no script");
const t0 = Date.now();
const res = Obf.obfuscate(m[1], { compact: true, target: "browser", identifierNamesGenerator: "mangled-shuffled", renameGlobals: false, stringArray: true, stringArrayThreshold: 1, stringArrayEncoding: ["base64"], stringArrayRotate: true, stringArrayShuffle: true, splitStrings: false, controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, simplify: true, numbersToExpressions: false, transformObjectKeys: false, unicodeEscapeSequence: false, sourceMap: false, seed: 77 });
const code = res.getObfuscatedCode();
const banner = "/* test-city pre-alpha. (c) 2026. All rights reserved. Not for redistribution, modification or reuse of code, texts or art. */";
fs.writeFileSync(out, html.replace(m[0], () => `<script type="module" crossorigin>${banner}${code}</script>`));
console.log("in", m[1].length, "out", code.length, "sec", Math.round((Date.now() - t0) / 1000));
