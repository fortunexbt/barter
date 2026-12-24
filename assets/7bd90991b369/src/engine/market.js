import { cargoValue,             } from "./book.js";
import { commodity,               } from "./commodities.js";
import { SeaChart,                           } from "./lanes.js";

/** Dollars per tonne to load and discharge, and per tonne per 1,000 nautical miles. My round figures. */
export const freightRates                                                             = {
  bulk: { port: 8, haul: 2.6 },
  tank: { port: 7, haul: 2.6 },
  gas: { port: 12, haul: 6 },
  break: { port: 22, haul: 6 },
  box: { port: 35, haul: 9 },
  reefer: { port: 60, haul: 16 },
};

/** Whole dollars to move a trader's cargo along a passage. */
export function freightUsd(trader        , passage         )         {
  const rate = freightRates[commodity(trader.holds).handling];
  return Math.round(trader.tonnes * (rate.port + (rate.haul * passage.nm) / 1000 + passage.toll));
}

                        
                
                                                                                         
                    
                            
 

/** One cargo that could go to one trader. */
                        
               
             
                   
                  
                                                                                       
                 
                                                                               
               
 

                         
                          
               
                                    
                           
                                                                
                                                 
 

/** True when what lands is close enough to what was given. */
export const acceptable = (landed        , given        , tolerance        )          =>
  landed >= given * (1 - tolerance);

const charts = new Map                  ();
export function chartFor(closed                   )           {
  const key = [...closed].sort().join();
  let chart = charts.get(key);
  if (!chart) {
    chart = new SeaChart(closed);
    charts.set(key, chart);
  }
  return chart;
}

export function openMarket(book                   , terms       )         {
  const chart = chartFor(terms.closed);
  const given = book.map((trader) => cargoValue(trader, terms.month));
  const offers = book.map((from, i) =>
    book.map((to, j)               => {
      if (i === j) return null;
      const rank = to.wants.indexOf(from.holds);
      if (rank < 0) return null;
      const passage = chart.passage(from.port, to.port);
      if (!passage) return null;
      const freight = freightUsd(from, passage);
      const landed = given[i] - freight;
      if (landed <= 0 || !acceptable(landed, given[j], terms.tolerance)) return null;
      return { from: i, to: j, passage, freight, landed, rank };
    }),
  );
  return { book, terms, given, offers };
}
