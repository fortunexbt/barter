// Prints the opening view into the built page and copies it to 404.html, which GitHub Pages
// serves for the old /barter/lab and /barter/demo links.
import { readFile, rm, writeFile } from "node:fs/promises";
import { render } from "../dist/ssr/prerender.js";

const { html, opening } = render();
const page = (await readFile("dist/index.html", "utf8"))
  .replace("<!--app-->", () => html)
  .replace("<!--opening-->", () => `<script type="application/json" id="opening">${opening}</script>`);
if (page.includes("<!--")) throw new Error("A placeholder was not filled");
await writeFile("dist/index.html", page);
await writeFile("dist/404.html", page);
await rm("dist/ssr", { recursive: true });
console.log(`Printed the opening view: ${html.length} characters of HTML`);
