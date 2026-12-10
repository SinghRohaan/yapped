import { normalise, basics } from './parse.js';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-IN');
const date = d => d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, reduced ? 0 : ms));
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let pending = null; // { data, label }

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

async function readFile(f) {
  try {
    const data = JSON.parse(await f.text());
    normalise(data); // validate early so the error shows in the composer
    setFile(f.name, data);
  } catch (e) {
    fail(e instanceof SyntaxError ? `${f.name} isn't valid JSON. Use the conversations.json file from your export.` : e.message);
  }
}

// a script of messages: the AI "texts you" your Wrapped
function script(b, name) {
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
  lines.push(['ai', 'More stats arrive tomorrow. Yapped is being built in public, one day at a time.']);
  return lines;
}

async function play(lines, name) {
  const thread = $('thread');
  thread.innerHTML = '';
  let lastWho = null;
  for (const [who, html] of lines) {
    if (who !== lastWho) {
      const label = document.createElement('div');
      label.className = 'who' + (who === 'you' ? ' right' : '');
      label.textContent = who === 'you' ? 'You' : name;
      thread.append(label);
    }
    lastWho = who;
    if (who === 'ai') {
      const t = document.createElement('div');
      t.className = 'msg ai typing arrive';
      t.innerHTML = '<span></span><span></span><span></span>';
      thread.append(t);
      await sleep(750);
      t.remove();
    } else {
      await sleep(350);
    }
    const m = document.createElement('div');
    m.className = `msg ${who} arrive`;
    m.innerHTML = html;
    thread.append(m);
    if (!reduced) m.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  $('again').hidden = false;
}

function run() {
  if (!pending) return;
  const parsed = normalise(pending.data);
  const b = basics(parsed);
  const name = parsed.source === 'claude' ? 'Claude' : 'ChatGPT';
  $('resultsHead').textContent = `${pending.label || name + ' export'}, ${date(b.first)} to ${date(b.last)}`;
  $('start').hidden = true;
  $('results').hidden = false;
  $('again').hidden = true;
  window.scrollTo({ top: $('results').offsetTop - 20, behavior: reduced ? 'auto' : 'smooth' });
  play(script(b, name), name);
}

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
    const data = await (await fetch('sample/conversations.json')).json();
    setFile('sample-chats.json (made-up data)', data, 'Sample chats');
    run();
  } catch {
    fail("Couldn't load the sample. Refresh the page and try again.");
  }
});

$('howBtn').addEventListener('click', () => {
  const open = $('how').hidden;
  $('how').hidden = !open;
  $('howBtn').setAttribute('aria-expanded', String(open));
});

$('again').addEventListener('click', () => {
  pending = null;
  $('file').value = '';
  $('field').textContent = 'Attach or drop your conversations.json';
  $('field').classList.remove('has');
  $('send').disabled = true;
  $('results').hidden = true;
  $('start').hidden = false;
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
});
