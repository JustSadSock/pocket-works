// Keep the old key readable. A failed write never deletes the last good copy.
export function vault(key, notify) {
  let db,
    revision = 0,
    lastError = '',
    localProblem = '',
    idbProblem = '',
    status = 'Пока нет записей',
    bytes = 0,
    protect = false;
  const describe = (e) =>
    e?.name === 'QuotaExceededError'
      ? 'исчерпана квота'
      : e?.name === 'SecurityError'
        ? 'доступ запрещён'
        : e?.name || 'ошибка записи';
  function warn(message) {
    if (lastError !== message) {
      lastError = message;
      notify(message);
    }
  }
  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('pocket-works:shio-go', 1);
      const timeout = setTimeout(() => reject(new DOMException('storage', 'TimeoutError')), 3500);
      req.addEventListener('success', () => clearTimeout(timeout));
      req.addEventListener('error', () => clearTimeout(timeout));
      req.onupgradeneeded = () => req.result.createObjectStore('snapshots');
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(Error('blocked'));
      req.onsuccess = () => {
        req.result.onversionchange = () => {
          req.result.close();
          db = null;
        };
        resolve(req.result);
      };
    });
  }
  async function transaction(op) {
    db ??= open().catch((e) => {
      db = null;
      throw e;
    });
    const conn = await db;
    return new Promise((resolve, reject) => {
      const tx = conn.transaction('snapshots', op ? 'readwrite' : 'readonly'),
        store = tx.objectStore('snapshots');
      const req = op ? op(store) : store.get(key);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  function decode(raw) {
    if (!raw) return null;
    const record = JSON.parse(raw);
    if (!record || typeof record !== 'object' || Array.isArray(record)) throw new SyntaxError();
    return record;
  }
  async function read() {
    let a, b;
    try {
      a = decode(localStorage.getItem(key));
    } catch (e) {
      localProblem = describe(e);
      protect = e.name === 'SyntaxError';
    }
    try {
      b = decode(await transaction());
    } catch (e) {
      idbProblem = describe(e);
    }
    const useB = b && (!a || b.revision > (a.revision || 0));
    const record = (useB ? b : a) || {};
    revision = Number(record.revision) || 0;
    if (a || b) {
      status = useB ? 'IndexedDB' : 'localStorage';
      bytes = new Blob([JSON.stringify(record)]).size;
    } else if (localProblem && idbProblem) warn('Не удалось прочитать данные. Подробности в настройках.');
    return record;
  }
  function write(state) {
    const rev = (revision = Math.max(Date.now(), revision + 1));
    let raw;
    try {
      raw = JSON.stringify({ ...state, revision: rev });
    } catch (e) {
      warn('Ошибка подготовки записи · ' + describe(e));
      return;
    }
    bytes = new Blob([raw]).size;
    if (!protect)
      try {
        localStorage.setItem(key, raw);
        localProblem = '';
        status = 'localStorage';
        lastError = '';
        return;
      } catch (e) {
        localProblem = describe(e);
      }
    status = 'Запись…';
    transaction((s) => s.put(raw, key))
      .then(() => {
        if (rev !== revision) return;
        status = 'IndexedDB';
        idbProblem = '';
        lastError = '';
      })
      .catch((e) => {
        if (rev !== revision) return;
        idbProblem = describe(e);
        status = 'Только в памяти';
        warn(
          'Сохранение только в памяти. ' +
            localProblem +
            ' · ' +
            idbProblem +
            '. Скачайте копию в настройках.',
        );
      });
  }
  return {
    read,
    write,
    report: () =>
      [
        status,
        bytes ? Math.ceil(bytes / 1024) + ' КБ' : '',
        localProblem && 'localStorage · ' + localProblem,
        idbProblem && 'IndexedDB · ' + idbProblem,
      ]
        .filter(Boolean)
        .join(' · '),
    reset() {
      try {
        localStorage.removeItem(key);
      } catch {}
      return transaction((s) => s.delete(key)).catch(() => {});
    },
  };
}
