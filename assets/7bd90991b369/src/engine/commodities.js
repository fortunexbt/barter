/**
 * What can be loaded: 52 Pink Sheet series that have a price every month since
 * January 2003 and can physically travel by sea.
 *
 * Left out on purpose: gold, silver and platinum (a swap for gold is a sale),
 * pipeline gas, averages and indices, the EU and US sugar quota prices, and
 * series the World Bank stopped updating.
 *
 * Prices are the World Bank's. Everything else in this file is my own round
 * number: parcel sizes, densities, freight classes, quality limits, discounts.
 */
                                                                            
                                                                                                          

                              
                                    
                  
               
                             
               
                                                                        
                         
                                                                  
               
                   
 

                            
             
               
                                                                
                 
                                                                           
                 
                     
                                                                                  
                 
                       
 

const q = (
  measure        ,
  unit        ,
  spec        ,
  bad                   ,
  step        ,
  discount        ,
)              => ({ measure, unit, spec, bad, step, discount });

const moisture = (spec        , discount = 0.012) => q("moisture", "%", spec, "above", 0.5, discount);
const ffa = (spec        ) => q("free fatty acid", "%", spec, "above", 0.5, 0.01);
const purity = (measure        , spec        ) => q(measure, "%", spec, "below", 0.01, 0.006);
const nutrient = (measure        , spec        ) => q(measure, "%", spec, "below", 0.5, 0.012);

const make = (
  id        ,
  name        ,
  column        ,
  unit                   ,
  family        ,
  handling          ,
  parcel        ,
  quality             ,
)            => ({ id, name, column, unit, family, handling, parcel, quality });

export const commodities                       = [
  make("brent", "Brent crude", "Crude oil, Brent", "$/bbl", "energy", "tank", 1000, q("sulphur", "%", 0.4, "above", 0.05, 0.01)),
  make("dubai", "Dubai crude", "Crude oil, Dubai", "$/bbl", "energy", "tank", 1000, q("sulphur", "%", 2, "above", 0.1, 0.008)),
  make("wti", "WTI crude", "Crude oil, WTI", "$/bbl", "energy", "tank", 1000, q("sulphur", "%", 0.3, "above", 0.05, 0.01)),
  make("coal-au", "Australian coal", "Coal, Australian", "$/mt", "energy", "bulk", 5000, q("ash", "%", 14, "above", 1, 0.012)),
  make("coal-za", "South African coal", "Coal, South African **", "$/mt", "energy", "bulk", 5000, q("ash", "%", 15, "above", 1, 0.012)),
  make("lng", "LNG", "Liquefied natural gas, Japan", "$/mmbtu", "energy", "gas", 500, q("nitrogen", "%", 1, "above", 0.1, 0.008)),

  make("cocoa", "cocoa beans", "Cocoa", "$/kg", "drinks", "box", 25, moisture(7.5)),
  make("arabica", "arabica coffee", "Coffee, Arabica", "$/kg", "drinks", "box", 18, moisture(12)),
  make("robusta", "robusta coffee", "Coffee, Robusta", "$/kg", "drinks", "box", 18, moisture(12.5)),
  make("tea-lk", "Colombo tea", "Tea, Colombo", "$/kg", "drinks", "box", 12, moisture(7)),
  make("tea-in", "Kolkata tea", "Tea, Kolkata", "$/kg", "drinks", "box", 12, moisture(7)),
  make("tea-ke", "Mombasa tea", "Tea, Mombasa", "$/kg", "drinks", "box", 12, moisture(7)),

  make("coconut-oil", "coconut oil", "Coconut oil", "$/mt", "oils", "tank", 250, ffa(3)),
  make("groundnuts", "groundnuts", "Groundnuts", "$/mt", "oils", "box", 100, q("aflatoxin", "ppb", 10, "above", 1, 0.015)),
  make("fish-meal", "fish meal", "Fish meal", "$/mt", "oils", "bulk", 250, q("protein", "%", 64, "below", 1, 0.015)),
  make("groundnut-oil", "groundnut oil", "Groundnut oil **", "$/mt", "oils", "tank", 250, ffa(1)),
  make("palm-oil", "palm oil", "Palm oil", "$/mt", "oils", "tank", 500, ffa(5)),
  make("palm-kernel-oil", "palm kernel oil", "Palm kernel oil", "$/mt", "oils", "tank", 250, ffa(5)),
  make("soybeans", "soybeans", "Soybeans", "$/mt", "oils", "bulk", 1000, moisture(13)),
  make("soybean-oil", "soybean oil", "Soybean oil", "$/mt", "oils", "tank", 500, ffa(1)),
  make("soybean-meal", "soybean meal", "Soybean meal", "$/mt", "oils", "bulk", 1000, q("protein", "%", 48, "below", 0.5, 0.01)),
  make("rapeseed-oil", "rapeseed oil", "Rapeseed oil", "$/mt", "oils", "tank", 500, ffa(1.75)),
  make("sunflower-oil", "sunflower oil", "Sunflower oil", "$/mt", "oils", "tank", 500, ffa(2)),

  make("maize", "maize", "Maize", "$/mt", "grains", "bulk", 1000, moisture(14.5)),
  make("rice", "Thai rice", "Rice, Thai 5%", "$/mt", "grains", "bulk", 500, q("broken grains", "%", 5, "above", 1, 0.01)),
  make("wheat-srw", "soft red wheat", "Wheat, US SRW", "$/mt", "grains", "bulk", 1000, moisture(13.5)),
  make("wheat-hrw", "hard red wheat", "Wheat, US HRW", "$/mt", "grains", "bulk", 1000, q("protein", "%", 11.5, "below", 0.25, 0.01)),

  make("bananas", "bananas", "Banana, US", "$/kg", "food", "reefer", 100, q("pulp temperature", "C", 13.5, "above", 0.5, 0.02)),
  make("oranges", "oranges", "Orange", "$/kg", "food", "reefer", 100, q("decay", "%", 2, "above", 1, 0.02)),
  make("beef", "frozen beef", "Beef **", "$/kg", "food", "reefer", 25, q("chemical lean", "%", 90, "below", 1, 0.015)),
  make("chicken", "frozen chicken", "Chicken **", "$/kg", "food", "reefer", 25, q("added water", "%", 6, "above", 1, 0.015)),
  make("lamb", "frozen lamb", "Lamb **", "$/kg", "food", "reefer", 25, q("fat cover", "%", 20, "above", 1, 0.012)),
  make("sugar", "raw sugar", "Sugar, world", "$/kg", "food", "bulk", 500, q("polarisation", "deg", 96, "below", 0.25, 0.012)),

  make("logs-cm", "sapele logs", "Logs, Cameroon", "$/cubic meter", "fibre", "break", 500, q("end splits", "%", 5, "above", 1, 0.01)),
  make("logs-my", "meranti logs", "Logs, Malaysian", "$/cubic meter", "fibre", "break", 500, q("end splits", "%", 5, "above", 1, 0.01)),
  make("sawn-cm", "sapele boards", "Sawnwood, Cameroon", "$/cubic meter", "fibre", "break", 250, moisture(18, 0.008)),
  make("sawn-my", "meranti boards", "Sawnwood, Malaysian", "$/cubic meter", "fibre", "break", 250, moisture(15, 0.008)),
  make("cotton", "cotton", "Cotton, A Index", "$/kg", "fibre", "box", 25, q("micronaire", "", 4.9, "above", 0.1, 0.01)),
  make("rubber-tsr", "TSR20 rubber", "Rubber, TSR20 **", "$/kg", "fibre", "box", 20, q("dirt", "%", 0.16, "above", 0.02, 0.012)),
  make("rubber-rss", "RSS3 rubber", "Rubber, RSS3", "$/kg", "fibre", "box", 20, q("mould", "%", 5, "above", 1, 0.012)),

  make("phosphate", "phosphate rock", "Phosphate rock", "$/mt", "fertiliser", "bulk", 5000, nutrient("P2O5", 30)),
  make("dap", "DAP", "DAP", "$/mt", "fertiliser", "bulk", 500, nutrient("P2O5", 46)),
  make("tsp", "TSP", "TSP", "$/mt", "fertiliser", "bulk", 500, nutrient("P2O5", 46)),
  make("urea", "urea", "Urea", "$/mt", "fertiliser", "bulk", 1000, nutrient("nitrogen", 46)),
  make("potash", "potash", "Potassium chloride **", "$/mt", "fertiliser", "bulk", 1000, nutrient("K2O", 60)),

  make("aluminium", "aluminium", "Aluminum", "$/mt", "metals", "break", 100, purity("aluminium", 99.7)),
  make("iron-ore", "iron ore", "Iron ore, cfr spot", "$/dmtu", "metals", "bulk", 5000, q("iron", "%", 62, "below", 0.5, 0.012)),
  make("copper", "copper cathode", "Copper", "$/mt", "metals", "break", 25, purity("copper", 99.99)),
  make("lead", "lead", "Lead", "$/mt", "metals", "break", 100, purity("lead", 99.97)),
  make("tin", "tin", "Tin", "$/mt", "metals", "box", 5, purity("tin", 99.85)),
  make("nickel", "nickel cathode", "Nickel", "$/mt", "metals", "break", 6, purity("nickel", 99.8)),
  make("zinc", "zinc", "Zinc", "$/mt", "metals", "break", 100, purity("zinc", 99.95)),
];

