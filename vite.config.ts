import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";

/** Prints the opening view into the page in development too, so both start from the same HTML. */
const opening: Plugin = {
  name: "barter-opening",
  apply: "serve",
  configureServer(server) {
    return () => {
      server.middlewares.use(async (request, response, next) => {
        if (!request.headers.accept?.includes("text/html")) return next();
        const { readFile } = await import("node:fs/promises");
        const { render } = await server.ssrLoadModule("/src/prerender.tsx");
        const { html, opening: solved } = render();
        const page = (await readFile("index.html", "utf8"))
          .replace("<!--app-->", () => html)
          .replace("<!--opening-->", () => `<script type="application/json" id="opening">${solved}</script>`);
        response.setHeader("content-type", "text/html");
        response.end(await server.transformIndexHtml(request.url ?? "/", page));
      });
    };
  },
};

export default defineConfig({
  base: "/barter/",
  plugins: [preact(), opening],
  worker: { format: "es" },
  server: { port: 5273 },
  preview: { port: 5274 },
});
