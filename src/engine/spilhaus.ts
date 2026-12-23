/**
 * The Spilhaus projection: the whole sphere cut open so that the world ocean is
 * one uninterrupted body of water. It is an oblique Adams "World in a Square II",
 * written here with the lemniscate sine instead of PROJ's series:
 *
 *   rotate the sphere, project stereographically, take a square root (which
 *   opens the cut), map the half plane to the unit disk, then the disk to a
 *   square with the lemniscate integral.
 *
 * Coordinates are in the unit square, x to the right and y down.
 */
export type LonLat = readonly [lon: number, lat: number];
export type XY = readonly [x: number, y: number];
type Complex = readonly [re: number, im: number];

const RAD = Math.PI / 180;
const CENTRE_LAT = -49.56371678 * RAD;
const CENTRE_LON = 66.94970198 * RAD;
const AZIMUTH = 40.17823482 * RAD;

const ALPHA = -Math.asin(Math.cos(CENTRE_LAT) * Math.cos(AZIMUTH));
const LON_0 = CENTRE_LON + Math.atan2(Math.tan(AZIMUTH), -Math.sin(CENTRE_LAT));
const BETA = Math.PI + Math.atan2(-Math.sin(AZIMUTH), -Math.tan(CENTRE_LAT));
const SIN_A = Math.sin(ALPHA);
const COS_A = Math.cos(ALPHA);

/** Half the lemniscate constant: the distance from the centre of the square to a corner. */
const K = 1.3110287771460598;

const mul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: Complex, b: Complex): Complex => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const sqrt = (a: Complex): Complex => {
  const r = Math.hypot(a[0], a[1]);
  const re = Math.sqrt(Math.max(0, (r + a[0]) / 2));
  const im = Math.sqrt(Math.max(0, (r - a[0]) / 2));
  return [re, a[1] < 0 ? -im : im];
};

/** Carlson's symmetric integral RF by duplication, for arguments in the right half plane. */
function carlsonRF(x: Complex, y: Complex, z: Complex): Complex {
  let [a, b, c] = [x, y, z];
  for (let i = 0; i < 28; i += 1) {
    const [ra, rb, rc] = [sqrt(a), sqrt(b), sqrt(c)];
    const [ab, bc, ca] = [mul(ra, rb), mul(rb, rc), mul(rc, ra)];
    const l: Complex = [ab[0] + bc[0] + ca[0], ab[1] + bc[1] + ca[1]];
    a = [(a[0] + l[0]) / 4, (a[1] + l[1]) / 4];
    b = [(b[0] + l[0]) / 4, (b[1] + l[1]) / 4];
    c = [(c[0] + l[0]) / 4, (c[1] + l[1]) / 4];
  }
  return div([1, 0], sqrt([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]));
}

/** Lemniscate sine of a real number and its derivative, through Jacobi functions with m = 1/2. */
function lemniscate(x: number): readonly [value: number, slope: number] {
  const a = [1];
  const c = [Math.SQRT1_2];
  let b = Math.SQRT1_2;
  let n = 0;
  while (Math.abs(c[n]) > 1e-15 && n < 12) {
    const mean = (a[n] + b) / 2;
    c.push((a[n] - b) / 2);
    b = Math.sqrt(a[n] * b);
    a.push(mean);
    n += 1;
  }
  const u = x * Math.SQRT2;
  let phi = 2 ** n * a[n] * u;
  for (let i = n; i > 0; i -= 1) phi = (phi + Math.asin((c[i] / a[i]) * Math.sin(phi))) / 2;
  const sn = Math.sin(phi);
  const cn = Math.cos(phi);
  const dn2 = 1 - (sn * sn) / 2;
  return [sn / Math.sqrt(dn2) / Math.SQRT2, cn / dn2];
}

export function project([lonDeg, latDeg]: LonLat): XY {
  const lon = lonDeg * RAD - LON_0;
  const lat = latDeg * RAD;
  const sinLat = SIN_A * Math.sin(lat) - COS_A * Math.cos(lat) * Math.cos(lon);
  const latS = Math.asin(Math.max(-1, Math.min(1, sinLat)));
  let lonS =
    Math.atan2(Math.cos(lat) * Math.sin(lon), SIN_A * Math.cos(lat) * Math.cos(lon) + COS_A * Math.sin(lat)) + BETA;
  lonS = Math.atan2(Math.sin(lonS), Math.cos(lonS));

  const r = Math.sqrt(Math.tan(Math.PI / 4 - latS / 2));
  const s: Complex = [r * Math.cos(lonS / 2), r * Math.sin(lonS / 2)];
  const w = div([1 - s[0], -s[1]], [1 + s[0], s[1]]);
  const w2 = mul(w, w);
  const z = mul(w, carlsonRF([1 - w2[0], -w2[1]], [1 + w2[0], w2[1]], [1, 0]));

  const x = -z[1];
  const y = z[0];
  return [0.5 - (x + y) / (2 * K), 0.5 - (x - y) / (2 * K)];
}

export function unproject([px, py]: XY): LonLat {
  const sum = (0.5 - px) * 2 * K;
  const difference = (0.5 - py) * 2 * K;
  const x = (sum + difference) / 2;
  const y = (sum - difference) / 2;

  const [u, du] = lemniscate(y);
  const [v, dv] = lemniscate(-x);
  // Addition formula with sl(iv) = i sl(v) and sl'(iv) = sl'(v).
  const w = div([u * dv, v * du], [1 - u * u * v * v, 0]);
  const s = div([1 - w[0], -w[1]], [1 + w[0], w[1]]);
  const latS = Math.PI / 2 - 2 * Math.atan(s[0] * s[0] + s[1] * s[1]);
  const lonS = 2 * Math.atan2(s[1], s[0]) - BETA;

  const sinLat = SIN_A * Math.sin(latS) + COS_A * Math.cos(latS) * Math.cos(lonS);
  const lat = Math.asin(Math.max(-1, Math.min(1, sinLat)));
  const lon =
    LON_0 +
    Math.atan2(Math.cos(latS) * Math.sin(lonS), SIN_A * Math.cos(latS) * Math.cos(lonS) - COS_A * Math.sin(latS));
  return [Math.atan2(Math.sin(lon), Math.cos(lon)) / RAD, lat / RAD];
}
