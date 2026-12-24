// Rebuilds public/sea.png, the signed distance to the coast on the Spilhaus square,
// and public/deck.webp, the still of it that shows before WebGL starts.
// Needs cwebp, from https://developers.google.com/speed/webp/download, for the still.
// Usage: npm run data:coast [-- <ne_50m_land.geojson already downloaded>]
// Source: Natural Earth 1:50m land, public domain. The SHA-256 below pins the exact file.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { unproject } from "../src/engine/spilhaus.ts";
import { rasterise, type Polygon } from "./land.ts";
import { encode } from "./png.ts";

const SOURCE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_land.geojson";
const SHA256 = "e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b";
const SIZE = 1024;
/** Supersampling of the land mask before distances are measured. */
const OVER = 3;
/** Grey levels per output pixel of distance. 128 is the coastline, higher is sea. */
export const LEVELS = 2.6;

async function download() {
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}
const local = process.argv[2];
const body = local ? readFileSync(local) : await download();
const digest = createHash("sha256").update(body).digest("hex");
if (digest !== SHA256) throw new Error(`Natural Earth file changed: ${digest}`);

const polygons: Polygon[] = JSON.parse(body.toString("utf8")).features.flatMap(
  ({ geometry }: { geometry: { type: string; coordinates: never } }) =>
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates,
);
const land = rasterise(polygons, 20);

// Seas with no sailing route to the ocean read as lakes, so fill the Caspian.
const n = SIZE * OVER;
const mask = new Uint8Array(n * n);
for (let y = 0; y < n; y += 1) {
  for (let x = 0; x < n; x += 1) {
    const [lon, lat] = unproject([(x + 0.5) / n, (y + 0.5) / n]);
    const caspian = lon > 46 && lon < 55.5 && lat > 36 && lat < 47.8;
    mask[y * n + x] = caspian || land.isLand(lon, lat) ? 1 : 0;
  }
}

/** Exact squared distance to the nearest cell where `inside` holds (Felzenszwalb and Huttenlocher). */
function distances(inside: (index: number) => boolean): Float64Array {
  const field = new Float64Array(n * n);
  for (let i = 0; i < field.length; i += 1) field[i] = inside(i) ? 0 : 1e12;
  const line = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const pass = (offset: number, stride: number) => {
    for (let i = 0; i < n; i += 1) line[i] = field[offset + i * stride];
    let k = 0;
    v[0] = 0;
    z[0] = Number.NEGATIVE_INFINITY;
    z[1] = Number.POSITIVE_INFINITY;
    for (let q = 1; q < n; q += 1) {
      let s = 0;
      do {
        const p = v[k];
        s = (line[q] + q * q - (line[p] + p * p)) / (2 * q - 2 * p);
      } while (s <= z[k] && --k >= 0);
      k += 1;
      v[k] = q;
      z[k] = s;
      z[k + 1] = Number.POSITIVE_INFINITY;
    }
    k = 0;
    for (let q = 0; q < n; q += 1) {
      while (z[k + 1] < q) k += 1;
      field[offset + q * stride] = (q - v[k]) ** 2 + line[v[k]];
    }
  };
  for (let x = 0; x < n; x += 1) pass(x, n);
  for (let y = 0; y < n; y += 1) pass(y * n, 1);
  return field;
}

const toLand = distances((i) => mask[i] === 1);
const toSea = distances((i) => mask[i] === 0);
const output = Buffer.alloc(SIZE * SIZE);
let sea = 0;
for (let y = 0; y < SIZE; y += 1) {
  for (let x = 0; x < SIZE; x += 1) {
    let sum = 0;
    for (let j = 0; j < OVER; j += 1) {
      for (let i = 0; i < OVER; i += 1) {
        const index = (y * OVER + j) * n + x * OVER + i;
        sum += mask[index] ? 0.5 - Math.sqrt(toSea[index]) : Math.sqrt(toLand[index]) - 0.5;
      }
    }
    const distance = sum / (OVER * OVER) / OVER;
    if (distance > 0) sea += 1;
    output[y * SIZE + x] = Math.max(0, Math.min(255, Math.round(128 + distance * LEVELS)));
  }
}

const png = encode(output, SIZE, 1);
writeFileSync(new URL("../public/sea.png", import.meta.url), png);
console.log(`Wrote sea.png, ${png.length} bytes, ${((100 * sea) / SIZE ** 2).toFixed(1)}% sea`);

// A still of the sea for the first paint and for browsers without WebGL2.
const STILL = 900;
const still = Buffer.alloc(STILL * STILL * 3);
const step = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const levelAt = (x: number, y: number) => {
  const at = (v: number) => Math.max(0, Math.min(SIZE - 1, Math.round((v / STILL) * SIZE)));
  return ((output[at(y) * SIZE + at(x)] - 128) / LEVELS / SIZE) * STILL;
};
for (let y = 0; y < STILL; y += 1) {
  for (let x = 0; x < STILL; x += 1) {
    const d = Math.min(levelAt(x, y), x, y, STILL - x, STILL - y);
    let shade = 0;
    for (let i = 1; i <= 6; i += 1) shade += step(1, -1, levelAt(x - i * 1.05, y - i * 1.7)) / 6;
    const depth = step(4, 54, d);
    const deeper = step(38, 72, d) * 0.75;
    const water = step(-0.6, 0.6, d);
    [[0.655, 0.392, 0.286, 0.645], [0.866, 0.706, 0.604, 0.165], [0.89, 0.788, 0.714, 0.106]].forEach(([near, far, abyss, deck], c) => {
      let sea = near + (far - near) * depth;
      sea = (sea + (abyss - sea) * deeper) * (1 - 0.42 * shade);
      still[(y * STILL + x) * 3 + c] = Math.round(255 * (deck + (sea - deck) * water));
    });
  }
}
const deck = fileURLToPath(new URL("../public/deck.webp", import.meta.url));
const raw = `${deck}.png`;
writeFileSync(raw, encode(still, STILL, 3));
execFileSync("cwebp", ["-quiet", "-q", "72", raw, "-o", deck]);
rmSync(raw);
console.log(`Wrote deck.webp, ${readFileSync(deck).length} bytes`);
