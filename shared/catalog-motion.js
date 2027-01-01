// Keep controls live. Only cards that intersect the viewport get a compositor animation.
export function createCatalogMotion(list, reduced) {
  const active = new Map();
  const canAnimate = () => !document.hidden && !reduced.matches && typeof list.animate === 'function';

  function stop() {
    for (const animation of active.values()) animation.cancel();
    active.clear();
  }
  reduced.addEventListener('change', stop);
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  function play(node, from, duration) {
    active.get(node)?.cancel();
    const animation = node.animate([from, { transform: 'none', opacity: 1 }], {
      duration, easing: 'cubic-bezier(.2,.8,.2,1)'
    });
    active.set(node, animation);
    const done = () => { if (active.get(node) === animation) active.delete(node); };
    animation.finished.then(done, done);
  }

  function visibleRects() {
    const rects = new Map();
    const bottom = innerHeight;
    for (const card of list.children) {
      const rect = card.getBoundingClientRect();
      if (rect.top >= bottom && !active.size) break;
      if (rect.width && rect.bottom > 0 && rect.top < bottom) rects.set(card, rect);
    }
    return rects;
  }

  function update(render, reason) {
    if (!reason || !canAnimate()) return render();
    const navigation = reason === 'view';
    // Sample the current visual positions before interrupting an in-flight rearrangement.
    const before = navigation ? new Map() : visibleRects();
    stop();
    render();
    const home = document.documentElement.dataset.deckView === 'home';
    const after = home ? new Map() : visibleRects();
    if (navigation) {
      const surface = document.querySelector(home ? '#deck-home' : '.command-deck');
      play(surface, { transform: 'translateY(6px)', opacity: .65 }, 170);
    }
    if (!home && !list.childElementCount) {
      play(document.querySelector('#empty-state'), { transform: 'translateY(5px)', opacity: .5 }, 140);
    }
    for (const [card, rect] of after) {
      const old = before.get(card);
      const dx = old ? old.left - rect.left : 0;
      const dy = old ? old.top - rect.top : 0;
      const scale = old ? old.width / rect.width : 1;
      if (old && Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(scale - 1) < .01) continue;
      // Long-distance swaps would send unrelated icons flying over each other.
      const nearby = old && Math.abs(dy) < rect.height * .45 && Math.abs(dx) < rect.width * .95;
      const from = nearby
        ? { transform: `translate(${dx}px,${dy}px) scale(${scale})`, opacity: 1 }
        : { transform: 'translateY(7px) scale(.98)', opacity: .38 };
      play(card, from, reason === 'search' ? 120 : nearby ? 210 : 165);
    }
  }

  return { update, stop };
}
