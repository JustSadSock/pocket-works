// Pixel-space description of the one table plane. At height .89, the camera
// axis intersects the centre of the board camera at (cx,cy). S is pixels
// per world unit at that depth. Local panel coordinates use CSS pixels.
export let eye = 0;
export function neutralBox(el) {
  const r = el.getBoundingClientRect();
  if (eye) r.x += eye;
  return r;
}
export function surface(cam) {
  const sheet = document.getElementById('sheet');
  if (!sheet.open || !sheet.dataset.station) return;
  const W = innerWidth,
    H = innerHeight,
    w = sheet.offsetWidth,
    h = sheet.offsetHeight;
  if (!w || !h) return;
  const side = sheet.dataset.station === 'case' ? 1 : -1;
  const { cx, cy, f, t, S } = cam;
  let sin = Math.sin(t),
    cos = Math.cos(t);
  const school = sheet.hasAttribute('data-school');
  const angle = school && cam.redraw ? sheet.twist || 0 : 0;
  const height = school ? Math.min(54, Math.max(34, w * 0.065)) : Math.min(44, Math.max(29, w * 0.049));
  // Bound the near corners against the viewport. Sizes stay constant
  // throughout the dolly, independent of the moving screen rectangle.
  let k = Math.min(1.16, (W - 16) / (w + 22), (H - 24) / (h * cos + 50)),
    U,
    Z,
    A;
  function place() {
    U = height * k - 0.89 * S;
    const off = H / 2 - cy - Math.min(36, (h * h * k * k * sin * cos) / (4 * f)) - height * sin * k * 0.42;
    Z = (off * (1 - (U * cos) / f) + U * sin) / (cos + (off * sin) / f);
    A = 1 - (Z * sin + U * cos) / f;
  }
  for (let i = 0; i < 4; i++) {
    place();
    const near = A - (h * k * 0.5 * sin) / f;
    k *= Math.min(
      1,
      ((W - 19) * near) / (k * (w + 14 + (h * sin * Math.abs(cx - W / 2)) / f)),
      ((H - 29) * near) / (k * (h * cos + height * sin + 22)),
    );
  }
  place();
  const x = side * W * 1.14 + (W / 2 - cx) * A;
  // Inspect the book by orbiting the camera, without moving its base
  // or refitting the field of view to the foreshortened page.
  if (cam.inspect) {
    sin = Math.sin(t + cam.inspect);
    cos = Math.cos(t + cam.inspect);
  }
  const x0 = x - eye - w * 0.5 * k;
  const z0 = Z - h * 0.5 * k;
  const d = 1 - (z0 * sin + U * cos) / f,
    dz = (-sin * k) / f;
  // Project the top surface as a homography. This gives native controls
  // and their touch regions the same perspective division as the mesh.
  sheet.style.transform =
    'matrix3d(' +
    [
      k,
      0,
      0,
      0,
      cx * dz,
      cy * dz + k * cos,
      0,
      dz,
      0,
      0,
      1,
      0,
      cx * d + x0,
      cy * d + z0 * cos - U * sin,
      0,
      d,
    ].join(',') +
    ')' +
    (angle
      ? ' translate(' +
        w / 2 +
        'px,' +
        h / 2 +
        'px) rotate(' +
        angle +
        'rad) translate(' +
        -w / 2 +
        'px,' +
        -h / 2 +
        'px)'
      : '');
  // Intersect the ray through a point on the paper with a parallel raised face.
  function raised(px, pz, lift) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const ax = x - eye + k * (c * px - s * pz),
      az = Z + k * (s * px + c * pz);
    const q = (lift * k) / (f * cos - U);
    const dx = (-ax * q) / k,
      dz = ((f * sin - az) * q) / k;
    return { x: px + c * dx + s * dz, z: pz - s * dx + c * dz };
  }
  return { sheet, w, h, height, side, school, angle, raised, x: x / S, z: Z / S, unit: k / S };
}
export function desk(sheet, root, animate, scene) {
  let side = 0,
    progress = 0,
    raf = 0,
    returning = false;
  const paint = () => {
    eye = 1.14 * innerWidth * side * progress;
    const shift = eye ? -eye + 'px' : '';
    root.style.translate = shift;
    document.getElementById('felt').firstElementChild.style.translate = shift;
    const active = scene()?.travel(eye);
    if (!active && side) {
      delete sheet.dataset.solid;
      surface({
        cx: innerWidth / 2,
        cy: innerHeight / 2,
        S: Math.min(innerWidth, innerHeight) / 11,
        f: Math.max(innerWidth, innerHeight) * 3.6,
        t: (29 * Math.PI) / 180,
      });
    }
  };
  let drag, recoil;
  function release() {
    drag = null;
    const start = performance.now(),
      from = sheet.twist || 0;
    const tilt = sheet.lean || 0;
    if (!from && !tilt) return;
    cancelAnimationFrame(recoil);
    function settle() {
      const t = animate() ? Math.min(1, (performance.now() - start) / 350) : 1;
      sheet.twist = from * (1 - t) ** 3;
      sheet.lean = tilt * (1 - t) ** 3;
      refresh();
      if (t < 1) recoil = requestAnimationFrame(settle);
    }
    settle();
  }
  sheet.addEventListener('pointerdown', (e) => {
    if (
      !sheet.hasAttribute('data-school') ||
      !sheet.dataset.solid ||
      !e.isPrimary ||
      e.button ||
      !e.target.closest('header') ||
      e.target.closest('button')
    )
      return;
    cancelAnimationFrame(recoil);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lean: sheet.lean || 0, angle: sheet.twist || 0 };
    sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag?.id) return;
    const limit = Math.min(0.183, (0.129 * innerWidth) / innerHeight);
    const delta = (e.clientX - drag.x) / sheet.offsetWidth;
    sheet.lean = Math.min(0.49, Math.max(0, drag.lean + ((e.clientY - drag.y) * 1.8) / sheet.offsetHeight));
    sheet.twist = Math.max(-limit, Math.min(limit, drag.angle + delta));
  });
  for (const event of ['pointerup', 'lostpointercapture', 'pointercancel'])
    sheet.addEventListener(event, (e) => {
      if (e.pointerId === drag?.id) release();
    });
  function reset() {
    if (!side) return;
    cancelAnimationFrame(raf);
    raf = 0;
    cancelAnimationFrame(recoil);
    drag = null;
    sheet.twist = sheet.lean = 0;
    side = progress = 0;
    returning = false;
    sheet.classList.add('travelDone');
    delete sheet.dataset.station;
    delete sheet.dataset.solid;
    sheet.style.transform = '';
    paint();
  }
  function go(end) {
    // Creating a new 3D station can take several frames on a cold GPU.
    // Start travel after it is mounted so the camera never skips ahead.
    let start;
    const from = progress;
    const duration = (end ? 725 : 595) * Math.sqrt(Math.abs(end - from));
    cancelAnimationFrame(raf);
    function tick() {
      const now = performance.now();
      const t = animate() && duration ? Math.min(1, (now - (start ?? now)) / duration) : 1;
      const f = t * t * t * (10 + t * (-15 + 6 * t));
      progress = from + (end - from) * f;
      if (t === 1) progress = end;
      if (t === 1 && !end) {
        // The dolly already took the entire control surface offscreen.
        // Do not crossfade it again in the native dialog's top layer.
        sheet.close();
        reset();
        return;
      }
      paint();
      raf =
        t < 1
          ? requestAnimationFrame(() => {
              start ??= performance.now();
              tick();
            })
          : 0;
    }
    tick();
  }
  const back = () => {
    if (!side) return false;
    if (!returning) {
      returning = true;
      go(0);
    }
    return true;
  };
  function refresh() {
    if (side) paint();
  }
  sheet.addEventListener('cancel', (e) => {
    if (back()) e.preventDefault();
  });
  sheet.addEventListener('close', () => {
    if (!sheet.open) reset();
  });
  window.addEventListener('resize', refresh);
  let actionFrame = 0;
  const repaint = () => {
    if (side && !actionFrame)
      actionFrame = requestAnimationFrame(() => {
        actionFrame = 0;
        refresh();
      });
  };
  for (const event of ['scroll', 'input', 'change', 'click', 'pointerdown', 'pointerup', 'pointercancel'])
    sheet.addEventListener(event, repaint, true);
  sheet.addEventListener(
    'pointermove',
    (e) => {
      if (e.buttons) repaint();
    },
    true,
  );
  // Motion on the paper shares the same frame as hover, drag and scroll.
  sheet.repaint = repaint;
  new ResizeObserver(refresh).observe(sheet);
  for (const action of [
    'pointerdown',
    'pointerup',
    'pointercancel',
    'lostpointercapture',
    'pointerover',
    'pointerout',
  ])
    sheet.addEventListener(
      action,
      (e) => {
        if (side && e.target.closest('header button,.studyTabs button,.recordLeaf button'))
          repaint();
      },
      true,
    );
  return {
    back,
    reset,
    refresh,
    open(direction) {
      if (!direction) {
        reset();
        sheet.classList.remove('travelDone');
        return;
      }
      const same = direction === side;
      if (!same) reset();
      side = direction;
      sheet.classList.add('travelDone');
      sheet.dataset.station = direction > 0 ? 'case' : 'book';
      const button = sheet.querySelector('header [data-do="close"]');
      button.textContent = direction > 0 ? '‹ Назад' : 'Назад ›';
      if (!same || returning) {
        returning = false;
        go(1);
      } else refresh();
    },
  };
}
