/** Silk: one shader draws the background and every cover, colored by vibe. */
export type Color = [number, number, number];
type Frame = { time: number; seed: number; glow: number; backdrop: boolean; a: Color; b: Color };
type Draw = (width: number, height: number, frame: Frame) => void;

export const toColor = (hex: string): Color =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Color;

const VERTEX = "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}";
const FRAGMENT = `precision highp float;
uniform vec2 size; uniform float time, seed, glow, backdrop; uniform vec3 a, b;
float fold(vec2 p) {
  for (int i = 1; i < 5; i++) {
    float k = float(i);
    p.x += .70 / k * sin(k * 1.15 * p.y + time + seed * 1.7 + k);
    p.y += .62 / k * cos(k * 1.25 * p.x + time * .8 + seed + k * 2.);
  }
  return sin(p.x * 1.15 + p.y * .75);
}
void main() {
  vec2 u = gl_FragCoord.xy / size;
  vec2 p = (gl_FragCoord.xy - .5 * size) / min(size.x, size.y) * mix(1.9, 1.7, backdrop);
  float e = .006, h = fold(p);
  vec3 n = normalize(vec3(h - fold(p + vec2(e, 0.)), h - fold(p + vec2(0., e)), e * 1.5));
  vec3 light = normalize(vec3(-.45, .7, .55)), c = mix(a, b, smoothstep(-.7, .8, h));
  float d = max(dot(n, light), 0.), shine = max(dot(reflect(-light, n), vec3(0., 0., 1.)), 0.);
  vec3 ground = vec3(.027, .114, .149);
  vec3 rich = pow(c, vec3(mix(2.1, 1.05, d)));
  vec3 x = mix(rich * (.34 + .72 * d * d), ground * .45 + rich * (.03 + .66 * d * d), backdrop);
  x += mix(c, vec3(1.), .55) * (pow(shine, 34.) * .75 + pow(shine, 6.) * .10);
  float fade = smoothstep(1.02, .10, u.y) * (.35 + .65 * smoothstep(0., .55, abs(u.x - .5) * 1.6));
  x = mix(ground, x, mix(1., fade, backdrop) * glow);
  x += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.;
  gl_FragColor = vec4(x, 1.);
}`;

/** Returns null where WebGL isn't available. The page's plain colors show instead. */
export function createSilk(canvas: HTMLCanvasElement): Draw | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "v");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { size: at("size"), time: at("time"), seed: at("seed"), glow: at("glow"), backdrop: at("backdrop"), a: at("a"), b: at("b") };

  return (width, height, frame) => {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(u.size, width, height);
    gl.uniform1f(u.time, frame.time);
    gl.uniform1f(u.seed, frame.seed);
    gl.uniform1f(u.glow, frame.glow);
    gl.uniform1f(u.backdrop, frame.backdrop ? 1 : 0);
    gl.uniform3fv(u.a, frame.a);
    gl.uniform3fv(u.b, frame.b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

let shared: { canvas: HTMLCanvasElement; draw: Draw | null } | undefined;

/** Paint one cover. All covers share a single hidden WebGL canvas, since browsers limit how many can exist. */
export function paintCover(target: HTMLCanvasElement, colors: [Color, Color], seed: number, time: number) {
  const { clientWidth, clientHeight } = target;
  if (!clientWidth || !clientHeight) return;
  if (!shared) {
    const canvas = document.createElement("canvas");
    shared = { canvas, draw: createSilk(canvas) };
  }
  if (!shared.draw) return;
  const scale = Math.min(devicePixelRatio || 1, 1.5);
  const width = Math.max(1, Math.round(clientWidth * scale));
  const height = Math.max(1, Math.round(clientHeight * scale));
  if (target.width !== width || target.height !== height) {
    target.width = width;
    target.height = height;
  }
  shared.draw(width, height, { time, seed, glow: 1, backdrop: false, a: colors[0], b: colors[1] });
  target.getContext("2d")?.drawImage(shared.canvas, 0, 0);
}

export const calmMotion = () => matchMedia("(prefers-reduced-motion: reduce)");
