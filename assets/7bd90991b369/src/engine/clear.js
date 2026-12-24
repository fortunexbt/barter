                                          

/** Trader ids in delivery order: each gives to the next, and the last gives to the first. */
                                     

                           
                         
                                               
                
                                                                                  
                  
                                                                      
                
                
 

/** weights[from][to] in whole numbers, 0 where the delivery is not allowed. */
                                                     

/**
 * Maximum-weight assignment by the Hungarian method with potentials, O(n^3).
 * Every giver gets exactly one receiver; assigning a trader to itself means it
 * keeps its cargo, weight 0. Weights below 0 are forbidden.
 */
function assign(weights              , n        )             {
  const u = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  const match = new Int32Array(n + 1);
  const way = new Int32Array(n + 1);
  const slack = new Float64Array(n + 1);
  const used = new Uint8Array(n + 1);
  for (let row = 1; row <= n; row += 1) {
    match[0] = row;
    let column = 0;
    slack.fill(Number.POSITIVE_INFINITY);
    used.fill(0);
    do {
      used[column] = 1;
      const current = match[column];
      let delta = Number.POSITIVE_INFINITY;
      let nextColumn = 0;
      for (let j = 1; j <= n; j += 1) {
        if (used[j]) continue;
        const weight = weights[(current - 1) * n + j - 1];
        const cost = weight < 0 ? Number.POSITIVE_INFINITY : -weight - u[current] - v[j];
        if (cost < slack[j]) {
          slack[j] = cost;
          way[j] = column;
        }
        if (slack[j] < delta) {
          delta = slack[j];
          nextColumn = j;
        }
      }
      for (let j = 0; j <= n; j += 1) {
        if (used[j]) {
          u[match[j]] += delta;
          v[j] -= delta;
        } else slack[j] -= delta;
      }
      column = nextColumn;
    } while (match[column] !== 0);
    do {
      const previous = way[column];
      match[column] = match[previous];
      column = previous;
    } while (column !== 0);
  }
  const to = new Int32Array(n);
  for (let j = 1; j <= n; j += 1) to[match[j] - 1] = j - 1;
  return to;
}

export function ringsOf(to                   )             {
  const seen = new Set        ();
  const rings             = [];
  for (let start = 0; start < to.length; start += 1) {
    if (seen.has(start)) continue;
    const ring           = [];
    for (let at = start; !seen.has(at); at = to[at]) {
      seen.add(at);
      ring.push(at);
    }
    if (ring.length > 1) rings.push(ring);
  }
  return rings;
}

export const ringWeight = (ring      , weights         )         =>
  ring.reduce((sum, from, i) => sum + weights[from][ring[(i + 1) % ring.length]], 0);

/** The best clearing with no limit on ring length: a single assignment problem. */
function clearUnlimited(weights         )           {
  const n = weights.length;
  const table = new Float64Array(n * n);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) table[i * n + j] = i === j ? 0 : weights[i][j] > 0 ? weights[i][j] : -1;
  }
  const rings = ringsOf(assign(table, n));
  const value = rings.reduce((sum, ring) => sum + ringWeight(ring, weights), 0);
  return { rings, value, proved: true, bound: value, nodes: 1 };
}

                      
                                                                                                         
                       
                                                                              
                              
 

/**
 * The linear relaxation of ring packing: choose fractions of rings so that no
 * trader is used more than once. Revised simplex over the listed rings, with the
 * right-hand side nudged so ties cannot make it cycle.
 */
function relax(rings                 , worth              , alive                   , n        )             {
  const inverse = new Float64Array(n * n);
  const basis = new Int32Array(n).fill(-1);
  const level = new Float64Array(n);
  const prices = new Float64Array(n);
  const column = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    inverse[i * n + i] = 1;
    level[i] = 1 + (((i * 7919) % 1009) + 1) * 1e-8;
  }
  for (let turn = 0; turn < 50_000; turn += 1) {
    let entering = -1;
    let gain = 1e-9;
    for (const index of alive) {
      let reduced = worth[index];
      for (const member of rings[index]) reduced -= prices[member];
      if (reduced > gain) [entering, gain] = [index, reduced];
    }
    // A slack enters when its trader is priced below zero.
    let slack = -1;
    for (let i = 0; i < n; i += 1) if (-prices[i] > gain) [entering, slack, gain] = [-2, i, -prices[i]];
    if (entering === -1) break;

    const members = slack >= 0 ? [slack] : rings[entering];
    for (let i = 0; i < n; i += 1) {
      let sum = 0;
      for (const member of members) sum += inverse[i * n + member];
      column[i] = sum;
    }
    let leaving = -1;
    let ratio = Number.POSITIVE_INFINITY;
    for (let i = 0; i < n; i += 1) {
      if (column[i] > 1e-9 && level[i] / column[i] < ratio) [leaving, ratio] = [i, level[i] / column[i]];
    }
    if (leaving < 0) throw new Error("Ring packing cannot be unbounded");
    const pivot = column[leaving];
    for (let k = 0; k < n; k += 1) inverse[leaving * n + k] /= pivot;
    level[leaving] = ratio;
    for (let i = 0; i < n; i += 1) {
      const factor = column[i];
      if (i === leaving || factor === 0) continue;
      for (let k = 0; k < n; k += 1) inverse[i * n + k] -= factor * inverse[leaving * n + k];
      level[i] -= factor * ratio;
    }
    for (let k = 0; k < n; k += 1) prices[k] += gain * inverse[leaving * n + k];
    basis[leaving] = slack >= 0 ? -1 : entering;
  }
  const shares = new Map                ();
  for (let i = 0; i < n; i += 1) {
    if (basis[i] < 0) continue;
    let share = 0;
    for (let k = 0; k < n; k += 1) share += inverse[i * n + k];
    if (share > 1e-6) shares.set(basis[i], share);
  }
  return { prices, shares };
}

