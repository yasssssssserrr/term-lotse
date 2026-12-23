// Puts script and styles into one HTML file: browsers block external module scripts on file://.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
let html = readFileSync(join(dist, "index.html"), "utf8");
let script = "";
html = html
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, src: string) => {
    script = readFileSync(join(dist, src), "utf8").replace(/<\/script/gi, "<\\/script").replace(/\r\n/g, "\n");
    return `<script type="module">${script}</script>`;
  })
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, href: string) => `<style>${readFileSync(join(dist, href), "utf8")}</style>`);
const rest = html.replace(script, () => "");
if (!script || /\ssrc="|rel="(stylesheet|modulepreload)"/.test(rest)) throw new Error("not everything was inlined");

// The policy lets only this exact script run and forbids every network request.
const hash = createHash("sha256").update(script).digest("base64");
const policy = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'`;
html = html.replace('<meta charset="UTF-8" />', (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
writeFileSync(join(dist, "TermLotse.html"), html);
console.info(`dist/TermLotse.html ${Math.round(html.length / 1024)} KB`);
