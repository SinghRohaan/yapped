import { ExportError, normalise, basics, rhythm, streak, manners, topics, opener, personality } from './parse.js';
import { drawCard, cardStats, toBlob } from './card.js';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-IN');
const date = d => d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let pending = null; // { data, label }
const emptyField = $('field').innerHTML;

function clearFile() {
  pending = null;
  $('file').value = ''; // so picking the same file again still counts as a change
  $('field').innerHTML = emptyField;
  $('field').classList.remove('has');
  $('send').disabled = true;
}

function setFile(name, data, label) {
  pending = { data, label };
  $('field').textContent = name;
  $('field').classList.add('has');
  $('send').disabled = false;
  $('err').hidden = true;
}

function fail(msg) {
  $('err').textContent = msg;
  $('err').hidden = false;
}

// say what went wrong, then what to do about it
function explain(e, f) {
  if (e instanceof ExportError) return e.message;
  if (e instanceof SyntaxError) return `${f.name} is damaged or only partly downloaded. Download your export again, unzip it and add conversations.json.`;
  return `Your browser couldn't open ${f.name}. Move it out of any zip or cloud folder, or try on a computer if it's a very big export.`;
}

async function readFile(f) {
  clearFile();
  $('err').hidden = true;
  if (/\.zip$/i.test(f.name)) return fail(`${f.name} is still zipped. Unzip it first, then add the conversations.json inside.`);
  if (!/\.json$/i.test(f.name)) return fail(`${f.name} isn't the right file. Add conversations.json from your unzipped export.`);
  $('field').textContent = `Reading ${f.name}…`;
  try {
    const data = JSON.parse(await f.text());
    const { convos } = normalise(data); // validate early so the error shows in the composer
    if (!convos.some(c => c.messages.some(m => m.role === 'user')))
      throw new ExportError("This export has chats, but no messages from you. Export again from the account you chat on.");
    setFile(f.name, data);
  } catch (e) {
    clearFile();
    fail(explain(e, f));
  }
}

const hourLabel = h => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // show Monday first
const plural = (n, one, many = one + 's') => `${fmt(n)} ${n === 1 ? one : many}`;
const short = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// a small bar chart that lives inside an AI bubble; one series, peak in full cobalt
function bars(values, labels, ticks, peak, desc) {
  const max = Math.max(...values, 1);
  const cols = values.map((v, i) =>
    `<span class="col${i === peak ? ' peak' : ''}${v ? '' : ' zero'}" style="--h:${(v / max * 100).toFixed(1)}%" title="${labels[i]}: ${plural(v, 'message')}"></span>`).join('');
  const axis = ticks.map(([i, t]) => `<span style="grid-column:${i + 1}"${i === peak ? ' class="on"' : ''}>${t}</span>`).join('');
  const table = values.map((v, i) => `${labels[i]} ${v}`).join(', ');
  return `<div class="chart" style="--n:${values.length}">
    <div class="bars" role="img" aria-label="${desc}. ${table}.">${cols}</div>
    <div class="axis" aria-hidden="true">${axis}</div></div>`;
}

const big = v => `<span class="big"><mark>${v}</mark></span>`;

// a script of messages: the AI "texts you" your Wrapped
const TOPIC_NAMES = { code: 'Code', career: 'Career', writing: 'Writing', travel: 'Travel', food: 'Food', money: 'Money', learning: 'Learning' };

