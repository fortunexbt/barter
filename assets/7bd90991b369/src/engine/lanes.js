import { getPort } from "./ports.js";
                                            

/**
 * A hand-drawn graph of the world's sea lanes. Nodes are waypoints, edges are
 * great circles between them. Edges marked "narrow" are straits, canals and
 * river mouths where the 1:50m coastline is too coarse to check for land.
 */
const nodes = {
  "north-sea": [3.4, 54.6],
  skaw: [10.7, 57.95],
  "great-belt": [11.0, 55.4],
  bornholm: [14.6, 55.0],
  dover: [1.5, 51.05],
  ushant: [-6.0, 48.9],
  finisterre: [-10.0, 43.2],
  "st-vincent": [-9.6, 36.7],
  gibraltar: [-5.4, 35.95],
  alboran: [-1.8, 36.6],
  balearic: [1.2, 38.2],
  bizerte: [10.2, 37.9],
  sicily: [11.6, 37.0],
  malta: [15.6, 35.4],
  kythira: [22.8, 35.9],
  aegean: [25.4, 38.2],
  dardanelles: [25.9, 40.0],
  marmara: [28.2, 40.75],
  bosphorus: [29.2, 41.35],
  "black-sea": [30.6, 43.8],
  crete: [25.0, 34.2],
  "port-said": [32.4, 31.6],
  suez: [32.55, 29.75],
  "red-sea-north": [34.4, 27.3],
  "red-sea-mid": [38.2, 20.6],
  "red-sea-south": [41.2, 15.9],
  "bab-el-mandeb": [43.35, 12.55],
  aden: [47.0, 12.2],
  guardafui: [51.8, 12.6],
  socotra: [55.6, 12.0],
  "ras-al-hadd": [60.4, 22.4],
  "gulf-oman": [57.6, 25.1],
  hormuz: [56.5, 26.5],
  "gulf-persian": [52.8, 26.2],
  gujarat: [68.4, 22.2],
  mumbai: [71.6, 18.6],
  comorin: [76.8, 7.6],
  dondra: [80.6, 5.7],
  bengal: [88.4, 19.6],
  aceh: [94.9, 6.3],
  malacca: [99.4, 4.7],
  "malacca-mid": [100.9, 2.9],
  "malacca-south": [102.4, 1.8],
  singapore: [103.75, 1.18],
  horsburgh: [104.6, 1.4],
  natuna: [109.6, 4.6],
  "con-son": [107.6, 8.6],
  "gulf-siam": [101.6, 10.4],
  "ca-mau": [104.2, 7.6],
  "south-china-sea": [111.4, 12.4],
  macclesfield: [114.6, 17.0],
  "taiwan-south": [118.4, 22.4],
  "taiwan-strait": [119.9, 24.8],
  luzon: [121.2, 20.3],
  "east-china": [122.9, 30.6],
  "yellow-sea": [122.9, 36.2],
  jeju: [126.2, 32.7],
  "korea-strait": [128.9, 34.5],
  osumi: [130.7, 30.8],
  shiono: [135.8, 33.1],
  sagami: [139.7, 34.5],
  boso: [140.6, 34.6],
  sunda: [105.6, -6.0],
  "sunda-south": [104.4, -7.2],
  "java-sea": [106.6, -4.6],
  gelasa: [107.2, -2.6],
  "lombok-south": [115.6, -9.4],
  lombok: [115.75, -8.4],
  makassar: [117.6, -3.4],
  "makassar-north": [119.6, 1.2],
  celebes: [122.2, 4.2],
  mindanao: [126.0, 5.0],
  "philippine-sea": [127.4, 9.6],
  miyako: [125.6, 25.4],
  "north-west-cape": [113.6, -21.2],
  leeuwin: [114.4, -34.9],
  bass: [143.8, -39.6],
  "bass-east": [150.2, -38.0],
  tasman: [153.4, -33.4],
  "coral-sea-south": [154.4, -25.0],
  jomard: [152.1, -11.6],
  "solomon-sea": [153.6, -7.4],
  "st-georges": [153.6, -4.2],
  bismarck: [150.4, 0.6],
  "north-cape": [172.6, -33.8],
  "east-cape": [179.2, -37.2],
  "madagascar-south": [45.0, -27.2],
  "mozambique-north": [42.0, -11.0],
  "mozambique-mid": [41.2, -17.0],
  "mozambique-south": [36.4, -24.8],
  natal: [32.8, -29.4],
  agulhas: [20.0, -35.4],
  "good-hope": [17.6, -34.4],
  zanzibar: [40.4, -5.4],
  somalia: [51.6, 6.0],
  guinea: [4.6, 3.4],
  "cape-palmas": [-7.8, 3.9],
  "cape-verde": [-18.2, 14.8],
  "cap-blanc": [-18.2, 21.0],
  canary: [-13.6, 28.9],
  "cabo-branco": [-34.2, -7.2],
  "sao-roque": [-34.6, -4.6],
  "cabo-frio": [-40.8, -23.4],
  "brazil-south": [-46.4, -25.6],
  "rio-grande": [-50.2, -32.8],
  plate: [-55.0, -35.6],
  horn: [-66.6, -56.6],
  "tierra-del-fuego": [-75.6, -52.8],
  "chile-south": [-76.4, -45.0],
  "chile-north": [-71.6, -23.6],
  peru: [-78.0, -12.4],
  ecuador: [-81.6, -3.4],
  "cape-blanco": [-82.0, -4.6],
  "panama-gulf": [-80.0, 6.8],
  balboa: [-79.5, 8.7],
  colon: [-79.9, 9.6],
  "caribbean-mid": [-74.6, 13.0],
  galleons: [-60.4, 11.2],
  mona: [-67.9, 18.4],
  windward: [-74.2, 20.0],
  "crooked-island": [-74.2, 23.0],
  "florida-strait": [-80.2, 24.2],
  hatteras: [-79.4, 28.6],
  yucatan: [-85.6, 21.8],
  "gulf-mexico": [-89.6, 27.8],
  baja: [-110.8, 22.4],
  "juan-de-fuca": [-125.2, 48.4],
  unimak: [-165.6, 54.0],
  tehuantepec: [-94.6, 13.6],
  corrientes: [-106.6, 18.2],
  california: [-125.4, 36.6],
  "lanka-east": [82.8, 7.4],
  "shark-bay": [112.2, -26.0],
  algoa: [27.4, -34.8],
  "sierra-leone": [-16.4, 8.6],
}                                          ;

                                        

