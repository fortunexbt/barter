import { commodity, type Handling } from "../engine/commodities.ts";
import { type Attributes, say, svg } from "./dom.ts";
import { paintOf } from "./words.ts";

const INK = "#0d1c28";
const PAINT = "#fffdf6";
const rect = (attributes: Attributes) => svg("rect", { stroke: INK, ...attributes });
const path = (attributes: Attributes) => svg("path", attributes);

/** What stands on deck says what kind of cargo is below it. */
function load(handling: Handling, colour: string) {
  const slots = [0, 1, 2, 3, 4];
  if (handling === "tank") {
    return svg("g", {},
      path({ d: "M58 50H196M70 50v-7H186v7", fill: "none", stroke: INK, "stroke-width": 3 }),
      ...slots.map((i) => rect({ x: 66 + i * 26, y: 46, width: 16, height: 8, rx: 3, fill: colour, "stroke-width": 1.6 })),
    );
  }
  if (handling === "gas") {
    return svg("g", {}, ...slots.slice(0, 4).map((i) => path({ d: `M${58 + i * 34} 55a15 17 0 0 1 30 0z`, fill: colour, stroke: INK, "stroke-width": 2 })));
  }
  if (handling === "box" || handling === "reefer") {
    const fill = (i: number, row: number) => ((i + row) % 3 === 0 ? colour : handling === "reefer" ? PAINT : row === 1 ? "#c9d6da" : colour);
    return svg("g", {}, ...slots.flatMap((i) => [0, 1, 2].map((row) => rect({ x: 58 + i * 27, y: 46 - row * 9, width: 25, height: 8, fill: fill(i, row), "stroke-width": 1.3 }))));
  }
  return svg("g", {},
    ...slots.map((i) => rect({ x: 58 + i * 28, y: 48, width: 22, height: 7, fill: colour, "stroke-width": 1.6 })),
    ...(handling === "break" ? [84, 140] : []).map((x) => path({ d: `M${x} 55V24l26 15`, fill: "none", stroke: INK, "stroke-width": 3 })),
  );
}

/** A ship side-on. Its owner is told by the hull: the emptier it rides, the more red shows. */
export function ship() {
  const node = svg("svg", { class: "ship", viewBox: "0 0 240 130", "aria-hidden": "true" });
  return {
    node,
    update(holds: string | null, extra: string | null) {
      say(node,
        holds !== null && load(commodity(holds).handling, paintOf(holds)),
        extra !== null && svg("g", { transform: "translate(0 -9)" }, load("box", paintOf(extra))),
        path({ d: "M8 55H232L214 92H20Z", fill: "#12222f" }),
        path({ d: "M14.5 72H224L212 106q-3 8-14 8H34q-10 0-12-9Z", fill: "#c2371f" }),
        path({ d: "M13.5 70H225", stroke: PAINT, "stroke-width": 2.4 }),
        path({ d: "M14 55V24h26v31zM20 24v-9h12v9z", fill: PAINT, stroke: "#12222f", "stroke-width": 2 }),
        path({ d: "M18 31h18", stroke: "#12222f", "stroke-width": 4 }),
        // Draught marks and load line.
        ...[77, 84, 91, 98].map((y) => path({ d: `M204 ${y}h${y % 2 ? 5 : 8}`, stroke: PAINT, "stroke-width": 1.8 })),
        svg("circle", { cx: 122, cy: 82, r: 7, fill: "none", stroke: PAINT, "stroke-width": 2 }),
        path({ d: "M110 82h24", stroke: PAINT, "stroke-width": 2 }),
      );
    },
  };
}
