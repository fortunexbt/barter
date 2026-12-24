import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { decode } from "../scripts/png.ts";
import { commodities } from "../src/engine/commodities.ts";
import { gateIds, greatCircle, laneNodes, lanes, SeaChart } from "../src/engine/lanes.ts";
import { ports } from "../src/engine/ports.ts";
import { project, unproject, type LonLat } from "../src/engine/spilhaus.ts";

const { pixels: field, ...info } = decode(readFileSync(new URL("../public/sea.png", import.meta.url)));
/** Pixels of open water between a point and the nearest coast. Negative on land. */
const clearance = (at: LonLat) => {
  const [x, y] = project(at);
  const column = Math.min(info.width - 1, Math.max(0, Math.floor(x * info.width)));
  const row = Math.min(info.height - 1, Math.max(0, Math.floor(y * info.height)));
  return (field[row * info.width + column] - 128) / 2.6;
};

test("the projection inverts itself across the whole sphere", () => {
  for (let lat = -88; lat <= 88; lat += 4) {
    for (let lon = -178; lon <= 178; lon += 7) {
      const [lon2, lat2] = unproject(project([lon, lat]));
      const gap = Math.hypot((((lon2 - lon + 540) % 360) - 180) * Math.cos((lat * Math.PI) / 180), lat2 - lat);
      assert.ok(gap < 1e-6, `${lon},${lat} came back ${gap} degrees away`);
    }
  }
});

test("the projection is conformal: small steps north and east stay square and equal", () => {
  const h = 1e-4;
  for (const [lon, lat] of [[0, 0], [103, 1], [-46, -24], [4, 52], [160, -40], [-130, 20]] as LonLat[]) {
    const [x, y] = project([lon, lat]);
    const [ex, ey] = project([lon + h / Math.cos((lat * Math.PI) / 180), lat]);
    const [nx, ny] = project([lon, lat + h]);
    const east = [ex - x, ey - y];
    const north = [nx - x, ny - y];
    const [le, ln] = [Math.hypot(...east), Math.hypot(...north)];
    assert.ok(Math.abs(le / ln - 1) < 1e-3, `scale ${le / ln} at ${lon},${lat}`);
    assert.ok(Math.abs((east[0] * north[0] + east[1] * north[1]) / (le * ln)) < 1e-3, `angle at ${lon},${lat}`);
  }
});

test("the cut runs mostly through land, which is the point of the projection", () => {
  let land = 0;
  const steps = 400;
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 0.5) / steps;
    for (const at of [[t, 0.001], [t, 0.999], [0.001, t], [0.999, t]] as const) if (clearance(unproject(at)) < 0) land += 1;
  }
  assert.ok(land / (4 * steps) > 0.7, `only ${land / (4 * steps)} of the edge is land`);
});

test("open sea lanes stay off the land", () => {
  const aground: string[] = [];
  for (const lane of lanes) {
    if (lane.narrow) continue;
    const worst = Math.min(...greatCircle(laneNodes[lane.from], laneNodes[lane.to], 15).map(clearance));
    if (worst < -0.6) aground.push(`${lane.from} to ${lane.to}: ${worst.toFixed(1)} px`);
  }
  assert.deepEqual(aground, []);
});

test("ports sit on the coast", () => {
  const adrift = ports.filter((port) => Math.abs(clearance(port.at)) > 6).map((port) => `${port.id} ${clearance(port.at).toFixed(1)}`);
  assert.deepEqual(adrift, []);
});

test("every port reaches every other, and every commodity has a seller and a buyer", () => {
  const chart = new SeaChart();
  for (const from of ports) {
    for (const to of ports) if (from !== to) assert.ok(chart.passage(from.id, to.id), `${from.id} to ${to.id}`);
  }
  for (const { id } of commodities) {
    assert.ok(ports.some((port) => port.ships.includes(id)), `nobody ships ${id}`);
    assert.ok(ports.some((port) => port.needs.includes(id)), `nobody needs ${id}`);
  }
});

test("passages are symmetric and obey the triangle inequality", () => {
  const chart = new SeaChart();
  const some = ports.filter((_, i) => i % 4 === 0);
  const nm = (a: string, b: string) => chart.passage(a, b)?.nm ?? 0;
  for (const a of some) {
    for (const b of some) {
      if (a === b) continue;
      assert.ok(Math.abs(nm(a.id, b.id) - nm(b.id, a.id)) < 1e-6);
      assert.ok(nm(a.id, b.id) >= greatCircle(a.at, b.at, 1e9).length - 2);
    }
  }
});

test("closing Suez sends Rotterdam to Singapore round the Cape", () => {
  const open = new SeaChart().passage("rotterdam", "singapore");
  const shut = new SeaChart(["suez"]).passage("rotterdam", "singapore");
  assert.ok(open && shut);
  assert.ok(open.gates.includes("suez"));
  assert.ok(shut.via.includes("good-hope"));
  assert.ok(shut.nm > open.nm + 3000);
});

test("closing Hormuz strands the Gulf and nobody else", () => {
  const shut = new SeaChart(["hormuz"]);
  for (const port of ports) {
    if (port.id !== "ras-laffan") assert.equal(shut.passage("ras-laffan", port.id), null);
    if (port.id !== "ras-laffan" && port.id !== "santos") assert.ok(shut.passage("santos", port.id));
  }
  assert.ok(gateIds.includes("hormuz"));
});
