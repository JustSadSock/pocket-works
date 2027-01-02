import { PocketNet } from '../../shared/capabilities/net.js';

const storageKey = 'pocket-works:piko:session';
const failures = {
  room_full: 'Все шесть мест заняты',
  room_in_progress: 'Партия уже началась',
  room_not_found: 'Комната не найдена. Проверьте код.',
  account_already_in_room: 'Ваш Pocket ID уже за этим столом',
  game_unavailable: 'Обновите игру и попробуйте снова',
  server_at_capacity: 'Все столы заняты. Попробуйте позже.',
  rate_limited: 'Слишком много запросов. Повторите позже.',
  room_closed: 'Комната закрыта',
  invalid_token: 'Сессия истекла. Войдите заново.',
  illegal_move: 'Этот ход недоступен',
  stale_move: 'Стол обновился. Повторите ход.',
  host_only: 'Только для ведущего',
  seat_online: 'Игрок уже вернулся',
  waiting: 'Ждём второго игрока',
  not_in_room: 'Место больше не доступно',
};
export function roomCode(str) {
  let raw = String(str || '').trim();
  try {
    raw = new URL(raw).searchParams.get('room') || '';
  } catch {}
  return /^(?:[a-f\d]{8}|[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})$/i.test(raw)
    ? raw.slice(0, 8).toUpperCase()
    : '';
}
function restore() {
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey));
    if (data?.token && roomCode(data.roomId) && typeof data.name === 'string') return data;
  } catch {}
  return null;
}
export function rooms({ state, status, failure, rejected, awarded }) {
  let saved = restore(),
    client,
    attempt = 0,
    timeout,
    retry,
    pulse,
    botTimer,
    lock;
  function remember(data) {
    saved = data;
    try {
      if (data) sessionStorage.setItem(storageKey, JSON.stringify(data));
      else sessionStorage.removeItem(storageKey);
    } catch {}
  }
  function shutdown(leave = false) {
    clearTimeout(retry);
    clearTimeout(timeout);
    clearInterval(pulse);
    clearTimeout(botTimer);
    const c = client;
    client = null;
    if (leave && c?.roomId)
      try {
        c.leaveRoom();
      } catch {}
    c?.close();
    lock?.();
    lock = null;
    if (leave) remember(null);
  }
  function fail(message, forget = false) {
    shutdown();
    if (forget) remember(null);
    failure(message);
  }
  function lost() {
    shutdown();
    if (!saved || attempt >= 4) {
      failure('Нет связи с комнатой. Проверьте интернет.');
      return;
    }
    status('Восстанавливаем связь…');
    retry = setTimeout(() => connect({ resume: true }), Math.min(6000, 800 * 2 ** attempt++));
  }
  function watch() {
    clearTimeout(timeout);
    timeout = setTimeout(lost, 11500);
  }
  function send(action) {
    if (!client?.roomId) return;
    try {
      client.sendGame(action);
      watch();
    } catch {
      lost();
    }
  }
  function sync() {
    send({ type: 'sync' });
  }
  async function connect({ name, code, resume = false }) {
    shutdown();
    if (resume && !saved) return failure('Сессия уже закрыта');
    if (!resume) {
      attempt = 0;
      remember(null);
    }
    const session = resume ? saved : null;
    name = session?.name || name;
    // The PocketNet transport normally persists immediately. Only keep seats
    // after confirming that the joined room actually belongs to this game.
    const c = (client = new PocketNet({
      name,
      serverUrl: location.origin + '/pocketnet',
      token: session?.token,
      storage: null,
    }));
    const current = () => client === c;
    status(resume ? 'Возвращаемся за стол…' : 'Подключаемся…');
    watch();
    try {
      // Duplicating a tab copies sessionStorage. Don't steal an active seat.
      const tag = session?.tag || crypto.randomUUID?.();
      if (tag && navigator.locks) {
        const owned = await new Promise((resolve, reject) => {
          navigator.locks
            .request('piko:' + tag, { ifAvailable: true }, (entry) => {
              if (!current() || !entry) return resolve(false);
              return new Promise((release) => {
                lock = release;
                resolve(true);
              });
            })
            .catch(reject);
        });
        if (!current()) return;
        if (!owned) return fail('Этот стол открыт в другой вкладке', true);
      }
      c.on('disconnected', () => {
        if (current()) lost();
      });
      c.on('room_closed', () => {
        if (current()) fail(failures.room_closed, true);
      });
      c.on('error', ({ code }) => {
        if (!current()) return;
        clearTimeout(timeout);
        if (!c.roomId || code === 'not_in_room') {
          fail(
            failures[code] || 'Не удалось войти в комнату',
            ['not_in_room', 'room_not_found', 'room_in_progress'].includes(code)
          );
        } else {
          rejected(failures[code] || 'Действие не принято');
          sync();
        }
      });
      function apply(view, joined) {
        clearTimeout(timeout);
        clearTimeout(botTimer);
        // The room sets the deadline. Other seats are delayed backups in
        // case the host leaves, loses connectivity or backgrounds the tab.
        if (view.botAt != null && view.phase === 'play') {
          const { match, rev } = view;
          const delay = Math.max(0, view.botAt - view.serverTime) + (view.host ? 30 : 630 + view.me * 90);
          botTimer = setTimeout(() => {
            if (current() && !document.hidden) send({ type: 'botStep', match, rev });
          }, delay);
        }
        const g = view.game;
        if (g) {
          // Preserve the offline layout's array-length contract. Unknown
          // cards are holes, never made-up playable IDs or server secrets.
          g.deck = new Array(g.deckSize);
          g.discard = new Array(g.discardSize);
          g.players.forEach((q) => {
            if (!q.hand) q.hand = new Array(q.count);
          });
          if (g.choices.length) {
            if (g.deck.length) g.deck = g.choices;
            else g.discard = g.choices;
          }
        }
        state({ ...view, code: roomCode(c.roomId), signed: !!c.accountId }, joined);
      }
      c.on('room_joined', (msg) => {
        if (!current()) return;
        if (msg.gameId !== 'piko') {
          c.leaveRoom();
          return fail('Это код другой игры', true);
        }
        attempt = 0;
        remember({ token: c.token, roomId: msg.roomId, name, tag });
        apply(msg.state, true);
        pulse = setInterval(sync, 21000);
        if (resume) sync();
      });
      c.on('game_event', (msg) => {
        if (current() && msg.roomId === c.roomId && msg.event?.type === 'achievement_awarded')
          awarded?.(msg.event.payload?.id);
        if (current() && msg.roomId === c.roomId && msg.event?.type === 'state')
          apply(msg.event.payload, false);
      });
      await c.connect();
      if (!current()) {
        c.close();
        return;
      }
      if (session || code) c.joinRoom(session?.roomId || code);
      else c.createRoom('piko', {});
    } catch (error) {
      if (!current()) return;
      if (error.message.includes('invalid_token')) fail(failures.invalid_token, true);
      else if (error.message.includes('Pocket ID')) fail('Завершите настройку Pocket ID', true);
      else lost();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync();
  });
  window.addEventListener('pagehide', () => shutdown());
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && saved) connect({ resume: true });
  });
  return {
    get saved() {
      return saved;
    },
    get roomId() {
      return client?.roomId;
    },
    connect,
    send,
    shutdown,
    resume() {
      attempt = 0;
      connect({ resume: true });
    },
  };
}
