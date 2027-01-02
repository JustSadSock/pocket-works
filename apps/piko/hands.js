import * as T from './assets/table.min.js';

const pi = Math.PI;
const clamp = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a, b, t) => a + (b - a) * t;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const up = vec(0, 0, 1),
  across = vec(1, 0, 0);
const turn = (axis, a) => new T.Quaternion().setFromAxisAngle(axis, a);
const smoothPoint = (from, to, t) => ({
  x: mix(from.x, to.x, t),
  y: mix(from.y, to.y, t),
  z: mix(from.z, to.z, t),
  k: mix(from.k, to.k, t),
  q: from.q.clone().slerp(to.q, t),
});
const world = (pose, local) => local.multiplyScalar(pose.k).applyQuaternion(pose.q).add(pose);

// Lift only within reach of a shoulder. A hand never chases a card all
// the way across the table. Draw the moving paper once, in its final slot.
function gripPose(pieces, seat, side, home, w, coin) {
  const actor = pieces.get('friend' + seat);
  if (!actor || actor.out) {
    const off = coin ? 32 : 59;
    return {
      ...home,
      x: home.x + side * 13,
      y: home.y - off * 0.42,
      z: home.z + off,
      q: home.q.clone().multiply(turn(up, side * 0.16)),
    };
  }
  const base = actor.end;
  const p = world(base, vec(side * (coin ? 57 : 39), coin ? -103 : -92, coin ? 71 : 88));
  return {
    x: p.x,
    y: p.y,
    z: p.z,
    k: (base.k * (coin ? 35 : 49)) / w,
    q: base.q
      .clone()
      .multiply(turn(across, coin ? 0.74 : 1.17))
      .multiply(turn(up, side * -0.19)),
  };
}

export function cardPath(pieces, o, t) {
  const { send, receive, side, other, lane } = o.transfer;
  const leave = send != null ? 0.265 : 0,
    land = receive != null ? 0.705 : 1;
  const from = leave ? gripPose(pieces, send, side, o.start, o.w, false) : o.start;
  const to = land < 1 ? gripPose(pieces, receive, other, o.end, o.w, false) : o.end;
  const flight = ease((t - leave) / (land - leave));
  const arch = Math.sin(flight * pi);
  const out = t < leave,
    caught = t > land;
  const b = out
    ? smoothPoint(o.start, from, ease((t - 0.07) / (leave - 0.07)))
    : caught
      ? smoothPoint(to, o.end, ease((t - land) / (0.98 - land)))
      : smoothPoint(from, to, flight);
  if (!out && !caught) {
    b.z += arch * (lane ? 105 : 66);
    b.q.multiply(turn(up, arch * (lane ? lane * 0.26 : side * 0.12)));
    if (lane) {
      const near = Math.abs(from.y - to.y) < 115;
      b.x += arch * ((near ? 0 : lane * 89) - 0.2 * (from.x + to.x));
      if (near) b.y -= arch * (lane > 0 ? 166 : 311);
      b.k += arch * Math.max(0, 77 / o.w - b.k);
    }
  }
  if (o.flip) {
    // The reverse print stays visible until the throwing paw lets go.
    b.q.multiply(turn(o.hiding ? across : vec(0, 1, 0), (1 - flight) * pi));
  }
  return { b, flight, arch };
}

export function coinPath(pieces, seat, side, from, dest, t, w) {
  const catchAt = gripPose(pieces, seat, side, dest, w, true);
  const f = ease(t / 0.64),
    landing = clamp((t - 0.67) / 0.26),
    arc = Math.sin(f * pi);
  const b = t < 0.64 ? smoothPoint(from, catchAt, f) : smoothPoint(catchAt, dest, ease(landing));
  b.x += arc * side * 37;
  b.z += arc * 90 + Math.sin(landing * pi) * 12;
  b.q.multiply(turn(across, 2 * pi * f));
  if (t > 0.93) b.z += Math.sin(((t - 0.93) / 0.07) * pi) * 2;
  return b;
}

