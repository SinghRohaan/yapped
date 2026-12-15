// Turns a Claude or ChatGPT `conversations.json` export into one flat shape:
// [{ title, created, messages: [{ role: 'user' | 'ai', text, time }] }]

// An error whose message is written for the person, not the console
export class ExportError extends Error {}

export function detectSource(data) {
  if (!Array.isArray(data) || data.length === 0) return null;
  const first = data[0];
  if (!first || typeof first !== 'object') return null;
  if (Array.isArray(first.chat_messages)) return 'claude';
  if (first.mapping && typeof first.mapping === 'object') return 'chatgpt';
  return null;
}

function claudeText(m) {
  if (typeof m.text === 'string' && m.text.trim()) return m.text;
  if (Array.isArray(m.content)) {
    return m.content.filter(c => c && c.type === 'text').map(c => c.text || '').join('\n');
  }
  return '';
}

function fromClaude(data) {
  return data.map(c => ({
    title: c.name || 'Untitled',
    created: new Date(c.created_at),
    messages: (c.chat_messages || []).map(m => ({
      role: m.sender === 'human' ? 'user' : 'ai',
      text: claudeText(m),
      time: new Date(m.created_at || c.created_at),
    })),
  }));
}

function fromChatGPT(data) {
  return data.map(c => {
    const msgs = Object.values(c.mapping || {})
      .map(n => n && n.message)
      .filter(m => m && m.author && (m.author.role === 'user' || m.author.role === 'assistant'))
      .map(m => ({
        role: m.author.role === 'user' ? 'user' : 'ai',
        text: (m.content && Array.isArray(m.content.parts) ? m.content.parts : [])
          .filter(p => typeof p === 'string').join('\n'),
        time: new Date((m.create_time || c.create_time) * 1000),
      }))
      .filter(m => m.text.trim())
      .sort((a, b) => a.time - b.time);
    return { title: c.title || 'Untitled', created: new Date(c.create_time * 1000), messages: msgs };
  });
}

export function normalise(data) {
  const source = detectSource(data);
  if (source === 'claude') return { source, convos: fromClaude(data) };
  if (source === 'chatgpt') return { source, convos: fromChatGPT(data) };
  if (Array.isArray(data) && data.length === 0)
    throw new ExportError("This export has no chats in it. Check you exported from the account you actually chat on, then export again.");
  throw new ExportError("This isn't a Claude or ChatGPT chat export. Look for the file named conversations.json in the folder you unzipped.");
}

const words = s => (s.match(/\S+/g) || []).length;

export function basics({ convos }) {
  let userMsgs = 0, aiMsgs = 0, userWords = 0, aiWords = 0;
  let longest = null;
  for (const c of convos) {
    for (const m of c.messages) {
      if (m.role === 'user') { userMsgs++; userWords += words(m.text); }
      else { aiMsgs++; aiWords += words(m.text); }
    }
    if (!longest || c.messages.length > longest.messages.length) longest = c;
  }
  const times = convos.map(c => c.created).filter(d => !isNaN(d));
  return {
    conversations: convos.length,
    userMsgs, aiMsgs, userWords, aiWords,
    longest: longest ? { title: longest.title, messages: longest.messages.length } : null,
    first: times.length ? new Date(Math.min(...times)) : null,
    last: times.length ? new Date(Math.max(...times)) : null,
  };
}

// ---------- Day 2: when you chat, streaks, manners ----------
// Everything uses the viewer's local time, since that's when *they* were typing.

const userMsgs = ({ convos }) =>
  convos.flatMap(c => c.messages).filter(m => m.role === 'user' && !isNaN(m.time));

