// The share card: a 1080x1350 "screenshot" of your Yapped thread, drawn on <canvas>.
// Same design system as the page: paper, ink, cobalt you-bubbles, white AI bubbles,
// highlighter yellow only behind the big numbers.

export const W = 1080, H = 1350;

const C = {
  paper: '#f1f2f6', ink: '#17151f', muted: '#6b6878', cobalt: '#2f4bff',
  bubble: '#ffffff', hl: '#ffd84a', line: '#dddde6', soft: '#c9cfff',
};
const DISPLAY = '"Bricolage Grotesque", "Arial Black", sans-serif';
const BODY = '"Instrument Sans", "Helvetica Neue", Arial, sans-serif';

const PAD = 64;          // screen side gutter
const BX = 40, BY = 28;  // bubble padding
const MAXW = 800;        // widest bubble
const GAP = 18;          // space between bubbles

// Canvas only draws a web font once it's loaded, and fonts the page hasn't used yet
// may not be. Ask for every face the card needs, then wait for the set to settle.
export async function fontsReady() {
  if (!document.fonts) return;
  await Promise.all([
    `800 120px ${DISPLAY}`, `700 30px ${DISPLAY}`,
    `400 38px ${BODY}`, `600 38px ${BODY}`,
  ].map(f => document.fonts.load(f).catch(() => {})));
  await document.fonts.ready;
}

function font(ctx, spec, stretch = 'normal') {
  ctx.font = spec;
  if ('fontStretch' in ctx) ctx.fontStretch = stretch; // Bricolage's wdth axis, where supported
}

// greedy word wrap
function wrap(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// rounded rect with a tighter "tail" corner, like the page's bubbles
function bubble(ctx, x, y, w, h, tail) {
  const r = 44, t = 12;
  const radii = tail === 'left' ? [r, r, r, t] : tail === 'right' ? [r, r, t, r] : [r, r, r, r];
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radii);
}

// ---------- content pieces: each can measure itself, then draw at (x, y) ----------
// A piece is { h, w, draw(ctx, x, y, color) }

function textPiece(ctx, text, maxW, size = 38, weight = 400) {
  font(ctx, `${weight} ${size}px ${BODY}`);
  const lines = wrap(ctx, text, maxW);
  const lh = Math.round(size * 1.3);
  return {
    w: Math.max(...lines.map(l => ctx.measureText(l).width)),
    h: lines.length * lh,
    draw(ctx, x, y, color) {
      font(ctx, `${weight} ${size}px ${BODY}`);
      ctx.fillStyle = color;
      ctx.textBaseline = 'alphabetic';
      lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh + size * 1.02));
    },
  };
}

// a big display number with the highlighter stripe behind its lower half
function bigPiece(ctx, text, size = 120) {
  font(ctx, `800 ${size}px ${DISPLAY}`);
  ctx.letterSpacing = `${-size * 0.03}px`;
  const w = ctx.measureText(text).width;
  ctx.letterSpacing = '0px';
  const cap = size * 0.72;            // approx cap height
  return {
    w: w + 8, h: size * 0.98,
    draw(ctx, x, y) {
      const base = y + cap + size * 0.1;
      ctx.fillStyle = C.hl;
      ctx.fillRect(x - 4, base - cap * 0.46, w + 12, cap * 0.46 + size * 0.1);
      font(ctx, `800 ${size}px ${DISPLAY}`);
      ctx.letterSpacing = `${-size * 0.03}px`;
      ctx.fillStyle = C.ink;
      ctx.fillText(text, x, base);
      ctx.letterSpacing = '0px';
    },
  };
}

function badgePiece(ctx, text) {
  font(ctx, `600 22px ${BODY}`);
  ctx.letterSpacing = '2.6px';
  const tw = ctx.measureText(text.toUpperCase()).width;
  ctx.letterSpacing = '0px';
  const w = tw + 36, h = 46;
  return {
    w, h,
    draw(ctx, x, y) {
      ctx.fillStyle = C.ink;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
      font(ctx, `600 22px ${BODY}`);
      ctx.letterSpacing = '2.6px';
      ctx.fillStyle = '#fff';
      ctx.fillText(text.toUpperCase(), x + 18, y + 31);
      ctx.letterSpacing = '0px';
    },
  };
}

