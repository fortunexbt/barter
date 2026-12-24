// Builds the page into dist/ with nothing but Node: types are blanked out of src, the opening
// view is solved once, and the page is printed with it. No package takes part.
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";

import "./print.ts";
import { solve } from "../src/app/solve.ts";
import { opening } from "../src/app/state.ts";
import { barter } from "../src/ui/app.ts";
import { backtest } from "../src/ui/backtest.ts";

const root = path.join(import.meta.dirname, "..");
const read = (file: string) => readFile(path.join(root, file), "utf8");
const script = (file: string) => file.replace(/ts$|(?<=json)$/, (end) => (end ? "js" : ".js"));

/** A module and everything it imports, as JavaScript by path. JSON becomes a module too. */
async function modules(entry: string, found = new Map<string, string>()) {
  if (found.has(entry)) return found;
  found.set(entry, "");
  if (entry.endsWith(".json")) return found.set(entry, `export default ${JSON.stringify(JSON.parse(await read(entry)))};\n`);
  const code = stripTypeScriptTypes(await read(entry))
    .replace(/^import \{[\s,]*\} from .*\n/gm, "")
    .replaceAll(' with { type: "json" }', "");
  for (const [, file] of code.matchAll(/^(?:import|export|\}) .*?from "(.+)";$/gm)) await modules(path.posix.join(path.posix.dirname(entry), file), found);
  return found.set(entry, code.replace(/(?<=["'])(\.{1,2}\/[^"'\n]+\.(?:ts|json))(?=["'])/g, script));
}

export async function build() {
  const page = await modules("src/main.ts");
  const all = await modules("src/app/worker.ts", new Map(page));
  const style = await read("src/ui/style.css");
  const assets = `assets/${createHash("sha256").update(JSON.stringify([...all, style])).digest("hex").slice(0, 12)}`;

  const first = solve(opening);
  const { main, show } = barter(first, backtest());
  show();
  const parts: Record<string, string> = {
    assets: `/barter/${assets}`,
    modules: [...page.keys()].map((file) => `<link rel="modulepreload" href="/barter/${assets}/${script(file)}" />`).join("\n    "),
    page: String(main),
    opening: JSON.stringify(first).replaceAll("<", "\\u003c"),
  };
  const html = (await read("index.html")).replace(/%(assets|modules|page|opening)%/g, (_, name) => parts[name]);

  const dist = path.join(root, "dist");
  await rm(dist, { recursive: true, force: true });
  await cp(path.join(root, "public"), dist, { recursive: true });
  await cp(path.join(root, "src/ui/fonts"), path.join(dist, assets, "fonts"), { recursive: true });
  // GitHub Pages serves 404.html for the old /barter/lab and /barter/demo links.
  const files = [...[...all].map(([file, code]) => [`${assets}/${script(file)}`, code]), [`${assets}/style.css`, style], ["index.html", html], ["404.html", html]];
  for (const [file, text] of files) {
    await mkdir(path.dirname(path.join(dist, file)), { recursive: true });
    await writeFile(path.join(dist, file), text);
  }
  return files.length;
}

if (import.meta.main) console.log(`Built ${await build()} files into dist/.`);