const dayKey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function rhythm(parsed) {
  const msgs = userMsgs(parsed);
  const hours = Array(24).fill(0);
  const weekdays = Array(7).fill(0); // 0 = Sunday, like Date#getDay
  for (const m of msgs) {
    hours[m.time.getHours()]++;
    weekdays[m.time.getDay()]++;
  }
  const argmax = a => a.reduce((best, v, i) => (v > a[best] ? i : best), 0);
  const late = hours.slice(0, 5).reduce((a, b) => a + b, 0); // 00:00–04:59
  return {
    total: msgs.length,
    hours, weekdays,
    peakHour: argmax(hours),
    peakDay: argmax(weekdays),
    late,
    lateShare: msgs.length ? late / msgs.length : 0,
  };
}

export function streak(parsed) {
  const days = [...new Set(userMsgs(parsed).map(m => {
    const d = new Date(m.time);
    d.setHours(12, 0, 0, 0); // noon dodges DST edge cases
    return d.getTime();
  }))].sort((a, b) => a - b);
  if (!days.length) return { days: 0, activeDays: 0, start: null, end: null };
  let best = { len: 1, start: days[0], end: days[0] };
  let run = { len: 1, start: days[0] };
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1]); prev.setDate(prev.getDate() + 1);
    run = dayKey(prev) === dayKey(new Date(days[i])) ? { len: run.len + 1, start: run.start } : { len: 1, start: days[i] };
    if (run.len > best.len) best = { len: run.len, start: run.start, end: days[i] };
  }
  return { days: best.len, activeDays: days.length, start: new Date(best.start), end: new Date(best.end) };
}

const PHRASES = {
  please: /\b(please|pls|plz)\b/gi,
  thanks: /\b(thanks|thank you|thank u|thx)\b/gi,
  sorry: /\b(sorry|sry)\b/gi,
};

export function manners(parsed) {
  const out = { please: 0, thanks: 0, sorry: 0 };
  for (const m of userMsgs(parsed)) {
    for (const k in PHRASES) out[k] += (m.text.match(PHRASES[k]) || []).length;
  }
  return out;
}

// ---------- Day 3: topics, opening line, personality ----------

// Simple keyword buckets matched against each chat's title + first message.
// A chat can land in more than one bucket ("fix my resume" is career *and* writing).
export const TOPICS = {
  code: /\b(code|coding|bug|debug\w*|error|regex|react|useeffect|javascript|js|typescript|python|sql|css|html|api|function|git|deploy\w*|script|compile\w*|npm|docker|database)\b/i,
  career: /\b(resume|cv|cover letter|job|jobs|interview\w*|manager|boss|linkedin|salary|promotion|hiring|recruiter|career|appraisal|offer letter)\b/i,
  writing: /\b(write|writing|rewrite|draft|email|post|essay|blog|caption|tone|proofread|reword|less cringe|bullet points)\b/i,
  travel: /\b(trip|travel\w*|flight\w*|hotel\w*|itinerary|visa|goa|vacation|holiday|packing|airport)\b/i,
  food: /\b(recipe\w*|cook\w*|food|chai|coffee|tea|calorie\w*|diet|meal\w*|restaurant\w*|bake|baking|protein)\b/i,
  money: /\b(money|budget\w*|invest\w*|tax|taxes|stocks?|loan|savings|pitch deck|vc|vcs|funding|startup|pricing|revenue)\b/i,
  learning: /\b(explain\w*|learn\w*|understand|eli5|like i'?m 5|summari[sz]e|study|exam|course|transformers?|what is|how does)\b/i,
};

const firstUser = c => c.messages.find(m => m.role === 'user' && m.text.trim());

export function topics({ convos }) {
  const counts = Object.fromEntries(Object.keys(TOPICS).map(k => [k, 0]));
  let tagged = 0;
  for (const c of convos) {
    const text = `${c.title} ${firstUser(c)?.text.slice(0, 600) || ''}`;
    let hit = false;
    for (const k in TOPICS) if (TOPICS[k].test(text)) { counts[k]++; hit = true; }
    if (hit) tagged++;
  }
  const top = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));
  return { top, tagged, total: convos.length };
}