const byId = new Map(commodities.map((commodity) => [commodity.id, commodity]));

export function commodity(id        )            {
  const found = byId.get(id);
  if (!found) throw new Error(`Unknown commodity ${id}`);
  return found;
}

/** Barrels per tonne from API gravity: density = 141.5 / (API + 131.5), 158.987 litres to a barrel. */
const barrelsPerTonne = (api        ) => 1 / (0.158987 * (141.5 / (api + 131.5)));

/** Price units in one tonne. Gravities are the World Bank's; LNG heat and timber densities are mine. */
const unitsPerTonne                                   = {
  brent: barrelsPerTonne(38),
  dubai: barrelsPerTonne(32),
  wti: barrelsPerTonne(40),
  lng: 52,
  "logs-cm": 1 / 0.75,
  "logs-my": 1 / 0.7,
  "sawn-cm": 1 / 0.64,
  "sawn-my": 1 / 0.6,
};

/** Converts a published price into US dollars per tonne. */
export function perTonne(item           , published        )         {
  if (item.unit === "$/mt" || item.unit === "$/dmtu") return published;
  if (item.unit === "$/kg") return published * 1000;
  return published * unitsPerTonne[item.id];
}

/** The share of value left after the discount for a reading. A better reading earns no premium. */
export function qualityFactor(rule             , reading        )         {
  const off = rule.bad === "above" ? reading - rule.spec : rule.spec - reading;
  if (off <= 1e-9) return 1;
  return Math.max(0, 1 - Math.round((off / rule.step) * 1e6) / 1e6 * rule.discount);
}

/** The reading a given number of steps off spec, rounded the way a certificate would print it. */
export function readingAt(rule             , steps        )         {
  const sign = rule.bad === "above" ? 1 : -1;
  return Number((rule.spec + sign * steps * rule.step).toFixed(3));
}
