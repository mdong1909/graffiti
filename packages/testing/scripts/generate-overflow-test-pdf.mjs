// packages/testing/scripts/generate-overflow-test-pdf.mjs
import path from "node:path";

import { chromium } from "@playwright/test";

// --- Helper functions to generate HTML for each page ---

function box(left, top, width, height) {
  return `left:${left}%;top:${top}%;width:${width}%;height:${height}%;`;
}

function makeBox(left, top, width, height, label) {
  return `
    <div class="label" style="left:${left}%;top:${top - 1.5}%;">${label}</div>
    <div class="box" style="${box(left, top, width, height)}"></div>`;
}

const SINGLE_LINE_HEIGHT = 1.75;
const MULTI_LINE_HEIGHT = 12;

const singleLineBox = (row, label) => makeBox(10, 15 + row * 8, 35, SINGLE_LINE_HEIGHT, label);
const multiLineBox = (column, label) =>
  makeBox(2.5 + column * 32.5, 45, 30, MULTI_LINE_HEIGHT, label);
const stackedMultiLineBox = (row, label) =>
  makeBox(10, 45 + row * 18, 35, MULTI_LINE_HEIGHT, label);

const LENGTHS = ["SHORT", "MEDIUM", "LONG"];

function makeOverflowPage(title, makeMultiLineBox) {
  return `
    <div class="title" style="top:3%;left:10%;">${title}</div>
    ${LENGTHS.map((label, index) => singleLineBox(index, label)).join("")}
    ${LENGTHS.map((label, index) => makeMultiLineBox(index, label)).join("")}`;
}

function makeCroppedPage() {
  return `
    <div class="title" style="top:3%;left:10%;">Cropped Text</div>
    ${singleLineBox(0, "TEXT")}
    ${singleLineBox(1, "NAME")}
    ${stackedMultiLineBox(0, "TEXT")}`;
}

// --- Assemble all pages ---

function buildPage(content) {
  return `<div class="page">${content}</div>`;
}

const html = `<!DOCTYPE html>
<html>
<head>
<style>
  @page { size: A4; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: sans-serif; font-size: 10px; }
  .page { width: 210mm; height: 297mm; position: relative; page-break-after: always; }
  .page:last-child { page-break-after: auto; }
  .title { position: absolute; font-size: 18px; font-weight: bold; }
  .box { position: absolute; border: 1px solid black; box-sizing: border-box; }
  .label { position: absolute; font-size: 9px; color: red; font-weight: bold; z-index: 9999; }
</style>
</head>
<body>
  ${buildPage(makeOverflowPage("Date Overflow", multiLineBox))}
  ${buildPage(makeOverflowPage("Email Overflow", multiLineBox))}
  ${buildPage(makeOverflowPage("Signature Overflow", stackedMultiLineBox))}
  ${buildPage(makeCroppedPage())}
</body>
</html>`;

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.setContent(html, { waitUntil: "networkidle" });

  const outputPath = path.join(import.meta.dirname, "../../../assets/field-overflow.pdf");

  await page.pdf({
    path: outputPath,
    format: "A4",
    printBackground: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });

  await browser.close();
  console.log(`PDF generated: assets/field-overflow.pdf`);
}

main().catch(console.error);
