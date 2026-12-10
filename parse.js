// Turns a Claude or ChatGPT `conversations.json` export into one flat shape:
// [{ title, created, messages: [{ role: 'user' | 'ai', text, time }] }]

export function detectSource(data) {
  if (!Array.isArray(data) || data.length === 0) return null;
  const first = data[0];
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
  throw new Error("That doesn't look like a Claude or ChatGPT conversations.json export.");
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
