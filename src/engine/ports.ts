import type { LonLat } from "./spilhaus.ts";

/**
 * Forty-seven load and discharge ports. Trade lists are a sketch from general
 * knowledge of who ships what, not customs data, and berths are approximate.
 */
export interface Port {
  id: string;
  name: string;
  at: LonLat;
  /** Sea-lane nodes a ship reaches first after dropping the pilot. */
  lanes: readonly string[];
  ships: readonly string[];
  needs: readonly string[];
}

const port = (
  id: string,
  name: string,
  lon: number,
  lat: number,
  lanes: string,
  ships: string,
  needs: string,
): Port => ({
  id,
  name,
  at: [lon, lat],
  lanes: lanes.split(" "),
  ships: ships.split(" "),
  needs: needs.split(" "),
});

export const ports: readonly Port[] = [
  port("santos", "Santos", -46.3, -24.1, "brazil-south", "soybeans sugar arabica soybean-meal beef chicken cotton", "urea potash dap wheat-hrw brent copper"),
  port("paranagua", "Paranaguá", -48.2, -25.7, "brazil-south", "soybeans chicken maize soybean-oil", "potash tsp urea phosphate wheat-srw"),
  port("tubarao", "Tubarão", -40.1, -20.4, "cabo-frio cabo-branco", "iron-ore arabica", "coal-au wheat-hrw potash rice"),
  port("buenos-aires", "Buenos Aires", -57.6, -34.8, "plate", "maize soybean-meal soybean-oil beef wheat-hrw", "urea dap iron-ore lng bananas robusta"),
  port("antofagasta", "Antofagasta", -70.6, -23.6, "chile-north", "copper", "coal-au maize sugar rice wti beef"),
  port("callao", "Callao", -77.3, -12.1, "peru", "zinc copper fish-meal lead", "wheat-hrw soybean-oil maize urea rice"),
  port("guayaquil", "Guayaquil", -81.1, -2.9, "ecuador", "bananas cocoa fish-meal", "wheat-srw soybean-meal urea potash palm-oil"),
  port("cartagena", "Cartagena", -75.8, 10.4, "colon caribbean-mid", "arabica bananas", "maize wheat-hrw soybean-meal rice lng"),
  port("new-orleans", "New Orleans", -89.4, 28.8, "gulf-mexico", "soybeans maize wheat-srw wheat-hrw soybean-meal rice", "urea potash arabica robusta bananas rubber-tsr sugar zinc"),
  port("houston", "Houston", -94.6, 29.2, "gulf-mexico", "wti lng wheat-hrw cotton dap", "aluminium copper arabica sawn-my iron-ore coconut-oil"),
  port("vancouver", "Vancouver", -123.4, 49.2, "juan-de-fuca", "potash wheat-hrw rapeseed-oil copper", "phosphate rice robusta tea-in rubber-rss bananas"),

  port("bergen", "Bergen", 4.8, 60.4, "north-sea", "brent aluminium fish-meal", "soybean-meal wheat-srw oranges bananas maize"),
  port("rotterdam", "Rotterdam", 3.9, 52.0, "dover north-sea", "rapeseed-oil sunflower-oil aluminium", "palm-oil soybeans soybean-meal cocoa oranges iron-ore groundnuts tin"),
  port("hamburg", "Hamburg", 8.2, 54.1, "north-sea", "wheat-srw rapeseed-oil copper", "arabica robusta tea-lk cocoa bananas copper rubber-tsr coconut-oil"),
  port("gdansk", "Gdańsk", 18.9, 54.6, "bornholm", "wheat-srw copper", "brent wti soybean-meal phosphate oranges lng"),
  port("valencia", "Valencia", -0.1, 39.4, "alboran balearic", "oranges zinc", "maize cotton lng sunflower-oil robusta"),
  port("jorf-lasfar", "Jorf Lasfar", -8.8, 33.3, "st-vincent canary", "phosphate dap tsp oranges", "wheat-srw wheat-hrw sugar tea-lk sunflower-oil soybean-meal"),
  port("odesa", "Odesa", 31.0, 46.2, "black-sea", "sunflower-oil maize wheat-srw", "urea coal-za oranges fish-meal robusta dubai"),
  port("constanta", "Constanța", 28.9, 44.1, "black-sea", "wheat-srw maize sunflower-oil", "iron-ore phosphate brent robusta soybean-meal"),
  port("izmir", "Izmir", 26.6, 38.6, "aegean", "cotton aluminium", "wheat-srw sunflower-oil coal-za cocoa soybeans zinc"),
  port("alexandria", "Alexandria", 29.8, 31.3, "crete port-said", "oranges urea cotton phosphate", "wheat-srw wheat-hrw maize sunflower-oil tea-ke sawn-cm beef"),

  port("abidjan", "Abidjan", -4.0, 5.1, "cape-palmas", "cocoa robusta rubber-tsr palm-oil", "rice wheat-srw brent fish-meal urea chicken"),
  port("lagos", "Lagos", 3.4, 6.2, "guinea", "brent lng cocoa groundnuts", "wheat-hrw rice sugar chicken palm-oil dap"),
  port("douala", "Douala", 8.9, 3.6, "guinea", "logs-cm sawn-cm cocoa bananas", "rice wheat-srw chicken palm-oil sugar tsp"),
  port("dakar", "Dakar", -17.7, 14.6, "cape-verde", "groundnuts groundnut-oil phosphate", "rice wheat-srw sugar tea-in lng"),
  port("richards-bay", "Richards Bay", 32.3, -28.9, "natal", "coal-za aluminium", "rice wheat-hrw palm-oil dubai chicken sunflower-oil"),
  port("mombasa", "Mombasa", 39.9, -4.1, "zanzibar", "tea-ke arabica", "wheat-hrw rice palm-oil dap sugar dubai"),
  port("dar", "Dar es Salaam", 39.6, -6.8, "zanzibar", "copper cotton robusta", "wheat-srw palm-oil urea sugar rice"),

  port("ras-laffan", "Ras Laffan", 51.8, 25.9, "gulf-persian", "lng urea aluminium", "chicken lamb rice iron-ore bananas maize"),
  port("fujairah", "Fujairah", 56.6, 25.2, "gulf-oman", "dubai aluminium urea", "tea-lk rice lamb sugar oranges"),
  port("mundra", "Mundra", 69.5, 22.6, "gujarat", "cotton groundnut-oil groundnuts zinc rice", "dubai palm-oil potash phosphate coal-za sunflower-oil dap"),
  port("colombo", "Colombo", 79.6, 6.9, "dondra comorin", "tea-lk rubber-rss coconut-oil", "wheat-hrw dubai sugar urea rice lng"),
  port("kolkata", "Haldia", 88.1, 21.3, "bengal", "tea-in iron-ore", "soybean-oil palm-oil potash coal-au logs-my dap"),
  port("chattogram", "Chattogram", 91.6, 22.0, "bengal", "tea-in", "cotton wheat-srw soybean-oil sugar tsp lng"),

  port("belawan", "Belawan", 98.8, 4.0, "malacca", "palm-oil palm-kernel-oil rubber-tsr arabica", "phosphate soybean-meal wheat-hrw potash beef"),
  port("singapore", "Singapore", 103.8, 1.2, "singapore", "tin rubber-tsr rubber-rss", "beef lamb dubai chicken bananas copper lng"),
  port("laem-chabang", "Laem Chabang", 100.7, 13.0, "gulf-siam", "rice sugar rubber-rss tin chicken", "dubai soybean-meal potash fish-meal wheat-srw copper"),
  port("vung-tau", "Vung Tau", 107.1, 10.2, "con-son", "robusta rice rubber-rss", "cotton coal-au soybean-meal maize beef zinc"),
  port("bintulu", "Bintulu", 112.9, 3.4, "natuna", "logs-my sawn-my palm-oil lng", "wheat-hrw phosphate beef sugar rice tsp"),
  port("davao", "Davao", 125.7, 6.0, "mindanao", "bananas coconut-oil nickel", "wheat-srw soybean-meal coal-au urea beef dubai"),

  port("qingdao", "Qingdao", 120.6, 35.8, "yellow-sea", "aluminium tsp dap", "iron-ore soybeans copper dubai rubber-tsr coal-au nickel logs-cm groundnut-oil"),
  port("shanghai", "Shanghai", 121.9, 31.3, "east-china", "aluminium urea tin", "copper soybeans cotton nickel beef lng"),
  port("busan", "Busan", 129.1, 35.0, "korea-strait", "zinc lead", "lead maize coal-au dubai cotton iron-ore bananas rapeseed-oil"),
  port("yokohama", "Yokohama", 139.8, 34.9, "sagami", "nickel copper", "lng maize coal-au logs-my soybeans arabica sawn-cm bananas"),

  port("port-hedland", "Port Hedland", 118.5, -20.0, "north-west-cape lombok-south", "iron-ore lng", "tsp dap aluminium robusta dubai"),
  port("newcastle", "Newcastle", 152.0, -32.9, "tasman coral-sea-south", "coal-au beef aluminium wheat-hrw", "dap tsp robusta palm-oil sawn-my rubber-tsr urea"),
  port("tauranga", "Tauranga", 176.4, -37.4, "east-cape", "lamb beef", "tsp potash bananas soybean-meal dubai palm-kernel-oil"),
];

const byId = new Map(ports.map((entry) => [entry.id, entry]));

export function getPort(id: string): Port {
  const found = byId.get(id);
  if (!found) throw new Error(`Unknown port ${id}`);
  return found;
}
