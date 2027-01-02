import * as T from './assets/table.min.js';

// Keep the print, the original normals, shadow maps and colour pipeline of the
// bundled Three renderer. Reflections are evaluated in pier coordinates (Z up).
// No environment images, reflection cameras or full-screen render targets.
const reflection = `
  vec3 V = normalize(vViewPosition);
  vec3 R = inverseTransformDirection(reflect(-V, normal), viewMatrix);
  vec3 N = inverseTransformDirection(normal, viewMatrix);
  float nv = saturate(dot(normal, V));
  float rim = pow(1.0 - nv, 3.0);
  float sky = smoothstep(-0.06, 0.23, R.z);
  float windowLight = smoothstep(0.66, 0.98, dot(R, vec3(-0.65, -0.36, 0.67)));
  float shore = smoothstep(0.55, 0.98, dot(R, vec3(0.62, 0.72, 0.31)));
`;
// Filter the sun over the broad horizontal receiver only. Small gaps between
// stock and cloth cast a tight shadow; an upright fan gives a wider penumbra.
// Sample the same map as the other meshes, with receiver-plane depth bias.
// GLSL ES 1.00 lacks core derivatives. Keep Three’s PCFSoft filter there.
const clothShadow = `
#if __VERSION__ >= 300 && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  float clothTap(sampler2D depths, vec3 pos, vec2 offset, vec2 slope) {
    float blocker = unpackRGBAToDepth(texture2D(depths,pos.xy + offset));
    float gap = pos.z + dot(slope, offset) - blocker;
    return smoothstep(0.00035, 0.0035, gap);
  }
  float clothSun(sampler2D depths, vec2 size, float bias, float radius, vec4 coord) {
    vec3 p = coord.xyz/coord.w;
    vec3 dx = dFdx(p);
    vec3 dy = dFdy(p);
    float det = dx.x * dy.y - dy.x * dx.y;
    if (abs(det) < 1.0e-14) return 1.0;
    vec2 slope = vec2(dx.z*dy.y - dy.z*dx.y, dx.x*dy.z - dy.x*dx.z) / det;
    if (p.x<0.0 || p.x>1.0 || p.y<0.0 || p.y>1.0 || p.z>1.0) return 1.0;
    p.z += bias;
    vec2 r = max(vec2(0.0039), 1.8 / size);
    float shade = clothTap(depths,p,vec2(0.0),slope)*1.6;
    vec2 dir = vec2(0.47,0.13)*r;
    for (int i=0; i<6; ++i) {
      shade += clothTap(depths,p,dir,slope);
      shade += 0.70 * clothTap(depths,p,vec2(-dir.y,dir.x)*2.0,slope);
      dir = mat2(0.5,0.866025,-0.866025,0.5)*dir;
    }
    return 1.0 - shade * (0.85 / 11.8);
  }
  #define getShadow clothSun
#endif
`;
const finishes = {
  felt: `
    float grazing = 1.0-saturate(dot(normal,normalize(vViewPosition)));
    outgoingLight += vec3(0.028,0.088,0.07)*grazing*grazing;
  `,

  // The crown mirrors sky, dark rail and felt. Shape two broad highlights and
  // a narrow glint on the curved lip, tinted by the alloy, even during a toss.
  metal:
    reflection +
    `
    float sun = smoothstep(0.945, 0.996, dot(R, vec3(-0.55, -0.53, 0.645)));
    float rail = 1.0 - smoothstep(0.025, 0.16, abs(R.z + 0.105));
    float strip = 1.0 - smoothstep(0.08, 0.23, abs(R.x - 0.32 * R.z + 0.43));
    vec3 tint = sqrt(max(diffuseColor.rgb, vec3(0.0)));
    vec3 pier = mix(vec3(0.53, 0.44, 0.26), vec3(1.0, 1.07, 1.22), sky);
    outgoingLight *= (0.54 + 0.34 * sky - 0.34 * rail + 0.24 * windowLight);
    outgoingLight += tint * pier * (0.10 + 0.46 * strip + 0.24 * shore + 0.62 * rim);
    outgoingLight += vec3(1.0, 0.94, 0.71) * (0.82 * sun + 0.14 * strip);
    outgoingLight = mix(outgoingLight, diffuseColor.rgb * (0.91 + strip * 0.16), 0.62 * smoothstep(0.87, 1.0, abs(N.z)));
  `,
  enamel:
    reflection +
    `
    float glaze = smoothstep(0.925, 0.999, dot(R, vec3(-0.58, -0.46, 0.672)));
    outgoingLight *= 0.89 + 0.13 * sky;
    outgoingLight += vec3(1.0, 0.94, 0.83) * (glaze * 0.24 + windowLight * 0.055);
    outgoingLight += vec3(0.71, 0.93, 1.0) * (0.055 * shore + rim * (0.10 + 0.28 * sky));
  `,
  toy:
    reflection +
    `
    // A soft clearcoat on turned figures. Warm reflected colour underneath,
    // skylight at the silhouette and a small pool of light on the forehead.
    vec3 pigment = diffuseColor.rgb;
    float upper = smoothstep(-0.7, 0.69, N.z);
    float catchlight = smoothstep(0.94, 1.0, dot(R, vec3(-0.49, -0.48, 0.727)));
    outgoingLight *= mix(vec3(0.7, 0.59, 0.66), vec3(1.01), upper);
    outgoingLight += pigment * vec3(0.23, 0.105, 0.065) * (1.0 - upper);
    outgoingLight += vec3(1.0, 0.94, 0.78) * (0.065 * windowLight + 0.105 * catchlight);
    outgoingLight += vec3(0.70, 0.94, 1.0) * (0.10 * shore + rim * (0.075 + 0.40 * upper));
  `,
  maple:
    reflection +
    `
    // Cut along local X. Annual rings wrap from the top onto the routed lip.
    vec3 p = vStock;
    float knots = sin(p.x * 0.015 + p.z * 0.22) + 0.42 * sin(p.x * 0.035 + p.y * 0.052);
    float line = p.y * 0.63 + p.z * 1.15 + 1.85 * knots;
    float grain = sin(line + 0.72 * sin(line * 0.79)) + 0.44 * sin(line * 2.26);
    outgoingLight *= vec3(0.97, 0.92, 0.89) + grain * vec3(0.063, 0.096, 0.10);
    outgoingLight += vec3(1.0, 0.80, 0.55) * (0.036 * sky + 0.08 * shore + rim * 0.18);
  `,
  // The protective film is deliberately faint, even on a white card tilted
  // towards the sun. Ink remains legible in the shadow of an overlapping card.
  paper: `
    float matte = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
    outgoingLight = outgoingLight * 0.80 + diffuseColor.rgb * 0.215;
    outgoingLight += vec3(0.034, 0.045, 0.056) * matte * matte;
  `,
};

