// Serves dist/ under /barter/, the way GitHub Pages does. With --dev it builds again on every
// page load; restart it after changing what the build itself runs.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { port: { type: "string", short: "p", default: "5273" }, dev: { type: "boolean" } } });
const dist = path.join(import.meta.dirname, "..", "dist");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const build = values.dev ? (await import("./build.ts")).build : null;

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const home = pathname === "/barter/";
  const file = path.join(dist, home ? "index.html" : pathname.replace(/^\/barter\//, "/"));
  try {
    if (home) await build?.();
    response.setHeader("Content-Type", TYPES[path.extname(file)] ?? "text/plain; charset=utf-8");
    response.end(await readFile(file));
  } catch (error) {
    if (home) console.error(error);
    response.setHeader("Content-Type", TYPES[".html"]);
    response.writeHead(404).end(await readFile(path.join(dist, "404.html")).catch(() => "Run npm run build first."));
  }
}).listen(Number(values.port), "127.0.0.1", () => console.log(`http://localhost:${values.port}/barter/`));