// the personality label: cobalt display type, wrapped, shrinking if it's long
function personaPiece(ctx, text, maxW) {
  let size = 92, lines;
  for (; size >= 60; size -= 4) {
    font(ctx, `800 ${size}px ${DISPLAY}`, 'semi-condensed');
    ctx.letterSpacing = `${-size * 0.03}px`;
    lines = wrap(ctx, text, maxW);
    if (lines.length <= 2 && lines.every(l => ctx.measureText(l).width <= maxW)) break;
  }
  const w = Math.max(...lines.map(l => ctx.measureText(l).width));
  ctx.letterSpacing = '0px';
  const lh = size * 0.94;
  return {
    w, h: lines.length * lh + size * 0.12,
    draw(ctx, x, y) {
      font(ctx, `800 ${size}px ${DISPLAY}`, 'semi-condensed');
      ctx.letterSpacing = `${-size * 0.03}px`;
      ctx.fillStyle = C.cobalt;
      lines.forEach((l, i) => ctx.fillText(l, x, y + size * 0.8 + i * lh));
      ctx.letterSpacing = '0px';
    },
  };
}

// two stats side by side, split by a hairline; the numbers shrink if they'd collide
function pairPiece(ctx, stats, maxW) {
  const SEP = 64;
  let size = 96, cells, widths;
  for (; size >= 64; size -= 4) {
    cells = stats.map(([label, value]) => ({ label: textPiece(ctx, label, maxW / 2, 30, 400), value: bigPiece(ctx, value, size) }));
    widths = cells.map(c => Math.max(c.label.w, c.value.w));
    if (widths[0] + widths[1] + SEP <= maxW) break;
  }
  const h = Math.max(...cells.map(c => c.label.h + 8 + c.value.h));
  return {
    w: widths[0] + widths[1] + SEP, h,
    draw(ctx, x, y) {
      cells.forEach((c, i) => {
        const cx = x + (i ? widths[0] + SEP : 0);
        c.label.draw(ctx, cx, y, C.muted);
        c.value.draw(ctx, cx, y + c.label.h + 8);
      });
      ctx.fillStyle = C.line;
      ctx.fillRect(x + widths[0] + SEP / 2 - 1, y + 4, 2, h - 8);
    },
  };
}

function stack(pieces, gaps) {
  const h = pieces.reduce((n, p, i) => n + p.h + (i ? gaps[i - 1] ?? 10 : 0), 0);
  return { w: Math.max(...pieces.map(p => p.w)), h, pieces, gaps };
}

// ---------- the card ----------

// pick what goes on the card from the parsed stats
export function cardStats({ b, r, s, me, name }) {
  const extra = [];
  if (s.days > 1) extra.push(['Longest streak', `${s.days} days`]);
  if (r.total) extra.push(['Busiest hour', hourLabel(r.peakHour)]);
  if (extra.length < 2) extra.push(['Conversations', b.conversations.toLocaleString('en-IN')]);
  if (extra.length < 2) extra.push(['Words back', compact(b.aiWords)]);
  const year = (b.last || new Date()).getFullYear();
  const since = (b.first || b.last || new Date()).getFullYear();
  return { name, year, since, messages: b.userMsgs, pair: extra.slice(0, 2), label: me.label };
}

const hourLabel = h => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
const compact = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n.toLocaleString('en-IN');

