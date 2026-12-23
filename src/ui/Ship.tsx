import { commodity, type Handling } from "../engine/commodities";
import { paintOf } from "./words";

/** What stands on deck says what kind of cargo is below it. */
function Load({ handling, colour }: { handling: Handling; colour: string }) {
  const slots = [0, 1, 2, 3, 4];
  if (handling === "tank") {
    return (
      <g>
        <path d="M58 50H196M70 50v-7H186v7" fill="none" stroke="#0d1c28" stroke-width="3" />
        {slots.map((i) => <rect key={i} x={66 + i * 26} y={46} width={16} height={8} rx={3} fill={colour} stroke="#0d1c28" stroke-width="1.6" />)}
      </g>
    );
  }
  if (handling === "gas") {
    return <g>{slots.slice(0, 4).map((i) => <path key={i} d={`M${58 + i * 34} 55a15 17 0 0 1 30 0z`} fill={colour} stroke="#0d1c28" stroke-width="2" />)}</g>;
  }
  if (handling === "box" || handling === "reefer") {
    return (
      <g>
        {slots.flatMap((i) => [0, 1, 2].map((row) => (
          <rect key={`${i}${row}`} x={58 + i * 27} y={46 - row * 9} width={25} height={8} fill={(i + row) % 3 === 0 ? colour : handling === "reefer" ? "#fffdf6" : row === 1 ? "#c9d6da" : colour} stroke="#0d1c28" stroke-width="1.3" />
        )))}
      </g>
    );
  }
  return (
    <g>
      {slots.map((i) => <rect key={i} x={58 + i * 28} y={48} width={22} height={7} fill={colour} stroke="#0d1c28" stroke-width="1.6" />)}
      {handling === "break" && [84, 140].map((x) => <path key={x} d={`M${x} 55V24l26 15`} fill="none" stroke="#0d1c28" stroke-width="3" />)}
    </g>
  );
}

/** A ship side-on. Its owner is told by the hull: the emptier it rides, the more red shows. */
export function Ship({ holds, extra }: { holds: string | null; extra: string | null }) {
  return (
    <svg class="ship" viewBox="0 0 240 130" aria-hidden="true">
      {holds && <Load handling={commodity(holds).handling} colour={paintOf(holds)} />}
      {extra && <g transform="translate(0 -28)"><Load handling="box" colour={paintOf(extra)} /></g>}
      <path d="M8 55H232L214 92H20Z" fill="#12222f" />
      <path d="M14.5 72H224L212 106q-3 8-14 8H34q-10 0-12-9Z" fill="#c2371f" />
      <path d="M13.5 70H225" stroke="#fffdf6" stroke-width="2.4" />
      <path d="M14 55V24h26v31zM20 24v-9h12v9z" fill="#fffdf6" stroke="#12222f" stroke-width="2" />
      <path d="M18 31h18" stroke="#12222f" stroke-width="4" />
      {/* Draught marks and load line. */}
      {[77, 84, 91, 98].map((y) => <path key={y} d={`M204 ${y}h${y % 2 ? 5 : 8}`} stroke="#fffdf6" stroke-width="1.8" />)}
      <circle cx="122" cy="82" r="7" fill="none" stroke="#fffdf6" stroke-width="2" />
      <path d="M110 82h24" stroke="#fffdf6" stroke-width="2" />
    </svg>
  );
}
