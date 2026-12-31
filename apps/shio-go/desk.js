// The board stays put. Offset the eye along its horizontal camera axis.
// Measurements for the engraved key meshes must remain in the neutral view.
export let eye = 0;
export function neutralBox(el) {
  const r = el.getBoundingClientRect();
  if (eye) r.x += eye;
  return r;
}
export function desk(sheet, root, animate, scene) {
  let side = 0,
    progress = 0,
    raf = 0,
    returning = false;
  const paint = () => {
    eye = 1.27 * innerWidth * side * progress;
    const shift = eye ? -eye + 'px' : '';
    root.style.translate = shift;
    document.getElementById('felt').firstElementChild.style.translate = shift;
    document.documentElement.style.setProperty('--desk-light', Math.abs(progress));
    sheet.style.translate = side ? (1 - progress) * 1.27 * innerWidth * side + 'px' : '';
    const tilt = side ? (1 - progress) * -side * 8 : 0;
    sheet.style.setProperty('--swing', tilt + 'deg');
    scene()?.travel(eye);
  };
  function reset() {
    if (!side) return;
    cancelAnimationFrame(raf);
    raf = 0;
    side = progress = 0;
    returning = false;
    delete sheet.dataset.station;
    paint();
  }
  function go(end) {
    const start = performance.now(),
      from = progress;
    const duration = (end ? 620 : 500) * Math.sqrt(Math.abs(end - from));
    cancelAnimationFrame(raf);
    function tick() {
      const t = animate() && duration ? Math.min(1, (performance.now() - start) / duration) : 1;
      const f = t * t * t * (10 + t * (-15 + 6 * t));
      progress = from + (end - from) * f;
      if (t === 1) progress = end;
      if (t === 1 && !end) {
        reset();
        sheet.close();
        return;
      }
      paint();
      raf = t < 1 ? requestAnimationFrame(tick) : 0;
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
  sheet.addEventListener('cancel', (e) => {
    if (back()) e.preventDefault();
  });
  sheet.addEventListener('close', () => {
    if (!sheet.open) reset();
  });
  window.addEventListener('resize', () => {
    if (side) paint();
  });
  return {
    back,
    reset,
    open(direction) {
      if (!direction) {
        reset();
        return;
      }
      const same = direction === side;
      if (!same) reset();
      side = direction;
      sheet.dataset.station = direction > 0 ? 'case' : 'book';
      const button = sheet.querySelector('header [data-do="close"]');
      button.textContent = direction > 0 ? '‹ Назад' : 'Назад ›';
      if (!same || returning) {
        returning = false;
        go(1);
      }
    },
  };
}
