import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { gateIds, gates, type GateId } from "../engine/lanes";
import type { Market } from "../engine/market";
import { standsAt, type RingView } from "../app/solve";
import { along, gateAt, portAt, SQUARE, track, type Track } from "./routes";
import { startWater, type Water } from "./water";
import { capital, cargo, cargoName, count, paintOf, portName } from "./words";

interface Leg {
  from: number;
  to: number;
  route: Track;
}
/** Left, top, right, bottom. */
type Box = readonly [number, number, number, number];
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const LANES = [0, 5, -5, 10, -10, 15, -15];

function legsOf(market: Market, view: RingView, lane: number): Leg[] {
  return view.ring.map((from, i) => {
    const to = view.ring[(i + 1) % view.ring.length];
    const offer = market.offers[from][to];
    if (!offer) throw new Error("A chosen ring holds a refused delivery");
    return { from, to, route: track(market.book[from].port, market.book[to].port, offer.passage, LANES[lane % LANES.length]) };
  });
}

function drawShip(context: CanvasRenderingContext2D, length: number, hatch: string) {
  const beam = length * 0.2;
  context.beginPath();
  context.moveTo(length / 2, 0);
  context.quadraticCurveTo(length * 0.4, -beam / 2, length * 0.24, -beam / 2);
  context.lineTo(-length * 0.46, -beam / 2);
  context.quadraticCurveTo(-length * 0.5, -beam / 2, -length * 0.5, -beam * 0.3);
  context.lineTo(-length * 0.5, beam * 0.3);
  context.quadraticCurveTo(-length * 0.5, beam / 2, -length * 0.46, beam / 2);
  context.lineTo(length * 0.24, beam / 2);
  context.quadraticCurveTo(length * 0.4, beam / 2, length / 2, 0);
  context.fillStyle = "#8a2417";
  context.fill();
  context.lineWidth = Math.max(0.8, length * 0.03);
  context.strokeStyle = "#0d1c28";
  context.stroke();
  context.fillStyle = hatch;
  for (let i = 0; i < 4; i += 1) context.fillRect(length * (-0.25 + i * 0.145), -beam * 0.27, length * 0.11, beam * 0.54);
  context.fillStyle = "#fffdf6";
  context.fillRect(-length * 0.44, -beam * 0.42, length * 0.12, beam * 0.84);
}

interface Props {
  market: Market;
  views: readonly RingView[];
  selected: RingView | undefined;
  after: number;
  closed: readonly GateId[];
  still: boolean;
  onSelect: (key: string) => void;
  onGate: (gate: GateId) => void;
}

