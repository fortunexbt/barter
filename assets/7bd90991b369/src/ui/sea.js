import { gateIds, gates,             } from "../engine/lanes.js";
                                                
                                                  
import { standsAt,               } from "../app/solve.js";
import { arrange, button, el, remember, rows, say, set, soon, svg } from "./dom.js";
import { along, gateAt, portAt, SQUARE, track,            } from "./routes.js";
import { startWater,            } from "./water.js";
import { capital, cargo, cargoName, count, paintOf, portName } from "./words.js";

               
               
             
               
 
/** Left, top, right, bottom. */
                                                     
const overlap = (a     , b     ) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const LANES = [0, 5, -5, 10, -10, 15, -15];

function legsOf(market        , view          , lane        )        {
  return view.ring.map((from, i) => {
    const to = view.ring[(i + 1) % view.ring.length];
    const offer = market.offers[from][to];
    if (!offer) throw new Error("A chosen ring holds a refused delivery");
    return { from, to, route: track(market.book[from].port, market.book[to].port, offer.passage, LANES[lane % LANES.length]) };
  });
}

function drawShip(context                          , length        , hatch        ) {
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

                 
                 
                             
                                 
                
                            
                 
 
                                             
                                       

/** Names of the chosen ring, each put where it covers the others least on both a phone and a wide screen. */
function tagsOf({ market, selected, after }       , berths                  ) {
  const placed          = [];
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
    ]         ;
    const sides = x > 640 ? ["left", "left above", "left under", "right", "right above", "right under"] : ["right", "right above", "right under", "left", "left above", "left under"];
    const tries = sides.map((side, order) => {
      const boxes = shapes.map(([gap, width, height])      => {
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
}

/** Sails the ships along their ropes until told to stop. */
function sail(canvas                   , rings                  , { market, selected, after, still }       ) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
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
  const draw = (now        ) => {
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
}

export function sea(onSelect                       , onGate                        ) {
  const deck = el("canvas", { class: "deck" });
  const fleet = el("canvas", { class: "fleet" });
  const ropes = svg("svg", { class: "ropes", viewBox: `0 0 ${SQUARE} ${SQUARE}`, "aria-hidden": "true" });
  const marks = el("div", { class: "marks" });
  const stage = el("div", { class: "square" }, ropes, fleet, marks);
  const spot = ([x, y]       ) => `left:${x / 10}%;top:${y / 10}%`;

  let now       ;
  let pointed                = null;
  let busy = new Map                ();
  const roped = remember         ();
  const rings = () => roped([now.market, now.views], () => now.views.map((view, lane) => ({ view, legs: legsOf(now.market, view, lane) })));
  const moored = remember         ();
  // Two traders can share a port. Stand the second one a little way off.
  const berths = () =>
    moored([now.market], () => {
      const seen = new Map                ();
      return now.market.book.map((trader) => {
        const [x, y] = portAt(trader.port);
        const nth = seen.get(trader.port) ?? 0;
        seen.set(trader.port, nth + 1);
        return [x + nth * 11, y + nth * 7]         ;
      });
    });

  const ropeRows = rows(({ view, legs }       ) => {
    const drawn = legs.map(({ from }, i) => {
      const path = svg("path", { id: `leg-${from}`, pathLength: 1 });
      const [reach, casing, strand, lay] = ["reach", "casing", "strand", "lay"].map((name) => svg("use", { class: name, href: `#leg-${from}` }));
      return { node: svg("g", { style: `--turn:${i}` }, path, reach, casing, strand, lay), path, lay };
    });
    const node = svg("g", {}, ...drawn.map((leg) => leg.node));
    // The port buttons do the same from the keyboard.
    node.addEventListener("click", () => onSelect(view.key));
    return { node, drawn };
  }, ({ view }) => view.key);
  const berthRows = rows((_        , id) => {
    const node = button({}, () => {
      const key = busy.get(id);
      if (key) onSelect(key);
    });
    const point = (at               ) => () => {
      pointed = at;
      refresh();
    };
    for (const event of ["pointerenter", "focus"]) node.addEventListener(event, point(id));
    for (const event of ["pointerleave", "blur"]) node.addEventListener(event, point(null));
    return { node };
  });
  const tagRows = rows((_                                   ) => {
    const [name, detail] = [el("b"), el("span")];
    return { node: el("div", {}, name, detail), name, detail };
  }, ({ id }) => id);
  const gateRows = rows((gate        ) => ({ node: button({ style: spot(gateAt(gate)) }, () => onGate(gate)) }));
  const card = el("div");

  const show = () => {
    const { market, views, selected, after, closed } = now;
    const { book } = market;
    const spots = berths();
    busy = new Map(views.flatMap((view) => view.ring.map((id) => [id, view.key]         )));

    // The chosen ring is drawn last, on top.
    const inOrder = [...rings()].sort((a, b) => Number(a.view.key === selected?.key) - Number(b.view.key === selected?.key));
    const strung = ropeRows(inOrder, ({ node, drawn }, { view, legs }) => {
      const snapped = !standsAt(view, after);
      set(node, { class: `rope${view.key === selected?.key ? " chosen" : ""}${snapped ? " snapped" : ""}` });
      for (const [i, { from, to, route }] of legs.entries()) {
        const parted = snapped && view.snaps?.trader === from ? " out" : snapped && view.snaps?.trader === to ? " in" : "";
        set(drawn[i].node, { class: `leg${parted}` });
        set(drawn[i].path, { d: route.d });
        set(drawn[i].lay, { style: `--length:${1 / route.length}` });
      }
    });
    arrange(ropes, strung);

    const ports = berthRows(book, ({ node }, trader, id) => {
      const key = busy.get(id);
      const view = views.find((entry) => entry.key === key);
      const walked = view && !standsAt(view, after) && view.snaps?.trader === id;
      set(node, {
        class: `berth${key ? " in" : ""}${key && key === selected?.key ? " chosen" : ""}${walked ? " walked" : ""}${trader.you ? " you" : ""}`,
        style: `${spot(spots[id])};--paint:${paintOf(trader.holds)}`,
        "aria-label": `${portName(trader)}: ${cargo(trader)}. ${key ? (walked ? "Walked away" : "In a ring") : "Not in a ring"}`,
      });
    });
    const tags = tagRows(tagsOf(now, spots), ({ node, name, detail }, { id, x, y, walked, side }) => {
      const trader = book[id];
      set(node, { class: `tag ${side}${walked ? " walked" : ""}`, style: spot([x, y]) });
      say(name, trader.you ? "You" : portName(trader));
      say(detail, walked ? "walks away" : cargoName(trader.holds));
    });
    const straits = gateRows(gateIds, ({ node }, gate) => {
      const shut = closed.includes(gate);
      set(node, { class: shut ? "gate shut" : "gate", "aria-pressed": String(shut), "aria-label": `${gates[gate].name}: ${shut ? "closed" : "open"}`, title: `${shut ? "Open" : "Close"} the ${gates[gate].name}` });
    });
    const point = pointed === null ? undefined : book[pointed];
    if (point) {
      const at = spots[book.indexOf(point)];
      set(card, { class: `card ${at[0] > 560 ? "left" : "right"} ${at[1] > 620 ? "above" : "below"}`, style: spot(at) });
      say(card,
        el("b", {}, portName(point)),
        el("p", {}, `Has ${count(point.tonnes)} t of ${cargoName(point.holds)}.`),
        el("p", {}, capital(`would take ${point.wants.slice(0, 5).map(cargoName).join(", ")}${point.wants.length > 5 ? " and more" : ""}.`)),
      );
    }
    arrange(marks, [...ports, ...tags, ...straits, point && card]);
  };
  const refresh = soon(show);

  // The deck and the ships, started again when what they draw is another thing.
  let started = false;
  let water               = null;
  let stopDeck = () => {};
  let stopFleet = () => {};
  const flood = remember      ();
  const launch = remember      ();
  const pour = () => {
    stopDeck();
    let gone = false;
    const field = new Image();
    const place = () => {
      const outer = deck.getBoundingClientRect();
      const inner = stage.getBoundingClientRect();
      water?.place({ left: inner.left - outer.left, top: inner.top - outer.top, side: inner.width });
    };
    field.onload = () => {
      if (gone) return;
      water = startWater(deck, field, now.still, () => set(deck, { class: "deck lit" }));
      place();
    };
    field.src = "/barter/sea.png";
    const observer = new ResizeObserver(place);
    observer.observe(deck);
    observer.observe(stage);
    stopDeck = () => {
      gone = true;
      observer.disconnect();
      water?.stop();
      water = null;
    };
  };
  const draw = () => {
    if (!started) return;
    flood([now.still], pour);
    launch([rings(), now.selected, now.after, now.still], () => {
      stopFleet();
      stopFleet = sail(fleet, rings(), now);
    });
  };

  return {
    node: el("div", { class: "sea" }, deck, stage),
    update(next       ) {
      now = next;
      show();
      draw();
    },
    /** Starts drawing. Needs the canvases on the page, for their size. */
    start() {
      started = true;
      draw();
    },
  };
}
