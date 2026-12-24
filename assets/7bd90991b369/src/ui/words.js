                                                
import { commodity } from "../engine/commodities.js";
import { getPort } from "../engine/ports.js";

export const count = (value        ) => Math.round(value).toLocaleString("en-US");
export const millions = (dollars        ) => `$${(dollars / 1e6).toFixed(dollars >= 99.5e6 ? 0 : 1)}M`;
export const percent = (share        , digits = 0) => `${(share * 100).toFixed(digits)}%`;
export const plural = (n        , one        , many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const portName = (trader        ) => (trader.you ? `You, in ${getPort(trader.port).name}` : getPort(trader.port).name);
export const cargo = (trader        ) => `${count(trader.tonnes)} t of ${commodity(trader.holds).name}`;
export const cargoName = (id        ) => commodity(id).name;
export const capital = (text        ) => text.charAt(0).toUpperCase() + text.slice(1);
export function list(items                   , last = "or")         {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${last} ${items[items.length - 1]}`;
}

/** Paint for each family of cargo, on hatches, tanks and boxes. */
export const paint                                   = {
  energy: "#1d2b36",
  drinks: "#7a3f1d",
  oils: "#f0a21a",
  grains: "#ffd84a",
  food: "#ef6f5b",
  fibre: "#5d8a4a",
  fertiliser: "#f4f1e8",
  metals: "#8fa3b0",
};
export const paintOf = (id        ) => paint[commodity(id).family];