export async function drawCard(canvas, st) {
  await fontsReady();
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // status bar
  font(ctx, `600 30px ${BODY}`);
  ctx.fillStyle = C.ink;
  ctx.fillText('9:41', PAD + 18, 70);
  drawSignal(ctx, W - PAD - 150, 46);

  // chat header: avatar, name, subtitle
  const cx = W / 2;
  ctx.fillStyle = C.ink;
  ctx.beginPath(); ctx.arc(cx, 140, 40, 0, Math.PI * 2); ctx.fill();
  font(ctx, `800 40px ${DISPLAY}`);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(st.name[0], cx, 154);
  font(ctx, `600 30px ${BODY}`);
  ctx.fillStyle = C.ink;
  ctx.fillText(st.name, cx, 218);
  font(ctx, `400 24px ${BODY}`);
  ctx.fillStyle = C.muted;
  ctx.fillText(st.since === st.year ? `your ${st.year}, wrapped` : `${st.since}–${st.year}, wrapped`, cx, 252);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.line;
  ctx.fillRect(0, 284, W, 2);

  // messages: you ask, the AI answers in three bubbles
  const inner = MAXW - BX * 2;
  const msgs = [
    { who: 'you', body: stack([textPiece(ctx, 'ok. how bad is it', inner)], []) },
    { who: 'ai', body: stack([
      bigPiece(ctx, st.messages.toLocaleString('en-IN')),
      textPiece(ctx, `messages sent to ${st.name}.`, inner),
    ], [6]) },
    { who: 'ai', body: stack([pairPiece(ctx, st.pair, inner)], []) },
    { who: 'ai', body: stack([badgePiece(ctx, 'Your AI personality'), personaPiece(ctx, st.label, inner)], [16]) },
  ];

  // like a real chat, the thread sits at the bottom of the screen, just above the footer
  const gapAfter = i => i === msgs.length - 1 ? 0 : msgs[i + 1].who === msgs[i].who ? 12 : 30;
  const total = msgs.reduce((n, m, i) => n + m.body.h + BY * 2 + gapAfter(i), 0);
  let y = Math.max(322, H - 132 - total);
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i], next = msgs[i + 1];
    const w = m.full ? MAXW : Math.min(MAXW, m.body.w + BX * 2);
    const h = m.body.h + BY * 2;
    const x = m.who === 'you' ? W - PAD - w : PAD;
    const tail = !next || next.who !== m.who ? (m.who === 'you' ? 'right' : 'left') : null;
    if (m.who === 'ai') {
      ctx.fillStyle = C.line;
      bubble(ctx, x, y + 3, w, h, tail); ctx.fill();
    }
    ctx.fillStyle = m.who === 'you' ? C.cobalt : C.bubble;
    bubble(ctx, x, y, w, h, tail); ctx.fill();
    let py = y + BY;
    m.body.pieces.forEach((p, j) => {
      p.draw(ctx, x + BX, py, m.who === 'you' ? '#fff' : C.ink);
      py += p.h + (m.body.gaps[j] ?? 0);
    });
    y += h + gapAfter(i);
  }

  // footer: wordmark + where to get yours
  const fy = H - 60;
  font(ctx, `800 48px ${DISPLAY}`);
  ctx.letterSpacing = '-1.6px';
  ctx.fillStyle = C.ink;
  ctx.fillText('yapp', PAD, fy);
  const yw = ctx.measureText('yapp').width;
  ctx.fillStyle = C.cobalt;
  ctx.fillText('ed', PAD + yw, fy);
  ctx.letterSpacing = '0px';
  font(ctx, `400 26px ${BODY}`);
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  ctx.fillText('Spotify Wrapped for your AI chats', W - PAD, fy - 4);
  ctx.textAlign = 'left';
  return y; // bottom of the last bubble, handy for checking it fits
}

function drawSignal(ctx, x, y) {
  ctx.fillStyle = C.ink;
  [10, 15, 20, 26].forEach((h, i) => { ctx.beginPath(); ctx.roundRect(x + i * 10, y + 26 - h, 7, h, 2); ctx.fill(); });
  // battery
  ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x + 62, y + 2, 52, 24, 7); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x + 67, y + 7, 34, 14, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + 117, y + 10, 4, 8, 2); ctx.fill();
}

export const toBlob = canvas => new Promise(r => canvas.toBlob(r, 'image/png'));
