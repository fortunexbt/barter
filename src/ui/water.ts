/** The deck and the sea cut into it, drawn by one full-screen WebGL2 triangle. */
const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D field;
uniform vec2 size; // device pixels
uniform vec3 square; // left, top, side in pixels
uniform float ratio; // device pixels per CSS pixel
uniform float time;
out vec4 colour;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * 0.5 + noise(p * 2.03 + 17.0) * 0.27 + noise(p * 4.1 + 5.0) * 0.15 + noise(p * 8.3) * 0.08;
}

// Distance to the coast in CSS pixels, positive over water.
float coast(vec2 px) {
  vec2 uv = (px - square.xy) / square.z;
  float d = (texture(field, clamp(uv, 0.0, 1.0)).r * 255.0 - 128.0) / 2.6 / 1024.0 * square.z;
  vec2 inside = min(uv, 1.0 - uv) * square.z;
  return min(d, min(inside.x, inside.y));
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / ratio;
  float d = coast(px);

  // Painted steel: plates, weld beads, grit, and a little rust along the welds.
  vec2 plate = px / vec2(232.0, 148.0);
  plate.x += 0.5 * mod(floor(plate.y), 2.0);
  vec2 edge = min(fract(plate), 1.0 - fract(plate)) * vec2(232.0, 148.0);
  float seam = min(edge.x, edge.y);
  float worn = fbm(px * 0.021 + 3.0);
  float grit = hash(floor(px * 1.6)) - 0.5;
  vec3 deck = mix(vec3(0.600, 0.142, 0.094), vec3(0.688, 0.188, 0.118), worn);
  deck *= 1.0 + grit * 0.055;
  deck *= 1.0 - 0.16 * smoothstep(1.9, 0.3, abs(seam - 2.4)) + 0.10 * smoothstep(1.6, 0.0, seam);
  deck = mix(deck, vec3(0.40, 0.10, 0.06), 0.35 * smoothstep(0.62, 0.86, fbm(px * vec2(0.05, 0.012) + 40.0)) * smoothstep(26.0, 0.0, seam));

  // Water: shallows, then rings of paler line that lift off the coast.
  float swell = fbm(px * 0.012 + vec2(time * 0.018, -time * 0.011));
  float ripple = fbm(px * 0.045 + vec2(-time * 0.05, time * 0.03) + swell * 2.0);
  vec3 sea = mix(vec3(0.655, 0.866, 0.890), vec3(0.392, 0.706, 0.788), smoothstep(0.0, 46.0, d + swell * 14.0));
  sea = mix(sea, vec3(0.286, 0.604, 0.714), smoothstep(26.0, 60.0, d + swell * 24.0) * 0.75);
  float wave = d + swell * 5.0 - time * 0.9;
  float spacing = 7.0;
  float line = abs(fract(wave / spacing) - 0.5) * spacing;
  sea += 0.11 * smoothstep(1.0, 0.0, line) * smoothstep(34.0, 3.0, d) * smoothstep(0.0, 2.0, d);
  sea += 0.10 * smoothstep(0.60, 0.74, ripple) - 0.035 * smoothstep(0.42, 0.24, ripple);

  // The deck has thickness: lit lip, and its shadow falls on the water from the top left.
  float shadow = 0.0;
  for (int i = 1; i <= 6; i++) shadow += smoothstep(1.0, -1.0, coast(px - vec2(0.62, 1.0) * float(i) * 1.7)) / 6.0;
  sea *= 1.0 - 0.42 * shadow;
  float lit = coast(px + vec2(-1.4, -2.2)) - coast(px + vec2(1.4, 2.2));
  deck += vec3(0.30, 0.13, 0.09) * smoothstep(-3.2, -0.8, d) * smoothstep(0.4, 3.2, lit);
  deck *= 1.0 - 0.30 * smoothstep(-3.2, -0.8, d) * smoothstep(0.4, 3.2, -lit);

  float water = smoothstep(-0.6, 0.6, d);
  colour = vec4(mix(deck, sea, water), 1.0);
}`;

export interface Water {
  place(square: { left: number; top: number; side: number }): void;
  stop(): void;
}

/** Starts drawing, or returns null when WebGL2 is missing and the still picture underneath has to do. */
export function startWater(canvas: HTMLCanvasElement, field: HTMLImageElement, still: boolean, ready: () => void): Water | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("The sea shader did not build", gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)));
    return null;
  }
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [uSize, uSquare, uRatio, uTime] = [at("size"), at("square"), at("ratio"), at("time")];
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, field);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);

  let square = { left: 0, top: 0, side: 1 };
  let visible = true;
  let frame = 0;
  let last = 0;
  const draw = (now: number) => {
    const ratio = Math.min(devicePixelRatio, 2);
    const [width, height] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
    if (width === 0) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uSize, width, height);
    gl.uniform3f(uSquare, square.left, square.top, square.side);
    gl.uniform1f(uRatio, ratio);
    gl.uniform1f(uTime, now / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    // Slow water does not need every frame.
    if (now - last > 40) {
      last = now;
      draw(now);
    }
    frame = visible && !still ? requestAnimationFrame(loop) : 0;
  };
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && frame === 0) frame = requestAnimationFrame(loop);
  });
  watcher.observe(canvas);
  return {
    place(next) {
      square = next;
      draw(performance.now());
      ready();
    },
    stop() {
      watcher.disconnect();
      cancelAnimationFrame(frame);
      visible = false;
    },
  };
}
