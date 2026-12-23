/** Longitude and latitude rings, outer ring first. */
export type Polygon = readonly (readonly (readonly [number, number])[])[];

/** Even-odd scanline fill of land polygons onto an equirectangular grid. */
export function rasterise(polygons: readonly Polygon[], cellsPerDegree: number) {
  const width = 360 * cellsPerDegree;
  const height = 180 * cellsPerDegree;
  const grid = new Uint8Array(width * height);
  const crossings: number[][] = Array.from({ length: height }, () => []);
  for (const polygon of polygons) {
    const touched = new Set<number>();
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i += 1) {
        const [x1, y1] = ring[i - 1];
        const [x2, y2] = ring[i];
        const [low, high] = y1 < y2 ? [y1, y2] : [y2, y1];
        const first = Math.max(0, Math.ceil((90 - high) * cellsPerDegree - 0.5));
        const last = Math.min(height - 1, Math.ceil((90 - low) * cellsPerDegree - 0.5) - 1);
        for (let row = first; row <= last; row += 1) {
          const lat = 90 - (row + 0.5) / cellsPerDegree;
          crossings[row].push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
          touched.add(row);
        }
      }
    }
    for (const row of touched) {
      const xs = crossings[row].sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const from = Math.max(0, Math.ceil((xs[i] + 180) * cellsPerDegree - 0.5));
        const to = Math.min(width - 1, Math.floor((xs[i + 1] + 180) * cellsPerDegree - 0.5));
        grid.fill(1, row * width + from, row * width + to + 1);
      }
      crossings[row] = [];
    }
  }
  return {
    isLand(lon: number, lat: number): boolean {
      const x = Math.min(width - 1, Math.max(0, Math.floor((lon + 180) * cellsPerDegree)));
      const y = Math.min(height - 1, Math.max(0, Math.floor((90 - lat) * cellsPerDegree)));
      return grid[y * width + x] === 1;
    },
  };
}