function script(b, name, r, s, p, t, o, me) {
  const ratio = b.userWords ? Math.round(b.aiWords / b.userWords) : 0;
  const avg = b.conversations ? ((b.userMsgs + b.aiMsgs) / b.conversations).toFixed(1) : '0';
  const lines = [
    ['you', 'ok. how bad is it'],
    ['ai', `You started <span class="big"><mark>${fmt(b.conversations)}</mark></span>conversations with ${name}.`],
    ['ai', `And sent <span class="big"><mark>${fmt(b.userMsgs)}</mark></span>messages. That's ${avg} messages per chat on average.`],
    ['you', 'that seems fine actually'],
    ['ai', `You typed ${fmt(b.userWords)} words. ${name} typed back <span class="big"><mark>${fmt(b.aiWords)}</mark></span>words. That's ${ratio}× more than you.`],
  ];
  if (b.longest) {
    lines.push(['you', 'which chat got out of hand']);
    lines.push(['ai', `"${esc(b.longest.title)}". It went <span class="big"><mark>${fmt(b.longest.messages)}</mark></span>messages deep.`]);
  }

  if (t.top.length) {
    lines.push(['you', 'what did we even talk about']);
    const lead = t.top[0];
    lines.push(['ai', `Mostly ${TOPIC_NAMES[lead.name].toLowerCase()} stuff. It came up in${big(fmt(lead.count))}${lead.count === 1 ? 'chat' : 'chats'}. Here's your top ${t.top.length === 1 ? 'one' : t.top.length}:`]);
    lines.push(['chips', t.top.map((x, i) =>
      `<span class="chip${i === 0 ? ' top' : ''}" style="--i:${i}">${TOPIC_NAMES[x.name]}<b>${fmt(x.count)}</b></span>`).join('')]);
  }

  if (o) {
    lines.push(['you', 'do I always start the same way']);
    lines.push(['ai', `Pretty much. ${plural(o.count, 'chat')} opened with<span class="quote">"${esc(o.phrase)}…"</span>Iconic opener. Never change.`]);
  }

  if (r.total) {
    const hourNames = r.hours.map((_, h) => hourLabel(h));
    lines.push(['you', 'when do I even do this']);
    const tied = r.hours.findIndex((v, h) => h !== r.peakHour && v === r.hours[r.peakHour]);
    lines.push(['ai', `Your busiest hour is${big(hourLabel(r.peakHour))}That's when ${plural(r.hours[r.peakHour], 'message')} went out${tied >= 0 ? ` (${hourLabel(tied)} tied it)` : ''}.`
      + bars(r.hours, hourNames, [[0, '12am'], [6, '6am'], [12, '12pm'], [18, '6pm']], r.peakHour, 'Messages by hour of day')]);
    const week = WEEK.map(d => r.weekdays[d]);
    lines.push(['ai', `And your busiest day is${big(DAYS[r.peakDay])}`
      + bars(week, WEEK.map(d => DAYS[d]), WEEK.map((d, i) => [i, DAYS[d][0]]), WEEK.indexOf(r.peakDay), 'Messages by day of week')]);

    if (r.late >= 5 && r.lateShare >= 0.1) {
      lines.push(['you', 'and the late nights?']);
      lines.push(['ai', `<span class="badge">3am yapper</span>${big(Math.round(r.lateShare * 100) + '%')}of your messages went out between midnight and 5am. Go to bed.`]);
    } else if (r.late) {
      lines.push(['ai', `Only ${plural(r.late, 'message')} after midnight. You mostly sleep. Respect.`]);
    }
  }

  if (s.days) {
    lines.push(['you', 'do I have a streak at least']);
    lines.push(['ai', s.days > 1
      ? `Your longest streak:${big(s.days + ' days')}in a row, ${short(s.start)} to ${short(s.end)}. You showed up on ${fmt(s.activeDays)} days in total.`
      : `Longest streak:${big('1 day')}You never chatted two days running. Healthy, honestly.`]);
  }

  const politeness = p.please + p.thanks + p.sorry;
  lines.push(['you', 'am I at least polite']);
  lines.push(['ai', `You said "please"${big(fmt(p.please))}${p.please === 1 ? 'time' : 'times'}.`
    + `<span class="trio"><span><b>${fmt(p.thanks)}</b>thanks</span><span><b>${fmt(p.sorry)}</b>sorry</span></span>`
    + (politeness === 0 ? 'Not a single one. Noted.' : p.sorry === 0 ? 'Never once said sorry, though. Iconic.' : 'Very well brought up.')]);

  lines.push(['you', 'ok so what kind of AI user am I']);
  lines.push(['ai', `<span class="badge">Your AI personality</span><span class="persona">${esc(me.label)}</span>${esc(me.why)}`]);

  lines.push(['you', 'ok send me the receipts']);
  lines.push(['card', '']);
  lines.push(['ai', 'Post it, send it to the group chat, deny everything.']);
  return lines;
}

