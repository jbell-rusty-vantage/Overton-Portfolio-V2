/* The camera's lens for the detailed tier: contact shading where surfaces meet, a little
   bloom round bright things and a photographic finish. The scene is first drawn into an
   antialiased target exactly as the canvas would show it; everything here works on that
   finished picture, so paper held up to the visitor keeps the colour of the DOM page laid
   over it. */
import * as THREE from "three";

const vertex = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const depthTools = `
uniform sampler2D tDepth; uniform vec2 uNearFar; uniform vec2 uHalf; varying vec2 vUv;
float viewDepth(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).r; return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
vec3 viewAt(vec2 uv){ float z = viewDepth(uv); return vec3((uv * 2.0 - 1.0) * uHalf * z, -z); }`;

const occlusion = `${depthTools}
uniform vec2 uTexel;
float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec3 p = viewAt(vUv);
  float z = -p.z;
  if (z > 60.0) { gl_FragColor = vec4(1.0); return; }
  // The nearer neighbour on each side gives a normal that does not smear over edges.
  vec3 r = viewAt(vUv + vec2(uTexel.x, 0.0)) - p, l = p - viewAt(vUv - vec2(uTexel.x, 0.0));
  vec3 u = viewAt(vUv + vec2(0.0, uTexel.y)) - p, d = p - viewAt(vUv - vec2(0.0, uTexel.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  // Wider reach in the open air than at arm's length in the library.
  float radius = clamp(z * 0.07, 0.16, 0.9);
  vec2 reach = min(radius / (uHalf * z * 2.0), vec2(0.16));
  float turn = noise(gl_FragCoord.xy) * 6.2831853, sum = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    float t = (float(i) + 0.5) / float(SAMPLES), a = turn + float(i) * 2.3999632;
    vec3 v = viewAt(vUv + vec2(cos(a), sin(a)) * reach * t) - p;
    float far = dot(v, v);
    sum += max(0.0, dot(v, n) - 0.006 * z - 0.004) / (far + 0.02 * radius) * smoothstep(radius * radius, 0.0, far) * radius;
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - 1.5 * sum / float(SAMPLES), 0.0, 1.0)), 1.0);
}`;

const bright = `
uniform sampler2D tColor; varying vec2 vUv;
void main(){ vec3 c = texture2D(tColor, vUv).rgb; float v = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.86, 1.0, v), 1.0); }`;

const blur = `
uniform sampler2D tColor; uniform vec2 uStep; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tColor, vUv).rgb * 0.227;
  c += (texture2D(tColor, vUv + uStep * 1.385).rgb + texture2D(tColor, vUv - uStep * 1.385).rgb) * 0.316;
  c += (texture2D(tColor, vUv + uStep * 3.231).rgb + texture2D(tColor, vUv - uStep * 3.231).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}`;