// One target per paw. During an exchange the left and right hands have
// independent goals. Contact is evaluated after all final world transforms,
// including the sway of the seat, a sorted hand and a compressed coin stack.
export function handling(scene, makeHands, dispose) {
  const goals = new Map(),
    resting = new Map(),
    contacts = [];
  let focus = null,
    firstPerson = null,
    viewer = -1,
    enabled = false;
  function start(seat, animate) {
    goals.clear();
    resting.clear();
    contacts.length = 0;
    focus = null;
    viewer = seat;
    enabled = animate;
    if (firstPerson) firstPerson.visible = false;
  }
  function follow(point, amount) {
    if (enabled && amount > 0 && amount > (focus?.amount || 0)) focus = { point, amount };
  }
  function grab(seat, side, point, normal, edge, amount, priority, kind) {
    if (!enabled || seat == null || !(amount > 0)) return;
    const id = seat * 2 + Number(side > 0);
    if (kind === 'fan') {
      resting.set(id, { seat, side, point, normal, edge, amount, priority, kind });
      return;
    }
    const prev = goals.get(id);
    if (prev && (priority < prev.priority || (priority === prev.priority && amount <= prev.amount))) return;
    goals.set(id, { seat, side, point, normal, edge, amount, priority, kind });
  }
  function edgeGrip(mesh, w, h, seat, side, amount, priority, kind, reverse = false, flipX = reverse) {
    if (!(amount > 0)) return;
    const edge = vec(reverse && !flipX ? -side : side, 0, 0).applyQuaternion(mesh.quaternion);
    const normal = vec(0, 0, reverse ? -1 : 1).applyQuaternion(mesh.quaternion);
    const point = vec((reverse && !flipX ? -side : side) * w * 0.49, -h * 0.18 * (flipX ? -1 : 1), 0)
      .multiply(mesh.scale)
      .applyQuaternion(mesh.quaternion)
      .add(mesh.position);
    grab(seat, side, point, normal, edge, amount, priority, kind);
  }
  function card(o, t, dragging) {
    if (!enabled || o.out) return;
    const { mesh, w, h, transfer: r } = o;
    if (dragging) {
      follow(mesh.position, 1);
      edgeGrip(mesh, w, h, viewer, mesh.position.x < 0 ? -1 : 1, 1, 5, 'drag');
    } else if (o.safeRoute && t < 1) {
      const inward = o.safeRoute === 'in',
        s = inward ? t : 1 - t;
      const edge = inward ? o.start : o.end;
      follow(mesh.position, Math.sin(t * pi));
      edgeGrip(
        mesh,
        w,
        h,
        viewer,
        edge.x < 0 ? -1 : 1,
        ease(s / 0.08) * ease((0.256 - s) / 0.095),
        3,
        'safe'
      );
    } else if (r && t < 1) {
      const { send, receive, side, other } = r;
      const weight = Math.min(ease(t / 0.13), ease((1 - t) / 0.15));
      follow(mesh.position, weight);
      const a = ease(t / (send === viewer ? 0.17 : 0.092)) * ease((0.319 - t) / 0.064);
      const b = ease((t - 0.659) / 0.062) * ease((1 - t) / 0.064);
      if (send != null) edgeGrip(mesh, w, h, send, side, a, 3, 'give', o.flip, o.hiding === true);
      if (receive != null) edgeGrip(mesh, w, h, receive, other, b, 3, 'catch');
    }
    if (o.hiddenHand && !dragging && (!r || t >= 1)) {
      // Only the outer edges of the fan are held. Each leaf remains a
      // distinct object so that picking one up never empties the hand.
      if (o.first) edgeGrip(mesh, w, h, o.seat, -1, 1, 0, 'fan');
      if (o.last) edgeGrip(mesh, w, h, o.seat, 1, 1, 0, 'fan');
    }
  }
  function coin(point, q, r, seat, side, t) {
    const weight = ease((t - 0.51) / 0.13) * ease((0.97 - t) / 0.17);
    follow(point, 0.82 * Math.sin(t * pi));
    const edge = vec(side, 0, 0).applyQuaternion(q);
    grab(
      seat,
      side,
      point.clone().addScaledVector(edge, r * 0.91),
      vec(0, 0, 1).applyQuaternion(q),
      edge,
      weight,
      2,
      'coin'
    );
  }

  function finish(pieces, view) {
    if (!enabled) {
      for (const o of pieces.values())
        for (const p of o.mesh?.userData?.rig?.paws || [])
          if (p.userData.thumb) p.userData.thumb.visible = false;
      return;
    }
    const left = goals.get(2 * viewer),
      right = goals.get(2 * viewer + 1);
    if (left || right) {
      if (!firstPerson || firstPerson.userData.rig.look.key !== view.look.key) {
        if (firstPerson) dispose(firstPerson);
        firstPerson = makeHands(view.look);
        scene.add(firstPerson);
      }
      firstPerson.visible = true;
      firstPerson.userData.rig.paws.forEach((paw, j) => {
        const target = j ? right : left;
        paw.visible = !!target;
        if (target) hold(firstPerson, paw, j, target, 1, true);
      });
    }
    for (const o of pieces.values()) {
      const rig = o.mesh.userData.rig;
      if (!rig || o.out || o.kind !== 'friend' || o.mini) continue;
      const mesh = o.mesh;
      mesh.updateMatrixWorld();
      if (focus && o.sleep < 0.98) {
        const local = mesh.worldToLocal(focus.point.clone());
        const f = (1 - o.sleep) * focus.amount;
        const yaw = Math.atan2(local.x, Math.max(66, -local.y));
        const dip = Math.atan2(126 - local.z, Math.max(115, Math.hypot(local.x, local.y)));
        rig.head.rotation.z += yaw * 0.41 * f;
        rig.head.rotation.x += dip * 0.34 * f;
        rig.gaze.position.x += yaw * 3 * f;
        rig.head.position.y -= 7 * f;
      }
      rig.paws.forEach((paw, j) => {
        const action = goals.get(2 * o.seat + j);
        const support = resting.get(2 * o.seat + j);
        const strength = (1 - o.handsBusy * (j ? 1 : 0.27)) * ease((mesh.scale.x - 0.06) * 4);
        paw.userData.thumb.visible = false;
        if (support && strength > 0) hold(mesh, paw, j, support, strength, false);
        if (action) hold(mesh, paw, j, action, 1, false);
        const sleeve = rig.sleeves[j];
        const span = vec(j ? 2 : -2, -9, -1)
          .applyQuaternion(paw.quaternion)
          .add(paw.position)
          .sub(sleeve.position);
        sleeve.scale.z = span.length();
        sleeve.quaternion.setFromUnitVectors(up, span.normalize());
      });
    }
  }
  function hold(root, paw, j, goal, strength, mine) {
    const { point, normal, edge, side, kind } = goal;
    const amount = strength * goal.amount;
    const unit = mine ? 1 : root.scale.x;
    const tip = paw.userData.thumb;
    // The pad rests under the paper. A separate articulated thumb curls
    // around the edge to contact the visible face.
    const back = point
      .clone()
      .addScaledVector(edge, unit * 10)
      .addScaledVector(normal, -unit * (mine ? -10 : 8));
    const front = point
      .clone()
      .addScaledVector(edge, -unit * 4)
      .addScaledVector(normal, unit * 4);
    const grip = mine ? back : root.worldToLocal(back);
    if (mine) {
      paw.rotation.set(-0.18 - 0.38 * ease((grip.y + 230) / 88), 0, pi + side * 0.54);
      paw.scale.setScalar(0.61 + 0.21 * amount);
      paw.position.copy(grip).sub(vec(side * 2, -18, -1).applyQuaternion(paw.quaternion));
      paw.position.y -= (1 - amount) * (viewDistance(grip.y) + 50);
      paw.position.z += Math.sin(amount * pi) * 83 + Math.max(0, 70 - paw.position.z) * 0.87;
    } else {
      const angle = turn(across, -0.21).multiply(turn(up, side * 0.16));
      paw.quaternion.slerp(angle, amount);
      const aim = grip.sub(vec(side * 2, -18, -1).applyQuaternion(paw.quaternion));
      // On interrupted transfers, release rather than stretching a sleeve
      // to the opposite side of the table.
      if (aim.length() > 173) {
        tip.visible = false;
        return;
      }
      paw.position.lerp(aim, amount);
    }
    tip.visible = amount > 0.01;
    if (!tip.visible) return;
    const closing = mine ? front : root.worldToLocal(front);
    closing.sub(paw.position).applyQuaternion(paw.quaternion.clone().invert()).divideScalar(paw.scale.x);
    const pad = vec(side * 2, -20, -1);
    if (mine && amount < 1) closing.y = Math.max(-32, Math.min(0, closing.y));
    tip.position.copy(pad).lerp(closing, 0.72 * amount);
    const d = closing.sub(pad);
    tip.quaternion.setFromUnitVectors(up, d.normalize());
    tip.scale.set(1, 1, 0.4 + 0.6 * amount);
    if (kind !== 'fan' && amount > 0.01) contacts.push({ seat: goal.seat, paw: j, kind, amount });
  }
  function viewDistance(y) {
    return Math.max(20, 385 + y);
  }
  return { start, card, coin, follow, finish, contacts, edgeGrip };
}
