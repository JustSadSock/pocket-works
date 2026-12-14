// Standard battles retain their published key. A previously saved research
// Astra battle may coexist there until its exact bytes have been copied safely.
const parse = (raw) => {
  try {
    const v = JSON.parse(raw);
    return v?.state?.units?.length && v.state.terrain ? v : null;
  } catch { return null; }
};
const mode = (v) => v ? (v.state.astra ? 'astra' : 'classic') : null;
export function createBattleSaves(storage, key) {
  const astraKey = key + ':astra', recoveryKey = astraKey + ':recovered';
  const get = (name) => {try { return storage.getItem(name); } catch { return null; }};
  const raw = (slot) => {
    if (slot === 'astra') {
      const separate = get(astraKey);
      if (mode(parse(separate)) === 'astra') return separate;
    } else if (slot !== 'classic') return null;
    const original = get(key);
    return mode(parse(original)) === slot ? original : null;
  };
  return {
    raw,
    read(slot) { return parse(raw(slot)); },
    write(serialized) {
      const slot = mode(parse(serialized));
      if (!slot) throw new TypeError('Invalid battle save');
      const original = get(key), separate = get(astraKey);
      if (mode(parse(original)) === 'astra' && original !== separate &&
          (slot === 'classic' || serialized !== original)) {
        const backup = separate === null && slot === 'classic' ? astraKey : recoveryKey;
        if (get(backup) !== original) {
          if (get(backup) !== null) throw new Error('A different recovered Astra save already exists');
          storage.setItem(backup, original);
        }
      }
      storage.setItem(slot === 'astra' ? astraKey : key, serialized);
      return slot;
    }
  };
}