export function Sea({ market, views, selected, after, closed, still, onSelect, onGate }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLCanvasElement>(null);
  const fleet = useRef<HTMLCanvasElement>(null);
  const [lit, setLit] = useState(false);
  const [pointed, setPointed] = useState<number | null>(null);

  const rings = useMemo(
    () => views.map((view, lane) => ({ view, legs: legsOf(market, view, lane) })),
    [market, views],
  );
  const busy = useMemo(() => new Map(rings.flatMap(({ view }) => view.ring.map((id) => [id, view.key] as const))), [rings]);

  // Two traders can share a port. Stand the second one a little way off.
  const berths = useMemo(() => {
    const seen = new Map<string, number>();
    return market.book.map((trader) => {
      const [x, y] = portAt(trader.port);
      const nth = seen.get(trader.port) ?? 0;
      seen.set(trader.port, nth + 1);
      return [x + nth * 11, y + nth * 7] as const;
    });
  }, [market]);

  useEffect(() => {
    const canvas = deck.current;
    const box = stage.current;
    if (!canvas || !box) return;
    let water: Water | null = null;
    let gone = false;
    const field = new Image();
    const place = () => {
      const outer = canvas.getBoundingClientRect();
      const inner = box.getBoundingClientRect();
      water?.place({ left: inner.left - outer.left, top: inner.top - outer.top, side: inner.width });
    };
    field.onload = () => {
      if (gone) return;
      water = startWater(canvas, field, still, () => setLit(true));
      place();
    };
    field.src = `${import.meta.env.BASE_URL}sea.png`;
    const observer = new ResizeObserver(place);
    observer.observe(canvas);
    observer.observe(box);
    return () => {
      gone = true;
      observer.disconnect();
      water?.stop();
    };
  }, [still]);

  useEffect(() => {
    const canvas = fleet.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ships = rings.flatMap(({ view, legs }) =>
      legs.map((leg, i) => ({
        leg,
        hatch: paintOf(market.book[leg.from].holds),
        chosen: view.key === selected?.key,
        stands: standsAt(view, after),
        phase: ((leg.from * 0.618) % 1) * 0.5 + (i % 2) * 0.25,
      })),
    );
    let frame = 0;
    let visible = true;
    const draw = (now: number) => {
      const side = canvas.clientWidth;
      const ratio = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(side * ratio)) canvas.width = canvas.height = Math.round(side * ratio);
      const scale = (side * ratio) / SQUARE;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      const size = Math.max(1, 620 / side);
      for (const ship of ships) {
        if (!ship.stands) continue;
        // Same speed over the water for every ship, in map units.
        const share = still ? 0.45 : (ship.phase + (now / 1000) * (13 / Math.max(80, ship.leg.route.length))) % 1;
        const { at, heading } = along(ship.leg.route, share);
        context.setTransform(scale, 0, 0, scale, at[0] * scale, at[1] * scale);
        context.rotate(heading);
        context.globalAlpha = Math.min(1, share * 14, (1 - share) * 14);
        drawShip(context, (ship.chosen ? 30 : 19) * size, ship.hatch);
      }
      context.globalAlpha = 1;
      frame = visible && !still ? requestAnimationFrame(draw) : 0;
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && frame === 0) frame = requestAnimationFrame(draw);
    });
    watcher.observe(canvas);
    return () => {
      visible = false;
      watcher.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [rings, selected, after, still, market]);

  // Names of the chosen ring, each put where it covers the others least on both a phone and a wide screen.
  const tags = useMemo(() => {
    const placed: Box[][] = [];
    return (selected?.ring ?? []).map((id) => {
      const [x, y] = berths[id];
      const trader = market.book[id];
      const walked = selected !== undefined && !standsAt(selected, after) && selected.snaps?.trader === id;
      const name = trader.you ? 3 : portName(trader).length;
      const detail = walked ? 10 : cargoName(trader.holds).length;
      // Gap, width and height in map units. A phone leaves the cargo out.
      const shapes = [
        [40, 40 + 20 * (walked ? Math.max(name, detail) : name), walked ? 140 : 95],
        [20, 32 + 12.5 * Math.max(name, detail), 62],
      ] as const;
      const sides = x > 640 ? ["left", "left above", "left under", "right", "right above", "right under"] : ["right", "right above", "right under", "left", "left above", "left under"];
      const tries = sides.map((side, order) => {
        const boxes = shapes.map(([gap, width, height]): Box => {
          const left = side.startsWith("left") ? x - gap - width : x + gap;
          const top = y - height * (side.endsWith("above") ? 1.1 : side.endsWith("under") ? -0.1 : 0.5);
          return [left, top, left + width, top + height];
        });
        const covers = placed.reduce((sum, others) => sum + others.reduce((part, other, i) => part + overlap(other, boxes[i]), 0), 0);
        const off = boxes.reduce((sum, [left, , right, bottom]) => sum + Math.max(0, -left) + Math.max(0, right - 1000) + Math.max(0, bottom - 1000), 0);
        return { side, boxes, cost: covers + off * 100 + order };
      });
      const best = tries.reduce((a, b) => (b.cost < a.cost ? b : a));
      placed.push(best.boxes);
      return { id, x, y, walked, side: best.side };
    });
  }, [selected, after, berths, market]);
  const point = pointed === null ? null : market.book[pointed];

  return (
    <div class="sea">
      <canvas ref={deck} class={lit ? "deck lit" : "deck"} />
      <div ref={stage} class="square">
        <svg class="ropes" viewBox={`0 0 ${SQUARE} ${SQUARE}`} aria-hidden="true">
          {[...rings]
            .sort((a, b) => Number(a.view.key === selected?.key) - Number(b.view.key === selected?.key))
            .map(({ view, legs }) => {
              const stands = standsAt(view, after);
              const state = `rope${view.key === selected?.key ? " chosen" : ""}${stands ? "" : " snapped"}`;
              return (
                // biome-ignore lint/a11y/noStaticElementInteractions: the port buttons do the same from the keyboard
                <g key={view.key} class={state} onClick={() => onSelect(view.key)}>
                  {legs.map(({ from, to, route }, i) => {
                    const parted = !stands && view.snaps?.trader === from ? " out" : !stands && view.snaps?.trader === to ? " in" : "";
                    return (
                      <g key={from} class={`leg${parted}`} style={{ "--turn": i }}>
                        <path id={`leg-${from}`} d={route.d} pathLength={1} />
                        <use class="reach" href={`#leg-${from}`} />
                        <use class="casing" href={`#leg-${from}`} />
                        <use class="strand" href={`#leg-${from}`} />
                        <use class="lay" href={`#leg-${from}`} style={{ "--length": 1 / route.length }} />
                      </g>
                    );
                  })}
                </g>
              );
            })}
        </svg>
        <canvas ref={fleet} class="fleet" />
        <div class="marks">
          {market.book.map((trader, id) => {
            const key = busy.get(id);
            const [x, y] = berths[id];
            const view = views.find((entry) => entry.key === key);
            const walked = view && !standsAt(view, after) && view.snaps?.trader === id;
            return (
              <button
                key={id}
                type="button"
                class={`berth${key ? " in" : ""}${key && key === selected?.key ? " chosen" : ""}${walked ? " walked" : ""}${trader.you ? " you" : ""}`}
                style={{ left: `${x / 10}%`, top: `${y / 10}%`, "--paint": paintOf(trader.holds) }}
                onPointerEnter={() => setPointed(id)}
                onPointerLeave={() => setPointed(null)}
                onFocus={() => setPointed(id)}
                onBlur={() => setPointed(null)}
                onClick={() => key && onSelect(key)}
                aria-label={`${portName(trader)}: ${cargo(trader)}. ${key ? (walked ? "Walked away" : "In a ring") : "Not in a ring"}`}
              />
            );
          })}
          {tags.map(({ id, x, y, walked, side }) => {
            const trader = market.book[id];
            return (
              <div key={id} class={`tag ${side}${walked ? " walked" : ""}`} style={{ left: `${x / 10}%`, top: `${y / 10}%` }}>
                <b>{trader.you ? "You" : portName(trader)}</b>
                <span>{walked ? "walks away" : cargoName(trader.holds)}</span>
              </div>
            );
          })}
          {gateIds.map((gate) => {
            const [x, y] = gateAt(gate);
            const shut = closed.includes(gate);
            return (
              <button
                key={gate}
                type="button"
                class={shut ? "gate shut" : "gate"}
                style={{ left: `${x / 10}%`, top: `${y / 10}%` }}
                aria-pressed={shut}
                aria-label={`${gates[gate].name}: ${shut ? "closed" : "open"}`}
                title={`${shut ? "Open" : "Close"} the ${gates[gate].name}`}
                onClick={() => onGate(gate)}
              />
            );
          })}
          {point && pointed !== null && (
            <div class={`card ${berths[pointed][0] > 560 ? "left" : "right"} ${berths[pointed][1] > 620 ? "above" : "below"}`} style={{ left: `${berths[pointed][0] / 10}%`, top: `${berths[pointed][1] / 10}%` }}>
              <b>{portName(point)}</b>
              <p>
                Has {count(point.tonnes)} t of {cargoName(point.holds)}.
              </p>
              <p>{capital(`would take ${point.wants.slice(0, 5).map(cargoName).join(", ")}${point.wants.length > 5 ? " and more" : ""}.`)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
