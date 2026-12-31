import { paint, boardTexture } from './board.js';

const decimal = (n) => String(n).replace('.', ',');
export async function folio(canvas, game, opt, date) {
  const r = game.result;
  const counted = r.black != null && r.white != null;
  const texture = boardTexture(opt.theme);
  if (!texture.complete) await texture.decode();
  const c = canvas.getContext('2d');
  canvas.width = 1200;
  canvas.height = 1560;
  c.drawImage(texture, 0, 0, 1200, 1560);
  const wash = c.createLinearGradient(0, 0, 650, 1560);
  wash.addColorStop(0, '#1b3932ec');
  wash.addColorStop(1, '#0c1917fa');
  c.fillStyle = wash;
  c.fillRect(16, 16, 1168, 1528);
  c.strokeStyle = '#d9b885';
  c.lineWidth = 2;
  c.strokeRect(35, 35, 1130, 1490);
  c.textAlign = 'center';
  function line(txt, x, y, size, color = '#fff3dc', width = 1040) {
    c.font = size + 'px Georgia,serif';
    c.fillStyle = color;
    c.fillText(txt, x, y, width);
  }
  const gold = '#e5c797';
  const stamp = new Date(date).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  line('Go    ·    ' + game.size + ' × ' + game.size + '    ·    ' + stamp, 600, 112, 36, gold);
  line(r.winner === 1 ? 'Победа чёрных' : 'Победа белых', 600, 210, 80);
  const stone = (x, color) => {
    const grad = c.createRadialGradient(x - 10, 272, 0, x, 282, 29);
    grad.addColorStop(0, color === 1 ? '#65666b' : '#fffefa');
    grad.addColorStop(1, color === 1 ? '#07090e' : '#c7bca5');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(x, 282, 28, 0, 2 * Math.PI);
    c.fill();
  };
  if (counted) {
    stone(336, 1);
    stone(864, 2);
    line(decimal(r.black), 466, 304, 66, r.winner === 1 ? gold : undefined, 176);
    line('·', 600, 299, 64, gold);
    line(decimal(r.white), 734, 304, 66, r.winner === 2 ? gold : undefined, 176);
  } else line(r.timeout ? 'По времени' : 'Соперник сдался', 600, 295, 48, gold);

  const board = document.createElement('canvas');
  paint(
    board,
    { ...game, lastMove: null },
    { ...opt, exportWidth: 940, span: 0.965, three: false, coords: false, pitch: 0, yaw: 0, field: 0 },
    null,
    counted,
  );
  c.save();
  c.shadowColor = '#040805b0';
  c.shadowBlur = 36;
  c.shadowOffsetY = 19;
  c.drawImage(board, 74, 330, 1052, 1052);
  c.restore();
  const info = [
    ['Ходов', game.moves.length],
    ['Сняли чёрные', game.captures[1]],
    ['Сняли белые', game.captures[2]],
    ['Коми', decimal(game.komi)],
  ];
  info.forEach(([label, value], i) => {
    const x = 207 + i * 262;
    line(label, x, 1414, 33, gold, 244);
    line(value, x, 1483, 54);
  });
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('PNG'))), 'image/png'),
  );
}
