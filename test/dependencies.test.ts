// Nothing third-party ships. This fails when a package, or a file from another server, finds a way back in.
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("no third-party code is shipped", () => {
  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  for (const kind of ["dependencies", "optionalDependencies", "peerDependencies"]) assert.equal(manifest[kind], undefined, `package.json has ${kind}`);
  const files = globSync(["index.html", "src/**/*.{ts,js,css}", "public/**/*.{js,css,html}", "scripts/{build,print}.ts"]);
  assert.ok(files.length > 20);
  for (const file of files) {
    const loaded = [...readFileSync(file, "utf8").replace(/^ \*.*/gm, "").matchAll(/(?:\bfrom|\bimport|\brequire|\bURL|\burl|<script[^>]* src=|<link[^>]* href=)[\s(]*["']([^"'\n$(]+)["']/g)].map(([, name]) => name);
    assert.deepEqual(loaded.filter((name) => !/^(?:\.{1,2}\/|\/(?!\/)|node:|fonts\/|%)/.test(name) || name.includes("node_modules")), [], file);
  }
});
