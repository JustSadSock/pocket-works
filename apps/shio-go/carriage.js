// The two interchangeable control panels share one carriage. Its position
// drives the native hit plane and every mesh on that plane in the same frame.
export function carriage(options, refresh, fx, animate) {
  const positions = new Map();
  let finish;
  const sheet = options.closest('dialog');
  const settle = () => finish?.();
  sheet.addEventListener('close', settle, { once: true });
  options.addEventListener('pointerdown', settle, true);
  options.addEventListener('keydown', settle, true);
  return (from, to, sign, select, key) => {
    if (from === to) return;
    settle();
    const width = options.clientWidth;
    const old = options.scrollTop;
    const left = from.offsetLeft,
      top = from.offsetTop;
    const w = from.offsetWidth,
      h = from.offsetHeight;
    positions.set(from, old);
    select();
    options.scrollTop = positions.get(to) || 0;
    fx('drawer', key);
    if (!animate() || !width) {
      refresh();
      return;
    }
    const stop = options.scrollTop;
    from.inert = true;
    from.dataset.leaving = '';
    Object.assign(from.style, {
      position: 'absolute',
      width: w + 'px',
      height: h + 'px',
      left: left + 'px',
      top: top + stop - old + 'px',
      minHeight: '0',
    });
    const bar = document.createElement('div');
    bar.className = 'runner';
    bar.setAttribute('aria-hidden', 'true');
    bar.style.height = options.clientHeight + 'px';
    bar.style.top = stop + 'px';
    options.append(bar);
    options.classList.add('movingTray');
    let raf, start;
    function shift(pane, x) {
      pane.travelX = x;
      pane.style.transform = 'translateX(' + x + 'px)';
    }
    finish = () => {
      cancelAnimationFrame(raf);
      finish = null;
      bar.remove();
      options.classList.remove('movingTray');
      delete from.dataset.leaving;
      from.inert = false;
      from.removeAttribute('style');
      to.style.transform = '';
      from.travelX = to.travelX = 0;
      options.scrollTop = stop;
      if (options.isConnected && sheet.open) refresh();
    };
    function frame() {
      if (!options.isConnected || !sheet.open || !animate() || width !== options.clientWidth) {
        settle();
        return;
      }
      const t = start == null ? 0 : Math.min(1, (performance.now() - start) / 460);
      if (t >= 1) {
        settle();
        fx('dock', key);
        return;
      }
      const u = t * t * (3 - 2 * t);
      const x = sign * (width + 8) * (1 - u);
      shift(to, x);
      shift(from, x - sign * (width + 8));
      bar.style.transform = 'translateX(' + (x + (sign < 0 ? width + 4 : -4)) + 'px)';
      refresh();
      start ??= performance.now();
      raf = requestAnimationFrame(frame);
    }
    frame();
  };
}

// A notch is a distance along the rail, independent of event frequency.
export function listenToRail(el, fx) {
  const stops = el.id === 'sun' ? 24 : 16;
  const step = () => Math.round(((+el.value - el.min) * stops) / (el.max - el.min));
  let at = step(),
    last = -Infinity;
  el.addEventListener('input', () => {
    const next = step();
    if (next === at) return;
    const now = performance.now();
    const edge = next === stops || next === 0;
    if (now - last >= (edge ? 52 : 86)) {
      fx(edge ? 'stop' : 'notch', el, 0, 0.74 + (next / stops) * 0.3);
      last = now;
    }
    at = next;
  });
}
