/**
 * Makes the sample files in this folder: `node tests/fixtures/make.ts`, after
 * `npm run build` (for the Bangla font). They are committed, so this is needed
 * only to change them.
 */
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = "tests/fixtures";
const FONTS = ".next/static/media";

const PAPER = `<h1>CSE 2101 Data Structures</h1>
<p>Final Examination 2023. Time: 3 hours</p>
<p>1. (a) Define a stack. [2]</p>
<p>&nbsp;&nbsp; (b) Convert the infix expression A + B * C to postfix. [5]</p>
<p>2. Explain merge sort with an example.</p>`;

const BANGLA = `<h1>পদার্থবিজ্ঞান</h1>
<p>বার্ষিক পরীক্ষা ২০২৪। সময়: ৩ ঘণ্টা</p>
<p>১। (ক) নিউটনের গতির দ্বিতীয় সূত্রটি লেখ। [২]</p>
<p>&nbsp;&nbsp; (খ) ভরবেগের সংরক্ষণ সূত্র ব্যাখ্যা কর। [৮]</p>`;

const faces = readdirSync(FONTS)
  .filter((name) => name.endsWith(".woff2"))
  .map(
    (name, i) => `@font-face { font-family: f${i};
      src: url(data:font/woff2;base64,${readFileSync(join(FONTS, name), "base64")}); }`,
  );
const page = (body: string, style = "", lang = "en") => `<!doctype html>
<html lang="${lang}"><title>Sample</title><meta charset="utf-8">
<style>${faces.join("")} body { margin: 40px; background: white; color: #222;
font: 20px/1.6 ${faces.map((_, i) => `f${i}`).join(",")}; ${style} }</style>${body}`;

function rc4(key: Uint8Array, data: Uint8Array) {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i);
  const swap = (a: number, b: number) =>
    ([s[a], s[b]] = [s[b] as number, s[a] as number]);
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + (s[i] as number) + (key[i % key.length] as number)) & 255;
    swap(i, j);
  }
  let i = 0;
  let j = 0;
  return data.map((byte) => {
    i = (i + 1) & 255;
    j = (j + (s[i] as number)) & 255;
    swap(i, j);
    return byte ^ (s[((s[i] as number) + (s[j] as number)) & 255] as number);
  });
}

/** An empty page that needs the password "secret" (40-bit, PDF 32000-1, 7.6.3). */
function protectedPdf() {
  const PAD = Buffer.from(
    "28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A",
    "hex",
  );
  const md5 = (...parts: Uint8Array[]) =>
    createHash("md5").update(Buffer.concat(parts)).digest();
  const password = Buffer.concat([Buffer.from("secret"), PAD]).subarray(0, 32);
  const id = Buffer.alloc(16, 7);
  const owner = rc4(md5(password).subarray(0, 5), password);
  const permissions = Buffer.alloc(4);
  permissions.writeInt32LE(-4);
  const key = md5(password, owner, permissions, id).subarray(0, 5);
  const user = rc4(key, PAD);
  const hex = (bytes: Uint8Array) => `<${Buffer.from(bytes).toString("hex")}>`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] >>",
    `<< /Filter /Standard /V 1 /R 2 /O ${hex(owner)} /U ${hex(user)} /P -4 >>`,
  ];
  let file = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 5\n0000000000 65535 f \n${offsets
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join(
      "",
    )}trailer\n<< /Size 5 /Root 1 0 R /Encrypt 4 0 R /ID [${hex(id)} ${hex(id)}] >>\nstartxref\n${start}\n%%EOF\n`;
  return file;
}

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 800, height: 600 } });
for (const [name, body] of [
  ["paper", PAPER],
  ["bangla-paper", BANGLA],
] as const) {
  const lang = name.startsWith("bangla") ? "bn" : "en";
  await tab.setContent(page(body, "", lang));
  await tab.evaluate(() => document.fonts.ready.then(() => undefined));
  await tab.pdf({
    path: join(DIR, `${name}.pdf`),
    format: lang === "bn" ? "Letter" : "A4",
  });
}
await tab.setContent(
  page(PAPER.replace("2023", "2022"), "transform: rotate(-1.5deg)"),
);
const picture = await tab.screenshot({
  path: join(DIR, "scan.jpg"),
  type: "jpeg",
  quality: 70,
});
await tab.setContent(
  `<style>body{margin:0}</style><img style="width:100%" src="data:image/jpeg;base64,${picture.toString("base64")}">`,
);
await tab.pdf({ path: join(DIR, "scan.pdf"), format: "A4" });
await browser.close();
writeFileSync(join(DIR, "protected.pdf"), protectedPdf());