// Most common way you start a chat: first 3 words of your first message,
// stretched to 4 when the 3rd word is filler ("what is the" -> "what is the best")
// and the longer phrase is just as common.
const FILLER = new Set(['a', 'an', 'the', 'to', 'me', 'you', 'my', 'i', 'it', 'is', 'of', 'for', 'with', 'this', 'please', 'help', 'can', 'do', 'how', 'what']);
const openerWords = s => s.toLowerCase().replace(/[^\p{L}\p{N}'\s]/gu, ' ').split(/\s+/).filter(Boolean);

export function opener({ convos }) {
  const starts = convos.map(firstUser).filter(Boolean).map(m => openerWords(m.text));
  const best = n => {
    const tally = new Map();
    for (const w of starts) if (w.length >= n) {
      const k = w.slice(0, n).join(' ');
      tally.set(k, (tally.get(k) || 0) + 1);
    }
    let top = null;
    for (const [phrase, count] of tally) if (!top || count > top.count) top = { phrase, count };
    return top;
  };
  const three = best(3), four = best(4);
  const stretch = three && four && four.count === three.count && four.phrase.startsWith(three.phrase + ' ') && FILLER.has(three.phrase.split(' ')[2]);
  const pick = stretch ? four : three;
  return pick && pick.count > 1 ? { ...pick, chats: starts.length } : null;
}

// A playful label from the stats. First rule that fits wins, most specific first.
const TOPIC_PERSONAS = {
  code: ['The Bug Whisperer', 'Most of your chats were code. Your AI is basically a rubber duck that talks back.'],
  career: ['The LinkedIn Strategist', 'Resumes, managers, offers. You treat your AI like a career coach on retainer.'],
  writing: ['The Ghostwriter’s Boss', 'You bring the drafts, it does the rewrites. A healthy working relationship.'],
  travel: ['The Itinerary Maximalist', 'Every trip gets a plan. Every plan gets a second opinion.'],
  food: ['The Snack Philosopher', 'A worrying number of your big questions were about what to eat or drink.'],
  money: ['The Spreadsheet Dreamer', 'Pitch decks, budgets, money moves. You’re building something, apparently.'],
  learning: ['The Eternal Student', 'You mostly asked it to explain things. Curiosity looks good on you.'],
};

export function personality({ b, r, s, p, t }) {
  const perMsg = b.userMsgs ? b.userWords / b.userMsgs : 0;
  const polite = b.userMsgs ? (p.please + p.thanks + p.sorry) / b.userMsgs : 0;
  const topTopic = t.top[0]?.name;
  if (r.lateShare >= 0.2 && topTopic === 'code')
    return { label: 'The Midnight Debugger', why: `${Math.round(r.lateShare * 100)}% of your messages went out after midnight, and code was your top topic.` };
  if (r.lateShare >= 0.25)
    return { label: 'The 3am Philosopher', why: `${Math.round(r.lateShare * 100)}% of your messages went out after midnight. The big questions hit different at 3am.` };
  if (polite >= 0.35)
    return { label: 'Polite to a Fault', why: `Roughly one "please", "thanks" or "sorry" for every ${Math.max(1, Math.round(1 / polite))} messages. Your AI feels very respected.` };
  if (b.userMsgs >= 10 && perMsg <= 5)
    return { label: 'The One-Word Prompter', why: `You average ${perMsg.toFixed(1)} words a message. Efficient. Slightly terrifying.` };
  if (perMsg >= 80)
    return { label: 'The Novelist', why: `You average ${Math.round(perMsg)} words a message. Your prompts have chapters.` };
  if (s.days >= 14)
    return { label: 'The Daily Regular', why: `${s.days} days in a row. Your AI knows your schedule better than your friends do.` };
  if (topTopic) {
    const [label, why] = TOPIC_PERSONAS[topTopic];
    return { label, why };
  }
  return { label: 'The Generalist', why: 'No single obsession. You ask about a bit of everything.' };
}