/** Waterways a visitor can close. Tolls are my round figures in dollars per tonne. */
export const gates = {
  suez: { name: "Suez Canal", edge: ["port-said", "suez"], toll: 4 },
  panama: { name: "Panama Canal", edge: ["colon", "balboa"], toll: 4 },
  bab: { name: "Bab el-Mandeb", edge: ["red-sea-south", "bab-el-mandeb"], toll: 0 },
  hormuz: { name: "Strait of Hormuz", edge: ["gulf-oman", "hormuz"], toll: 0 },
  bosphorus: { name: "Bosphorus", edge: ["marmara", "bosphorus"], toll: 0 },
  malacca: { name: "Strait of Malacca", edge: ["malacca-mid", "malacca-south"], toll: 0 },
}                                                                                                   ;

                                        
export const gateIds = Object.keys(gates)            ;

const open                                         = [
  ["north-sea", "skaw"],
  ["dover", "ushant"], ["ushant", "finisterre"], ["finisterre", "st-vincent"], ["st-vincent", "gibraltar"],
  ["st-vincent", "canary"], ["gibraltar", "canary"],
  ["balearic", "bizerte"], ["alboran", "bizerte"], ["malta", "kythira"], ["malta", "crete"], ["crete", "port-said"], ["kythira", "crete"],
  ["bosphorus", "black-sea"],
  ["red-sea-north", "red-sea-mid"], ["red-sea-mid", "red-sea-south"], ["aden", "guardafui"], ["guardafui", "socotra"],
  ["ras-al-hadd", "gulf-oman"], ["ras-al-hadd", "gujarat"], ["ras-al-hadd", "mumbai"], ["gujarat", "mumbai"],
  ["mumbai", "comorin"], ["socotra", "comorin"], ["comorin", "dondra"], ["socotra", "dondra"], ["ras-al-hadd", "comorin"], ["guardafui", "mumbai"],
  ["dondra", "aceh"], ["bengal", "aceh"], ["aceh", "malacca"],
  ["horsburgh", "natuna"], ["horsburgh", "con-son"], ["horsburgh", "ca-mau"], ["ca-mau", "gulf-siam"], ["ca-mau", "con-son"], ["con-son", "south-china-sea"],
  ["natuna", "south-china-sea"], ["natuna", "con-son"], ["south-china-sea", "macclesfield"], ["macclesfield", "taiwan-south"], ["macclesfield", "luzon"],
  ["taiwan-strait", "east-china"], ["luzon", "miyako"], ["luzon", "osumi"], ["miyako", "east-china"], ["miyako", "jeju"], ["miyako", "osumi"], ["miyako", "yellow-sea"],
  ["east-china", "yellow-sea"], ["east-china", "jeju"], ["yellow-sea", "jeju"], ["jeju", "korea-strait"], ["jeju", "osumi"], ["east-china", "osumi"], ["osumi", "shiono"], ["shiono", "sagami"], ["miyako", "shiono"],
  ["java-sea", "gelasa"], ["gelasa", "horsburgh"], ["sunda-south", "sunda"], ["java-sea", "natuna"],
  ["lombok", "makassar"], ["makassar", "makassar-north"], ["makassar-north", "celebes"], ["celebes", "mindanao"], ["mindanao", "philippine-sea"], ["philippine-sea", "miyako"], ["philippine-sea", "osumi"], ["philippine-sea", "shiono"], ["philippine-sea", "luzon"],
  ["lombok-south", "north-west-cape"], ["north-west-cape", "sunda-south"], ["leeuwin", "bass"], ["bass-east", "tasman"], ["leeuwin", "sunda-south"],
  ["tasman", "coral-sea-south"], ["coral-sea-south", "jomard"], ["solomon-sea", "st-georges"], ["st-georges", "bismarck"], ["bismarck", "philippine-sea"], ["bismarck", "miyako"], ["bismarck", "shiono"], ["bismarck", "boso"],
  ["tasman", "north-cape"], ["bass-east", "north-cape"], ["north-cape", "east-cape"], ["coral-sea-south", "north-cape"], ["north-cape", "solomon-sea"], ["north-cape", "boso"], ["east-cape", "panama-gulf"], ["east-cape", "peru"], ["east-cape", "chile-south"], ["east-cape", "horn"], ["east-cape", "baja"], ["east-cape", "juan-de-fuca"],
  ["agulhas", "good-hope"], ["natal", "mozambique-south"], ["mozambique-south", "mozambique-mid"], ["mozambique-mid", "mozambique-north"], ["mozambique-north", "zanzibar"], ["zanzibar", "somalia"], ["somalia", "guardafui"], ["zanzibar", "comorin"], ["zanzibar", "dondra"], ["somalia", "comorin"], ["somalia", "socotra"],
  ["natal", "madagascar-south"], ["agulhas", "madagascar-south"], ["madagascar-south", "sunda-south"], ["madagascar-south", "dondra"], ["madagascar-south", "aceh"], ["madagascar-south", "lombok-south"], ["agulhas", "leeuwin"], ["agulhas", "sunda-south"], ["madagascar-south", "comorin"], ["madagascar-south", "north-west-cape"],
  ["mozambique-north", "ras-al-hadd"], ["zanzibar", "mumbai"], ["mozambique-north", "dondra"],
  ["good-hope", "guinea"], ["good-hope", "cape-palmas"], ["guinea", "cape-palmas"], ["cape-verde", "cap-blanc"], ["cap-blanc", "canary"], ["good-hope", "cape-verde"],
  ["cape-verde", "sao-roque"], ["cap-blanc", "sao-roque"], ["sao-roque", "cabo-branco"], ["cabo-branco", "cabo-frio"], ["cabo-frio", "brazil-south"], ["brazil-south", "rio-grande"], ["rio-grande", "plate"], ["plate", "horn"], ["cabo-frio", "rio-grande"],
  ["horn", "tierra-del-fuego"], ["tierra-del-fuego", "chile-south"], ["chile-south", "chile-north"], ["chile-north", "peru"], ["peru", "cape-blanco"], ["cape-blanco", "ecuador"], ["ecuador", "panama-gulf"], ["cape-blanco", "panama-gulf"],
  ["good-hope", "brazil-south"], ["good-hope", "plate"], ["good-hope", "cabo-frio"], ["good-hope", "cabo-branco"], ["good-hope", "sao-roque"], ["good-hope", "horn"], ["agulhas", "plate"], ["cape-palmas", "cabo-branco"], ["cape-palmas", "sao-roque"], ["guinea", "cabo-branco"],
  ["sao-roque", "galleons"], ["galleons", "caribbean-mid"], ["caribbean-mid", "colon"], ["caribbean-mid", "mona"], ["caribbean-mid", "windward"], ["colon", "windward"], ["colon", "mona"], ["colon", "yucatan"], ["caribbean-mid", "yucatan"], ["windward", "crooked-island"],
  ["mona", "ushant"], ["mona", "finisterre"], ["mona", "st-vincent"], ["mona", "canary"], ["mona", "cape-verde"], ["crooked-island", "ushant"], ["crooked-island", "finisterre"], ["crooked-island", "st-vincent"], ["crooked-island", "canary"],
  ["cape-verde", "galleons"], ["cape-palmas", "galleons"],
  ["hatteras", "ushant"], ["hatteras", "finisterre"], ["hatteras", "st-vincent"], ["hatteras", "canary"], ["hatteras", "cape-verde"],
  ["florida-strait", "gulf-mexico"], ["yucatan", "gulf-mexico"], ["yucatan", "florida-strait"],
  ["panama-gulf", "tehuantepec"], ["baja", "boso"], ["baja", "peru"], ["panama-gulf", "north-cape"], 
  ["juan-de-fuca", "boso"], ["juan-de-fuca", "unimak"], ["unimak", "boso"], ["juan-de-fuca", "bismarck"], ["boso", "chile-north"], ["boso", "peru"], ["boso", "horn"], ["bismarck", "peru"], ["bismarck", "panama-gulf"],
  ["bass-east", "horn"], ["bass", "agulhas"], ["finisterre", "canary"], ["st-vincent", "sao-roque"], ["canary", "sao-roque"], ["ushant", "sao-roque"],
  ["socotra", "ras-al-hadd"], ["dondra", "lanka-east"], ["lanka-east", "bengal"], ["north-west-cape", "shark-bay"], ["shark-bay", "leeuwin"],
  ["natal", "algoa"], ["algoa", "agulhas"], ["cape-palmas", "sierra-leone"], ["sierra-leone", "cape-verde"],
  ["tehuantepec", "corrientes"], ["corrientes", "baja"], ["baja", "california"], ["california", "juan-de-fuca"], ["california", "boso"],
];