/** The most valuable set of disjoint rings with at most `cap` traders in each. */
export function clearRings(weights         , cap        , nodeLimit         )           {
  if (cap >= weights.length) return clearUnlimited(weights);
  const rings = everyRing(weights, cap);
  return packRings(weights.length, rings, rings.map((ring) => ringWeight(ring, weights)), nodeLimit);
}

/**
 * Picks rings from a list so that no trader is used twice and the total value,
 * in dollars, is as large as it can be. A ring's value can be anything, so this
 * also solves cases an assignment cannot, such as value times the chance of
 * holding together.
 *
 * With rings of three or more this is NP-hard, so it solves the linear
 * relaxation and branches on a ring the relaxation could only take in part. The
 * relaxation's prices bound every branch, so an answer marked `proved` is the
 * best there is.
 */
export function packRings(n        , rings                 , values                   , nodeLimit = 2000)           {
  // Millions of dollars keep the simplex tolerances sensible.
  const worth = Float64Array.from(values, (value) => value / 1e6);
  let best           = [];
  let bestValue = 0;
  let bound = 0;
  let nodes = 0;
  let proved = true;

  const search = (alive                   , taken                   , takenValue        ) => {
    if (nodes >= nodeLimit) {
      proved = false;
      return;
    }
    nodes += 1;
    const { prices, shares } = relax(rings, worth, alive, n);
    const limit = takenValue + prices.reduce((sum, price) => sum + price, 0);
    if (taken.length === 0 && nodes === 1) bound = limit;
    if (limit <= bestValue + 5e-7) return;

    const whole = [...shares].filter(([, share]) => share > 1 - 1e-6).map(([index]) => index);
    const wholeValue = takenValue + whole.reduce((sum, index) => sum + worth[index], 0);
    if (wholeValue > bestValue + 5e-7) [best, bestValue] = [[...taken, ...whole], wholeValue];

    const split = [...shares]
      .filter(([, share]) => share <= 1 - 1e-6)
      .sort((a, b) => b[1] - a[1] || worth[b[0]] - worth[a[0]] || a[0] - b[0])[0];
    if (!split) return;
    const members = new Set(rings[split[0]]);
    search(
      alive.filter((index) => !rings[index].some((member) => members.has(member))),
      [...taken, split[0]],
      takenValue + worth[split[0]],
    );
    search(alive.filter((index) => index !== split[0]), taken, takenValue);
  };
  search(rings.map((_, index) => index), [], 0);

  best.sort((a, b) => rings[a][0] - rings[b][0]);
  const value = best.reduce((sum, index) => sum + values[index], 0);
  return { rings: best.map((index) => rings[index]), value, proved, bound: proved ? value : Math.ceil(bound * 1e6), nodes };
}

/** Every ring with at most `cap` traders, each starting at its lowest id. */
export function everyRing(weights         , cap        )             {
  const n = weights.length;
  const rings             = [];
  const path           = [];
  const inPath = new Uint8Array(n);
  const walk = (start        , at        ) => {
    path.push(at);
    inPath[at] = 1;
    for (let to = start; to < n; to += 1) {
      if (weights[at][to] <= 0) continue;
      if (to === start && path.length > 1) rings.push([...path]);
      else if (to !== start && !inPath[to] && path.length < cap) walk(start, to);
    }
    path.pop();
    inPath[at] = 0;
  };
  for (let start = 0; start < n; start += 1) walk(start, start);
  return rings;
}

/** Delivery weights for a market: what each cargo is worth when it lands. */
export const landedWeights = (market        )             =>
  market.offers.map((row) => row.map((offer) => offer?.landed ?? 0));

/** Choices in strict order: favourite commodity first, then the most valuable cargo of it. */
export function preferences(market        )             {
  return market.book.map((_, to) =>
    market.offers
      .flatMap((row) => row[to] ?? [])
      .sort((a, b) => a.rank - b.rank || b.landed - a.landed || a.from - b.from)
      .map((offer) => offer.from),
  );
}

/**
 * Gale's top trading cycles. Everyone points at whoever holds their favourite
 * cargo still in the room. Some pointers must form a ring; those traders swap
 * and leave, and the rest point again.
 */
export function topTradingCycles(choices                                )             {
  const n = choices.length;
  const gone = new Uint8Array(n);
  const rings             = [];
  const favourite = (who        ) => choices[who].find((from) => !gone[from]) ?? who;
  for (let start = 0; start < n; start += 1) {
    while (!gone[start]) {
      const position = new Map                ();
      const path           = [];
      let at = start;
      while (!position.has(at)) {
        position.set(at, path.length);
        path.push(at);
        at = favourite(at);
      }
      const ring = path.slice(position.get(at));
      for (const member of ring) gone[member] = 1;
      // Pointers run from receiver to giver, so delivery order is the reverse.
      if (ring.length > 1) rings.push(ring.reverse());
    }
  }
  return rings;
}