export function finishMaterial(material, name) {
  if (!name) return material;
  material.customProgramCacheKey = () => 'pier-' + name;
  material.onBeforeCompile = (shader) => {
    if (name === 'felt') {
      const include = '#include <shadowmap_pars_fragment>';
      shader.fragmentShader = shader.fragmentShader.replace(include, include + '\n' + clothShadow);
    }
    if (name === 'maple') {
      const stock = 'varying vec3 vStock;\n';
      shader.vertexShader =
        stock +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n vStock = position;'
        );
      shader.fragmentShader = stock + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      finishes[name] + '\n#include <opaque_fragment>'
    );
  };
  return material;
}

// A single batch on the felt for the soft occlusion under moving objects.
// None of these quads are part of a pickable object or of the sun's depth pass.
const floorKinds = new Set([
  'stand',
  'tray',
  'key',
  'notebook',
  'card',
  'deck',
  'coin',
  'die',
  'bell',
  'friend',
  'vault',
  'casino',
  'purse',
  'reaction',
  'shell',
]);
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
export function contactLayer(scene) {
  const geometry = new T.ShapeGeometry([]);
  const edge = { value: new T.Vector3() },
    corner = { value: 0 };
  const material = new T.MeshPhongMaterial({ transparent: true, depthWrite: false });
  material.customProgramCacheKey = () => 'pier-contact';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.edge = edge;
    shader.uniforms.corner = corner;
    shader.vertexShader = `
      attribute vec4 footprint;
      varying vec2 tablePoint;
      varying vec2 offset;
      varying vec4 shape;
      void main() {
        tablePoint = position.xy;
        offset = uv;
        shape = footprint;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`;
    shader.fragmentShader = `
      varying vec2 offset;
      varying vec4 shape;
      varying vec2 tablePoint;
      uniform vec3 edge;
      uniform float corner;
      void main() {
        vec2 lip = max(abs(tablePoint - vec2(0.0,edge.z)) - edge.xy,0.0);
        if(dot(lip,lip)>corner*corner) discard;
        vec2 p = abs(offset) - shape.xy + shape.z;
        float gap = length(max(p, 0.0)) + min(max(p.x,p.y),0.0) - shape.z;
        float penumbra = 1.0 - smoothstep(-6.0, 17.0, gap);
        float contact = 1.0 - smoothstep(-2.0, 4.5, gap);
        gl_FragColor = vec4(0.005, 0.019, 0.024, shape.w*(0.34*penumbra+0.26*contact));
        #include <colorspace_fragment>
      }`;
  };
  const layer = new T.Mesh(geometry, material);
  layer.frustumCulled = false;
  layer.renderOrder = -1;
  scene.add(layer);
  let capacity = 0;
  function allocate(n) {
    if (capacity) geometry.dispose();
    capacity = Math.max(64, n * 2);
    const indices = [];
    for (let i = 0; i < capacity * 4; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    geometry.setIndex(indices);
    for (const [key, count] of [
      ['position', 3],
      ['uv', 2],
      ['footprint', 4],
    ])
      geometry.setAttribute(key, new T.Float32BufferAttribute(new Float32Array(capacity * 4 * count), count));
  }
  return (pieces, felt) => {
    edge.value.copy(felt.edge);
    corner.value = felt.radius;
    if (!capacity || pieces.size > capacity) allocate(pieces.size);
    const { position, uv, footprint } = geometry.attributes;
    let cursor = 0;
    for (const o of pieces.values()) {
      const m = o.mesh;
      if (!floorKinds.has(o.kind) || !m.visible || m.parent !== scene || o.mount) continue;
      const k = m.scale.x;
      const q = m.quaternion,
        p = m.position;
      // Project the local long edge and incline. The hinge end of a tilted
      // board touches the table even while its centre is high above the cloth.
      let cos = 1 - 2 * (q.y * q.y + q.z * q.z),
        sin = 2 * (q.x * q.y + q.w * q.z);
      const len = Math.hypot(cos, sin);
      if (o.kind === 'die' || len < 0.01) {
        cos = 1;
        sin = 0;
      } else {
        cos /= len;
        sin /= len;
      }
      let x = p.x,
        y = p.y,
        w = (o.w * k) / 2,
        h = (o.h * k) / 2,
        base = (o.d * k) / 2;
      let radius = (o.r || 6) * k,
        strength = 1;
      switch (o.kind) {
        case 'bell':
        case 'coin':
        case 'reaction':
        case 'shell':
          h = radius = w;
          break;
        case 'friend':
          w = h = radius = 65 * k;
          break;
        case 'vault':
          base = 42 * k;
          h = 25 * k;
          break;
        case 'casino':
          if (!o.kiosk) continue;
          base = 66.5 * k;
          h = 33 * k;
          x += sin * 18 * k;
          y -= cos * 18 * k;
          break;
        case 'die':
          break;
        default: {
          const pitch = Math.abs(2 * (q.y * q.z + q.w * q.x));
          const vertical = Math.abs(1 - 2 * (q.x * q.x + q.y * q.y));
          const height = h * pitch;
          h = h * vertical + base * pitch;
          base = base * vertical + height;
          if (height > 6) {
            const shift = Math.min(h, h * (1 - 6 / height));
            x += sin * shift;
            y -= cos * shift;
            h -= shift;
          }
          if (o.kind === 'card') strength = 0.78;
        }
      }
      const dist = Math.max(0, p.z - base);
      if (dist >= 34 || k < 0.04) continue;
      strength *= Math.min(1, k * 2) * (1 - dist / 34) ** 2;
      radius = Math.min(w, h, radius);
      for (const [u, v] of corners) {
        const dx = u * (w + 18),
          dy = v * (h + 18);
        position.setXYZ(cursor, x + cos * dx - sin * dy, y + sin * dx + cos * dy, 0.24);
        uv.setXY(cursor, dx, dy);
        footprint.setXYZW(cursor, w, h, radius, strength);
        cursor++;
      }
    }
    geometry.setDrawRange(0, cursor * 1.5);
    for (const a of [position, uv, footprint]) a.needsUpdate = true;
  };
}