// ---------- share card ----------
let card = null; // { stats, blob, url }

// the card arrives like a photo the AI texted you
function cardBubble(still) {
  const m = document.createElement('div');
  m.className = 'msg ai photo' + (still ? '' : ' arrive');
  const img = new Image();
  img.alt = `Your Yapped card: ${fmt(card.stats.messages)} messages, ${card.stats.pair.map(([l, v]) => `${l.toLowerCase()} ${v}`).join(', ')}, and your AI personality, ${card.stats.label}.`;
  img.width = 1080; img.height = 1350;
  m.append(img);
  card.ready.then(() => { img.src = card.url; }, () => m.replaceChildren("I couldn't draw your card in this browser. Update it or try Chrome, or just screenshot this chat."));
  return m;
}

async function makeCard(stats) {
  if (card?.url) URL.revokeObjectURL(card.url);
  card = { stats };
  card.ready = (async () => {
    const canvas = document.createElement('canvas');
    await drawCard(canvas, stats);
    card.blob = await toBlob(canvas);
    card.url = URL.createObjectURL(card.blob);
  })();
}

$('download').addEventListener('click', async () => {
  if (!card) return;
  try {
    await card.ready;
  } catch {
    return shareFail("There's no card to download. Update your browser or try Chrome, or just screenshot this chat.");
  }
  const a = document.createElement('a');
  a.href = card.url;
  a.download = `yapped-${card.stats.year}.png`;
  document.body.append(a);
  a.click();
  a.remove();
});

function shareFail(msg) {
  $('shareErr').textContent = msg;
  $('shareErr').hidden = false;
}

// the words that go with the card; links back to wherever this copy of Yapped lives
function shareText(st) {
  const here = /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname)
    ? location.origin + location.pathname : 'https://github.com/SinghRohaan/yapped';
  const stats = st.pair.map(([l, v]) => `${l}: ${v}`).join('. ');
  return `I sent ${st.name} ${fmt(st.messages)} messages. ${stats}. Apparently I'm "${st.label}".\n\nHow much did you yap at AI? ${here}`;
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // older browsers, or no clipboard permission: the old textarea trick
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    if (!ok) throw new Error('copy failed');
  }
}

let copiedTimer = null;
$('copy').addEventListener('click', async () => {
  if (!card) return;
  const btn = $('copy'), label = btn.querySelector('span');
  try {
    await copy(shareText(card.stats));
    label.textContent = 'Copied';
    btn.classList.add('done');
    $('shareErr').hidden = true;
  } catch {
    label.textContent = "Couldn't copy";
    shareFail(`Your browser blocked copying. Select this and copy it yourself:\n\n${shareText(card.stats)}`);
  }
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => { label.textContent = 'Copy share text'; btn.classList.remove('done'); }, 2200);
});

// ---------- playback: pacing + skip ----------
let playId = 0;
let skipping = false;
let wake = null; // resolves the current pause early when you hit skip

const pause = ms => new Promise(r => {
  if (reduced || skipping) return r();
  const t = setTimeout(r, ms);
  wake = () => { clearTimeout(t); r(); };
});

// longer messages "take longer to type"; big reveals get a beat to land
const typingTime = html => Math.min(1300, 550 + html.replace(/<[^>]+>/g, '').length * 5);
const isReveal = html => /class="(big|chart|persona|quote)/.test(html);

// keep the newest message in view without yanking the page around
function follow(el) {
  if (reduced || skipping) return;
  const bottom = el.getBoundingClientRect().bottom;
  const room = window.innerHeight - 96; // clear of the skip button
  if (bottom > room) window.scrollBy({ top: bottom - room, behavior: 'smooth' });
}

function skip() {
  skipping = true;
  if (wake) wake();
}