const narrow                                         = [
  ["north-sea", "dover"],
  ["skaw", "great-belt"], ["great-belt", "bornholm"],
  ["gibraltar", "alboran"], ["alboran", "balearic"], ["bizerte", "sicily"], ["sicily", "malta"],
  ["kythira", "aegean"], ["crete", "aegean"], ["aegean", "dardanelles"], ["dardanelles", "marmara"],
  ["suez", "red-sea-north"], ["bab-el-mandeb", "aden"], ["hormuz", "gulf-persian"],
  ["malacca", "malacca-mid"], ["malacca-south", "singapore"], ["singapore", "horsburgh"],
  ["taiwan-south", "taiwan-strait"], ["sagami", "boso"], ["sunda", "java-sea"], ["lombok-south", "lombok"],
  ["bass", "bass-east"], ["jomard", "solomon-sea"],
  ["panama-gulf", "balboa"], ["crooked-island", "hatteras"], ["florida-strait", "hatteras"], ["crooked-island", "florida-strait"],
];

const RAD = Math.PI / 180;
const EARTH_NM = 6371.0088 / 1.852;

export function greatCircleNm(a        , b        )         {
  const h =
    Math.sin(((b[1] - a[1]) * RAD) / 2) ** 2 +
    Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2;
  return 2 * EARTH_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Points along a great circle, both ends included, no more than `stepNm` apart. */
export function greatCircle(a        , b        , stepNm        )           {
  const distance = greatCircleNm(a, b);
  const steps = Math.max(1, Math.ceil(distance / stepNm));
  const angle = distance / EARTH_NM;
  const unit = ([lon, lat]        ) => [
    Math.cos(lat * RAD) * Math.cos(lon * RAD),
    Math.cos(lat * RAD) * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
  ];
  const [u, v] = [unit(a), unit(b)];
  return Array.from({ length: steps + 1 }, (_, i)         => {
    if (i === 0) return a;
    if (i === steps) return b;
    const f = i / steps;
    const [p, q] = [Math.sin((1 - f) * angle) / Math.sin(angle), Math.sin(f * angle) / Math.sin(angle)];
    const [x, y, z] = [p * u[0] + q * v[0], p * u[1] + q * v[1], p * u[2] + q * v[2]];
    return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
  });
}

                       
               
             
             
                  
                
 

export const laneNodes                                   = nodes;

export const lanes                  = [
  ...open.map(([from, to]) => ({ from, to, narrow: false })),
  ...narrow.map(([from, to]) => ({ from, to, narrow: true })),
  ...gateIds.map((gate) => ({ from: gates[gate].edge[0], to: gates[gate].edge[1], narrow: true, gate })),
].map((lane) => ({ ...lane, nm: greatCircleNm(nodes[lane.from], nodes[lane.to]) }));

                          
             
                                          
                         
                           
               
 

/** Shortest sea passages between ports with some gates closed. Results are cached per instance. */
export class SeaChart {
           closed                     ;
                   links = new Map                ();
                   trees = new Map                                                                       ();
                   passages = new Map                        ();

  constructor(closed                   = []) {
    this.closed = new Set(closed);
    const link = (from        , lane      ) => {
      const list = this.links.get(from);
      if (list) list.push(lane);
      else this.links.set(from, [lane]);
    };
    for (const lane of lanes) {
      if (lane.gate && this.closed.has(lane.gate)) continue;
      link(lane.from, lane);
      link(lane.to, { ...lane, from: lane.to, to: lane.from });
    }
  }

          tree(origin        ) {
    const cached = this.trees.get(origin);
    if (cached) return cached;
    const start = getPort(origin);
    const best = new Map                                                          ();
    const done = new Set        ();
    for (const node of start.lanes) best.set(node, { nm: greatCircleNm(start.at, laneNodes[node]), back: null });
    for (;;) {
      let current                    ;
      let distance = Number.POSITIVE_INFINITY;
      for (const [node, entry] of best) {
        if (!done.has(node) && entry.nm < distance) [current, distance] = [node, entry.nm];
      }
      if (current === undefined) break;
      done.add(current);
      for (const lane of this.links.get(current) ?? []) {
        const nm = distance + lane.nm;
        if (nm < (best.get(lane.to)?.nm ?? Number.POSITIVE_INFINITY)) best.set(lane.to, { nm, back: current, lane });
      }
    }
    this.trees.set(origin, best);
    return best;
  }

  /** The shortest passage, or null when closed gates leave no way through. */
  passage(from        , to        )                 {
    const key = `${from}>${to}`;
    const cached = this.passages.get(key);
    if (cached !== undefined) return cached;
    const tree = this.tree(from);
    const end = getPort(to);
    let last                = null;
    let nm = Number.POSITIVE_INFINITY;
    for (const node of end.lanes) {
      const total = (tree.get(node)?.nm ?? Number.POSITIVE_INFINITY) + greatCircleNm(laneNodes[node], end.at);
      if (total < nm) [last, nm] = [node, total];
    }
    let passage                 = null;
    if (last !== null) {
      const via           = [];
      const through           = [];
      for (let node                = last; node !== null; ) {
        const entry                                                   = tree.get(node);
        via.unshift(node);
        if (entry?.lane?.gate) through.unshift(entry.lane.gate);
        node = entry?.back ?? null;
      }
      passage = { nm, via, gates: through, toll: through.reduce((sum, gate) => sum + gates[gate].toll, 0) };
    }
    this.passages.set(key, passage);
    return passage;
  }
}
