import { advance, fresh, prompt } from '../../backend/conversation.js';

let session;
export function pagesApi(path, body) {
  if (path === 'conversation/start') {
    session = { id: crypto.randomUUID(), state: fresh(body.lang) };
  } else if (path === 'conversation/message' && session?.id === body.id) {
    const next = advance(session.state, body.text);
    if (next.step === 'confirmed') {
      next.reference = 'BS-' + crypto.randomUUID().toUpperCase();
      next.step = 'done';
      localStorage.setItem('bolosahayak:' + next.reference, JSON.stringify({
        ...next.draft, language: next.lang, reference: next.reference, createdAt: new Date().toISOString()
      }));
    }
    session.state = next;
  } else {
    throw new Error('Please start a new conversation.');
  }
  return { id: session.id, ...session.state, message: prompt(session.state) };
}