async function play(lines, name) {
  const id = ++playId;
  skipping = false;
  const thread = $('thread');
  thread.innerHTML = '';
  $('skip').hidden = reduced;
  let lastWho = null;
  for (const [who, html] of lines) {
    if (id !== playId) return; // a newer run took over
    if (who === 'chips') {
      await pause(250);
      const row = document.createElement('div');
      row.className = 'chips' + (skipping ? '' : ' arrive');
      row.innerHTML = html;
      thread.append(row);
      follow(row);
      await pause(900);
      continue;
    }
    const speaker = who === 'card' ? 'ai' : who; // the card is a photo the AI sends
    if (speaker !== lastWho) {
      const label = document.createElement('div');
      label.className = 'who' + (speaker === 'you' ? ' right' : '');
      label.textContent = speaker === 'you' ? 'You' : name;
      thread.append(label);
    }
    lastWho = speaker;
    if (who === 'card') {
      await pause(600);
      const m = cardBubble(skipping);
      thread.append(m);
      follow(m);
      await pause(700);
      continue;
    }
    if (who === 'ai' && !skipping && !reduced) {
      const t = document.createElement('div');
      t.className = 'msg ai typing arrive';
      t.setAttribute('aria-hidden', 'true');
      t.innerHTML = '<span></span><span></span><span></span>';
      thread.append(t);
      follow(t);
      await pause(typingTime(html));
      t.remove();
    } else if (who === 'you') {
      await pause(450);
    }
    if (id !== playId) return;
    const m = document.createElement('div');
    m.className = `msg ${who}` + (skipping ? '' : ' arrive');
    m.innerHTML = html;
    thread.append(m);
    follow(m);
    if (who === 'ai' && isReveal(html)) await pause(700);
  }
  // the skip button is about to vanish; hand its focus to the next useful thing
  const hadFocus = document.activeElement === $('skip');
  $('again').hidden = false;
  $('share').hidden = false;
  if (hadFocus) $('download').focus({ preventScroll: true });
  $('skip').hidden = true;
  if (skipping) $('share').scrollIntoView({ block: 'end', behavior: 'auto' });
}

function run() {
  if (!pending) return;
  const parsed = normalise(pending.data);
  const b = basics(parsed);
  const name = parsed.source === 'claude' ? 'Claude' : 'ChatGPT';
  const title = pending.label || name + ' export';
  $('resultsHead').textContent = b.first ? `${title}, ${date(b.first)} to ${date(b.last)}` : title;
  $('start').hidden = true;
  $('results').hidden = false;
  $('resultsHead').focus({ preventScroll: true }); // the button you pressed is gone now
  $('again').hidden = true;
  $('share').hidden = true;
  $('shareErr').hidden = true;
  window.scrollTo({ top: $('results').offsetTop - 20, behavior: reduced ? 'auto' : 'smooth' });
  const r = rhythm(parsed), s = streak(parsed), p = manners(parsed), t = topics(parsed);
  const me = personality({ b, r, s, p, t });
  makeCard(cardStats({ b, r, s, me, name }));
  play(script(b, name, r, s, p, t, opener(parsed), me), name);
}

$('skip').addEventListener('click', skip);

$('file').addEventListener('change', e => e.target.files[0] && readFile(e.target.files[0]));
$('send').addEventListener('click', run);

const composer = $('composer');
['dragenter', 'dragover'].forEach(ev => composer.addEventListener(ev, e => { e.preventDefault(); composer.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => composer.addEventListener(ev, e => { e.preventDefault(); composer.classList.remove('over'); }));
composer.addEventListener('drop', e => e.dataTransfer.files[0] && readFile(e.dataTransfer.files[0]));
// let people drop anywhere on the page too
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => { e.preventDefault(); if (!$('start').hidden && e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]); });

$('sample').addEventListener('click', async () => {
  try {
    const res = await fetch('sample/conversations.json');
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    setFile('sample-chats.json (made-up data)', data, 'Sample chats');
    run();
  } catch {
    fail("The sample chats didn't load. Check your connection, then press the button again.");
  }
});

$('howBtn').addEventListener('click', () => {
  const open = $('how').hidden;
  $('how').hidden = !open;
  $('howBtn').setAttribute('aria-expanded', String(open));
});

$('again').addEventListener('click', () => {
  playId++;
  clearFile();
  $('results').hidden = true;
  $('start').hidden = false;
  $('file').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
});
