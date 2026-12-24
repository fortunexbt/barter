import { gates, greatCircle, laneNodes,              } from "../engine/lanes.js";
import { getPort } from "../engine/ports.js";
import { project,                      } from "../engine/spilhaus.js";

/** The sea square is drawn 1,000 units on a side. */
export const SQUARE = 1000;

export const place = (at        )     => {
  const [x, y] = project(at);
  return [x * SQUARE, y * SQUARE];
};

export const portAt = (id        )     => place(getPort(id).at);

export const gateAt = (id                    )     => {
  const [a, b] = gates[id].edge.map((node) => place(laneNodes[node]));
  // The Panama Canal lies across the cut, so its two ends are on opposite sides of the square.
  return Math.hypot(a[0] - b[0], a[1] - b[1]) > SQUARE / 4 ? a : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
};

/** Rounds corners by cutting them twice (Chaikin). */
function smooth(points               )       {
  let line = [...points];
  for (let turn = 0; turn < 2; turn += 1) {
    if (line.length < 3) break;
    const next       = [line[0]];
    for (let i = 0; i + 1 < line.length; i += 1) {
      const [a, b] = [line[i], line[i + 1]];
      if (i > 0) next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (i + 2 < line.length) next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

                        
                                                               
                                    
                 
            
 

const tracks = new Map               ();

/** The drawn route of a passage, nudged sideways by `lane` so ropes on the same route lie next to each other. */
export function track(from        , to        , passage         , lane        )        {
  const key = `${from}>${passage.via.join()}>${to}|${lane}`;
  const cached = tracks.get(key);
  if (cached) return cached;
  const stops = [getPort(from).at, ...passage.via.map((node) => laneNodes[node]), getPort(to).at];
  const line = stops.slice(1).flatMap((stop, i) => greatCircle(stops[i], stop, 260).slice(i === 0 ? 0 : 1));
  const parts         = [[]];
  for (const point of line.map(place)) {
    const part = parts[parts.length - 1];
    const last = part[part.length - 1];
    if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) > SQUARE / 5) parts.push([point]);
    else part.push(point);
  }
  const drawn = parts
    .filter((part) => part.length > 1)
    .map((part) => {
      const soft = smooth(part);
      return soft.map(([x, y], i)     => {
        const [a, b] = [soft[Math.max(0, i - 1)], soft[Math.min(soft.length - 1, i + 1)]];
        const run = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        // Ease back to the berth at both ends.
        const ease = Math.min(1, i / 4, (soft.length - 1 - i) / 4);
        return [x - ((b[1] - a[1]) / run) * lane * ease, y + ((b[0] - a[0]) / run) * lane * ease];
      });
    });
  let length = 0;
  for (const part of drawn) for (let i = 1; i < part.length; i += 1) length += Math.hypot(part[i][0] - part[i - 1][0], part[i][1] - part[i - 1][1]);
  const d = drawn.map((part) => `M${part.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`).join("");
  const made = { parts: drawn, length, d };
  tracks.set(key, made);
  return made;
}

/** Position and heading a share of the way along a track. */
export function along(route       , share        )                              {
  let left = Math.max(0, Math.min(1, share)) * route.length;
  for (const part of route.parts) {
    for (let i = 1; i < part.length; i += 1) {
      const [a, b] = [part[i - 1], part[i]];
      const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= step) {
        const f = step === 0 ? 0 : left / step;
        return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], heading: Math.atan2(b[1] - a[1], b[0] - a[0]) };
      }
      left -= step;
    }
  }
  const part = route.parts[route.parts.length - 1];
  const [a, b] = [part[part.length - 2], part[part.length - 1]];
  return { at: b, heading: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