const finish = `${depthTools}
uniform sampler2D tColor, tShade, tBloom; uniform vec2 uTexel; uniform float uShade, uBloom, uFinish;
float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 c = texture2D(tColor, vUv).rgb;
  float z = viewDepth(vUv);
  // Depth-aware upsampling: shading from behind an edge never bleeds across it.
  float total = 0.0, shade = 0.0;
  for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
    vec2 at = vUv + (vec2(float(x), float(y)) - 1.5) * uTexel;
    float w = exp(-abs(viewDepth(at) - z) / (0.02 * z + 0.004)) + 0.0001;
    shade += textureLod(tShade, at, 0.0).r * w; total += w;
  }
  shade = mix(1.0, shade / total, uShade * smoothstep(0.55, 0.95, z) * (1.0 - smoothstep(35.0, 58.0, z)));
  // Shaded corners stay a little warm, as bounced light does.
  c *= mix(vec3(shade), vec3(1.0), (1.0 - shade) * vec3(0.16, 0.08, 0.02));
  c += texture2D(tBloom, vUv).rgb * uBloom * (1.0 - c * 0.6);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uFinish * 0.42 * smoothstep(0.12, 0.62, dot(q, q));
  c += uFinish * (grain(gl_FragCoord.xy) - 0.5) * 0.014;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Lens {
  private target: THREE.WebGLRenderTarget;
  private shade: THREE.WebGLRenderTarget;
  private glow: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private stage = new THREE.Scene();
  private view = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private passes: Record<"occlusion" | "bright" | "blur" | "finish", THREE.ShaderMaterial>;
  private size = new THREE.Vector2();
  /** Set false by the engine when this machine cannot afford the finish. */
  enabled = true;

  constructor(private renderer: THREE.WebGLRenderer) {
    const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthTexture: depth });
    // Drawn as the canvas itself would be: tone-mapped and display-referred. Three.js
    // does that only for the canvas and for XR targets, so this one is marked as an XR
    // target; no headset is involved. The shader programs are then the very same ones, and
    // switching the lens off never recompiles anything.
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    // Plain bytes on both sides of the multisample resolve, whose formats must match.
    this.target.texture.internalFormat = "RGBA8";
    (this.target as THREE.WebGLRenderTarget & { isXRRenderTarget?: boolean }).isXRRenderTarget = true;
    const small = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.shade = small();
    this.glow = [small(), small()];
    const pass = (fragmentShader: string, uniforms: Record<string, unknown>, defines = {}) =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader,
        defines,
        uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    const lens = () => ({
      tDepth: depth,
      uNearFar: new THREE.Vector2(),
      uHalf: new THREE.Vector2(),
      uTexel: new THREE.Vector2(),
    });
    this.passes = {
      occlusion: pass(occlusion, lens(), { SAMPLES: 12 }),
      bright: pass(bright, { tColor: this.target.texture }),
      blur: pass(blur, { tColor: null, uStep: new THREE.Vector2() }),
      finish: pass(finish, {
        ...lens(),
        tColor: this.target.texture,
        tShade: this.shade.texture,
        tBloom: this.glow[0].texture,
        uShade: 1,
        uBloom: 0.3,
        uFinish: 1,
      }),
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.passes.finish);
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }
  private draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.stage, this.view);
  }
  /** `reading` drops the vignette and grain while something is held up to be read. */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, reading: boolean) {
    const { renderer, passes } = this;
    if (!this.enabled) return renderer.render(scene, camera);
    renderer.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    if (this.target.width !== w || this.target.height !== h) {
      this.target.setSize(w, h);
      this.shade.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
      for (const g of this.glow) g.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    }
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    for (const m of [passes.occlusion, passes.finish]) {
      m.uniforms.uNearFar.value.set(camera.near, camera.far);
      m.uniforms.uHalf.value.set(t * camera.aspect, t);
      m.uniforms.uTexel.value.set(2 / w, 2 / h);
    }
    passes.finish.uniforms.uFinish.value = reading ? 0 : 1;
    passes.finish.uniforms.uBloom.value = reading ? 0 : 0.3;
    // The frame's own counts are the scene's, not the last full-screen pass's.
    const info = renderer.info,
      auto = info.autoReset;
    info.autoReset = false;
    info.reset();
    try {
      renderer.setRenderTarget(this.target);
      renderer.render(scene, camera);
      this.draw(passes.occlusion, this.shade);
      this.draw(passes.bright, this.glow[0]);
      passes.blur.uniforms.tColor.value = this.glow[0].texture;
      passes.blur.uniforms.uStep.value.set(6 / w, 0);
      this.draw(passes.blur, this.glow[1]);
      passes.blur.uniforms.tColor.value = this.glow[1].texture;
      passes.blur.uniforms.uStep.value.set(0, 6 / h);
      this.draw(passes.blur, this.glow[0]);
      this.draw(passes.finish, null);
    } finally {
      renderer.setRenderTarget(null);
      info.autoReset = auto;
    }
  }
  dispose() {
    this.target.depthTexture?.dispose();
    for (const t of [this.target, this.shade, ...this.glow]) t.dispose();
    Object.values(this.passes).forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
