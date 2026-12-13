// Material coordinates: u follows the original bar, not its current arc length.
// Each node owns a material slice (half a slice at each end). Keep its volume
// authoritative. h is mean height across v ∈ [-1,1]; both profile modifiers have zero mean.
// Local thickness = h * (1 + skew*v + cup*(v²-1/3)).
// Dimensions in mm; temperature in °C. Rates accelerated for interactive play.
const N = 41,
  RAD = Math.PI / 180;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
function smooth(value) {
  const x = clamp(value);
  return x * x * (3 - 2 * x);
}
const gauss = (x) => Math.exp(-0.5 * x * x);
const alloys = {
  iron: { rho: 0.00786, hard: 0.29, yield: 1, diff: 4.6, warm: 390, hot: 935, burn: 1240, quench: 0.13 },
  steel: { rho: 0.00783, hard: 0.43, yield: 0.88, diff: 3.4, warm: 440, hot: 975, burn: 1235, quench: 0.5 },
  copper: { rho: 0.00896, hard: 0.17, yield: 1.19, diff: 11, warm: 90, hot: 670, burn: 982, quench: 0 },
};
export function createMetal(material = 'iron', length = 220, width = 30, height = 14) {
  if (!Object.hasOwn(alloys, material) || ![length, width, height].every((x) => Number.isFinite(x) && x > 0))
    throw new RangeError('Invalid stock');
  const sections = Array.from({ length: N }, (_, i) => ({
    x: length * (i / (N - 1) - 0.5),
    z: 0,
    w: width,
    h: height,
    t: 22,
    theta: 0,
    bend: 0,
    skew: 0,
    cup: 0,
    scale: 0.12,
    stress: 0,
    hard: alloys[material].hard,
    damage: 0,
    strain: 0,
    polish: 0,
    mark: 0,
    rough: 0.38,
    peak: 22,
    oxide: 0,
    volume: ((length * width * height) / (N - 1)) * (i === 0 || i === N - 1 ? 0.5 : 1),
  }));
  return {
    material,
    initialLength: length,
    initialWidth: width,
    initialHeight: height,
    sections,
    stamps: [],
    history: [],
    removed: 0,
  };
}
function lengthOf(s) {
  return s.volume / (s.w * s.h);
}
// Integrate intrinsic curvature along material slices. Never pull vertices
// towards a goal. A compression redistributes length at both free ends.
function rebuild(m) {
  let x = 0,
    z = 0,
    a = 0,
    left = Infinity,
    right = -Infinity,
    near = Infinity,
    far = -Infinity;
  const S = m.sections;
  for (let i = 0; i < N; i++) {
    const s = S[i],
      d = lengthOf(s);
    if (i > 0) {
      const half = i === N - 1 ? d : d * 0.5;
      x += half * Math.cos(a);
      z += half * Math.sin(a);
    }
    s.x = x;
    s.z = z;
    s.theta = a + s.bend * 0.5;
    a += s.bend;
    if (i < N - 1) {
      const half = i === 0 ? d : d * 0.5;
      x += half * Math.cos(a);
      z += half * Math.sin(a);
    }
  }
  // Center the chord direction so a symmetric arc keeps a balanced grip.
  const rot = -a / 2,
    c = Math.cos(rot),
    sn = Math.sin(rot);
  for (const s of S) {
    const t = s.x;
    s.x = t * c - s.z * sn;
    s.z = t * sn + s.z * c;
    s.theta += rot;
    left = Math.min(left, s.x);
    right = Math.max(right, s.x);
    near = Math.min(near, s.z);
    far = Math.max(far, s.z);
  }
  for (const s of S) {
    s.x -= (left + right) * 0.5;
    s.z -= (near + far) * 0.5;
  }
}
function softAt(s, a) {
  return smooth((s.t - a.warm) / (a.hot - a.warm));
}
export function step(m, dt, { station = 'anvil', focus = 0.5, blast = false, upgrade = false } = {}) {
  if (!(dt > 0 && Number.isFinite(dt))) return;
  const S = m.sections,
    a = alloys[m.material],
    fire = station === 'fire',
    water = station === 'water';
  const flux = new Float64Array(N);
  const steps = Math.ceil(dt / 0.032),
    d = dt / steps;
  for (let k = 0; k < steps; k++) {
    // Conservative exchange across neighboring interfaces; cap the explicit
    // flux for short or unusually thin cells to avoid artificial extrema.
    flux.fill(0);
    for (let i = 1; i < N; i++) {
      const l = S[i - 1],
        r = S[i],
        short = Math.min(l.volume, r.volume);
      const contact = Math.min(r.w * r.h, l.w * l.h);
      const q =
        Math.min(0.21 * short, (d * a.diff * 5 * contact) / (lengthOf(l) + lengthOf(r))) * (r.t - l.t);
      flux[i - 1] += q;
      flux[i] -= q;
    }
    for (let i = 0; i < N; i++) {
      const s = S[i],
        old = s.t;
      const surface = clamp((1 / s.w + 1 / s.h) * 10, 0.58, 1.8);
      const air = (0.005 + 0.007 * (old / 1000) ** 3 + (station === 'anvil' ? 0.004 : 0)) * surface;
      const zone = gauss((i / (N - 1) - focus) / (upgrade ? 0.45 : 0.335));
      const heat = fire ? (blast ? 0.72 : 0.41) * zone * Math.sqrt(surface) : 0;
      const hearth = (a === alloys.copper ? 947 : 1195) + (blast ? 160 : 0);
      const bath = water ? (1.65 + 0.52 * zone) * surface : 0;
      s.t = clamp(
        old + flux[i] / s.volume + d * (heat * (hearth - old) - (air + bath) * (old - 22)),
        22,
        1450,
      );
      s.peak = Math.max(s.peak, s.t);
      const soft = softAt(s, a),
        over = clamp((s.t - a.burn) / 100);
      const oxide = d * (0.031 * soft + 0.19 * over);
      s.scale = clamp(s.scale + oxide);
      s.oxide += oxide;
      s.polish *= 1 - clamp(oxide * 2.8);
      const anneal = d * 0.45 * soft;
      s.stress *= 1 - anneal;
      s.hard += (a.hard - s.hard) * anneal;
      if (water && old > 220) {
        const shock = clamp((old - s.t) / 820);
        const gradient = Math.abs(flux[i] / s.volume);
        s.stress = clamp(s.stress + shock * (0.26 + gradient * 0.006));
        s.hard = clamp(s.hard + shock * a.quench * smooth((s.peak - a.warm) / (a.hot - a.warm)));
        s.damage = clamp(s.damage + shock * Math.max(0, s.stress - 0.63) * 1.3);
      }
      if (s.t < 150) s.peak = s.t;
      s.damage = clamp(s.damage + d * over * 0.067);
      s.rough = clamp(s.rough + d * over * 0.13);
    }
  }
}
// A time skip on the cooling rack. The air solver still evolves scale,
// conductivity and stress, without imposing a water quench.
export function coolOnRack(m) {
  let seconds = 0;
  while (m.sections.some((s) => s.t > 45) && seconds < 1800) {
    step(m, 4, { station: 'inspect' });
    seconds += 4;
  }
  return seconds;
}
const faces = {
  hammer: [0.086, 1, 0.57],
  peen: [0.054, 1.25, 0.18],
  sledge: [0.125, 1.43, 0.6],
  round: [0.067, 1.12, 0.84],
  file: [0.12, 1, 0],
  buff: [0.145, 1, 0],
  stamp: [0.032, 1, 0],
};
export function work(
  m,
  { u = 0.5, v = 0, power = 0.68, tool = 'hammer', support = 'face', flip = false, angle = 0 } = {},
) {
  const S = m.sections,
    a = alloys[m.material],
    sign = flip ? -1 : 1;
  u = clamp(u);
  v = clamp(v, -1, 1);
  power = clamp(power);
  angle = clamp(angle, -1, 1);
  const side = v * sign,
    center = S[Math.round(u * (N - 1))],
    t = center.t;
  const [radius, mass, spread] = faces[tool] || faces.hammer;
  const bendDir = (support === 'horn' ? 1 : support === 'reverse' ? -1 : 0) * sign;
  const out = {
    u,
    v,
    t,
    power,
    tool,
    soft: softAt(center, a),
    loss: 0,
    scale: 0,
    damage: 0,
    change: 0,
    bend: 0,
  };
  const before = measure(m).bend;
  // Project only NEW curvature onto the available bending budget. This
  // keeps remote, previously formed details when a tight turn saturates.
  const prior = S.map((s) => s.bend);
  const span = (i) => lengthOf(S[i]) * (i === 0 || i === N - 1 ? 1 : 0.5);
  const spacing = (i) => span(i) + span(i + 1);
  let dist = 0;
  const target = u * (N - 1);
  const reach = m.initialLength * radius * (1 + 0.07 * power);
  const at = Math.floor(target),
    mix = target - at;
  for (let i = 0; i < at; i++) dist -= spacing(i);
  if (at < N - 1) dist -= mix * spacing(at);
  if (tool === 'stamp' && power > 0) {
    m.stamps.push({ u, v: side, flip: !!flip });
    if (m.stamps.length > 64) m.stamps.shift();
  }
  for (let i = 0; i < N; i++) {
    const s = S[i],
      soft = softAt(s, a),
      distance = dist;
    if (i < N - 1) dist += (lengthOf(s) + lengthOf(S[i + 1])) * 0.5;
    const g = gauss(distance / reach);
    if (g < 0.001 || !power) continue;
    const load = power * g * mass,
      initial = s.volume,
      oxide = s.scale;
    let abrade = 0;
    if (tool === 'file' || tool === 'buff') {
      const cut = load * (1 - 0.83 * soft);
      abrade = cut * (tool === 'file' ? 1.25 : 0.58);
      const limit = tool === 'file' ? 0.58 : 1;
      const polish = cut * (tool === 'file' ? 0.78 : 1.12) * (1 - 0.76 * s.scale);
      s.polish = clamp(s.polish + (limit - s.polish) * clamp(polish));
      s.rough = clamp(s.rough * (1 - clamp(cut * (tool === 'file' ? 0.75 : 0.42))));
      const depth = Math.min(
        Math.max(0, s.h - m.initialHeight * 0.12),
        cut * (tool === 'file' ? 0.128 : 0.008),
      );
      s.volume *= 1 - depth / s.h;
      s.skew = clamp(s.skew - (side * depth) / s.h, -0.55, 0.55);
      s.cup *= 1 - clamp(cut * (tool === 'file' ? 0.28 : 0.012));
      s.h -= depth;
      s.t += cut * 2;
      out.change = Math.max(out.change, depth);
    } else if (tool === 'stamp') {
      s.mark = clamp(s.mark + load * 1.8);
      abrade = load;
      out.change = Math.max(out.change, load);
    } else {
      const strength = clamp(1 - 0.41 * (s.hard - a.hard) - 0.1 * s.stress - 0.11 * s.damage, 0.5, 1.2);
      const normal = (1 - 0.38 * angle * angle) * (1 - 0.21 * Math.abs(side));
      // Annealed copper also accepts light cold work; accumulated cold
      // strain increases hardness and lowers its compliance.
      const cold = a === alloys.copper ? 0.28 : 0.026;
      const compliance = a.yield * strength * (cold + (1 - cold) * soft) * normal;
      const strain = load * 0.293 * compliance;
      const thin = clamp((s.h / m.initialHeight - 0.14) / 0.5);
      const crush = strain * thin * (bendDir ? 0.12 : 1);
      const flow = clamp(spread - 0.13 * Math.abs(angle), 0.09, 0.95);
      s.h *= Math.exp(-crush);
      s.w *= Math.exp(crush * flow);
      s.skew = clamp(s.skew * (1 - 0.45 * crush) - crush * (side * 0.87 + angle * sign * 0.2), -0.55, 0.55);
      // A round face dishes the center; an edge hit drives a negative crown.
      // Broad faces flatten the old dish in proportion to actual yield.
      const imprint = tool === 'round' ? 1.1 : tool === 'peen' ? 0.13 : 0.025;
      s.cup = clamp(s.cup * (1 - crush) + crush * imprint * (1 - 1.6 * side * side), -0.25, 0.38);
      const curve = bendDir
        ? ((bendDir * 0.64 * load * compliance) / (Math.sqrt(2 * Math.PI) * reach)) * lengthOf(s)
        : strain * (side * 0.035 + angle * sign * 0.05) - s.bend * crush * 0.18;
      const cap = Math.min(0.24, (1.48 * lengthOf(s)) / s.w);
      if (i > 0 && i < N - 1) s.bend = clamp(s.bend + curve, -cap, cap);
      s.strain += crush + Math.abs(curve);
      // Part of the deformation work returns to heat; contact transfers
      // energy to the cooler tool. Thin sections are especially sensitive.
      s.t += crush * 14 + load * 0.6 - (s.t - 22) * load * 0.006 * clamp(12 / s.h, 0.45, 2);
      s.stress = clamp(s.stress + load * (0.024 + 0.31 * (1 - soft)));
      s.hard = clamp(s.hard + load * (0.009 + (a === alloys.copper ? 0.14 : 0.09) * (1 - soft)));
      s.damage = clamp(
        s.damage +
          load *
            ((1 - soft) ** 2 * (a === alloys.copper ? 0.025 : 0.13) +
              Math.max(0, s.stress - 0.69) * 0.19 +
              (1 - thin) * 0.085 +
              Math.max(0, Math.abs(curve) - cap) * 0.15),
      );
      s.rough = clamp(s.rough + load * (0.13 + 0.23 * oxide));
      s.polish *= 1 - clamp(load * 1.28);
      abrade = load * 0.75;
      out.change = Math.max(out.change, crush + Math.abs(curve));
    }
    const flake = Math.min(abrade, oxide);
    s.scale -= flake;
    // Lost oxide and filings reduce volume, never hide material in the curve.
    const skin = 1 - flake * 0.0015;
    s.h *= skin;
    s.volume *= skin;
    out.loss += initial - s.volume;
    out.scale = Math.max(out.scale, flake);
    out.damage = Math.max(out.damage, s.damage);
  }
  m.removed += out.loss;
  // Limit folds to avoid self-intersections of the swept mesh. Reversing
  // a turn releases the corresponding amount of usable curvature.
  let budget = 4.55,
    requested = 0;
  for (const [i, s] of S.entries()) {
    const fixed =
      Math.sign(s.bend) === Math.sign(prior[i]) ? Math.min(Math.abs(prior[i]), Math.abs(s.bend)) : 0;
    prior[i] = Math.sign(s.bend) * fixed;
    budget -= fixed;
    requested += Math.abs(s.bend - prior[i]);
  }
  if (requested > budget && requested > 0) {
    for (const [i, s] of S.entries())
      s.bend = prior[i] + ((s.bend - prior[i]) * Math.max(0, budget)) / requested;
  }
  rebuild(m);
  out.bend = measure(m).bend - before;
  m.history.push({ ...out, support, flip, angle });
  if (m.history.length > 128) m.history.shift();
  return out;
}
export function measure(m) {
  const out = {
    length: 0,
    width: 0,
    height: 0,
    volume: 0,
    temp: 0,
    minTemp: Infinity,
    maxTemp: 0,
    minHeight: Infinity,
    maxWidth: 0,
    bend: 0,
    polish: 0,
    damage: 0,
    stress: 0,
    hard: 0,
    scale: 0,
    asymmetry: 0,
    marked: m.stamps.length > 0,
  };
  let worst = 0;
  for (const s of m.sections) {
    const d = lengthOf(s);
    out.length += d;
    out.width += s.w * d;
    out.height += s.h * d;
    out.volume += s.volume;
    out.temp += s.t * s.volume;
    out.minTemp = Math.min(out.minTemp, s.t);
    out.maxTemp = Math.max(out.maxTemp, s.t);
    const v = s.cup > 0 ? clamp(-s.skew / (2 * s.cup), -1, 1) : s.skew >= 0 ? -1 : 1;
    out.minHeight = Math.min(out.minHeight, s.h * (1 + s.skew * v + s.cup * (v * v - 1 / 3)));
    out.maxWidth = Math.max(out.maxWidth, s.w);
    out.bend += s.bend / RAD;
    out.asymmetry += Math.abs(s.skew) * d;
    worst = Math.max(worst, s.damage);
    for (const k of ['polish', 'damage', 'stress', 'hard', 'scale']) out[k] += s[k] * d;
  }
  for (const k of ['width', 'height', 'polish', 'damage', 'stress', 'hard', 'scale', 'asymmetry'])
    out[k] /= out.length;
  out.damage = 0.47 * out.damage + 0.53 * worst;
  out.temp /= out.volume;
  out.weight = out.volume * alloys[m.material].rho;
  return out;
}
