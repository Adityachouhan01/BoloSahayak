import { pagesApi } from './pagesApi.js';
import { localMicrophone } from './localMicrophone.js';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Mic, MicOff, Volume2, VolumeX, Send, MapPin, CheckCircle2,
  ArrowUpRight, RotateCcw, AudioLines, Copy, ShieldCheck,
} from 'lucide-react';
import './style.css';

/* ───── Constants ───── */

const LABELS = {
  en: {
    name: 'English', tapMic: 'Tap to speak', typing: 'Type your message…',
    confirm: 'Confirm & Save', edit: 'Edit', cancel: 'Cancel',
    newComplaint: 'New Complaint', listening: 'Listening… speak now',
    speaking: 'Speaking…', ready: 'Tap the microphone to speak',
    repeat: 'Repeat', stop: 'Stop', you: 'You', bot: 'BoloSahayak',
    saved: 'Complaint Saved', ref: 'Reference Number', copied: 'Copied!',
    copy: 'Copy', steps: ['Describe', 'Location', 'Review', 'Saved'],
    disclaimer: 'Demo only — not sent to municipal authorities.',
  },
  hi: {
    name: 'हिन्दी', tapMic: 'बोलने के लिए दबाएं', typing: 'संदेश लिखें…',
    confirm: 'पुष्टि करें', edit: 'बदलें', cancel: 'रद्द करें',
    newComplaint: 'नई शिकायत', listening: 'सुन रहा हूँ… बोलिए',
    speaking: 'बोल रहा हूँ…', ready: 'बोलने के लिए माइक दबाएं',
    repeat: 'दोहराएं', stop: 'रोकें', you: 'आप', bot: 'बोलोसहायक',
    saved: 'शिकायत दर्ज', ref: 'संदर्भ संख्या', copied: 'कॉपी!',
    copy: 'कॉपी', steps: ['समस्या', 'स्थान', 'जाँच', 'सहेजा'],
    disclaimer: 'केवल डेमो — नगर निकाय को नहीं भेजा जाता।',
  },
  mix: {
    name: 'Hinglish', tapMic: 'Bolne ke liye tap karein', typing: 'Message likhein…',
    confirm: 'Confirm Karein', edit: 'Badlein', cancel: 'Cancel',
    newComplaint: 'Nayi Complaint', listening: 'Sun raha hoon… boliye',
    speaking: 'Bol raha hoon…', ready: 'Mic tap karein bolne ke liye',
    repeat: 'Repeat', stop: 'Stop', you: 'You', bot: 'BoloSahayak',
    saved: 'Complaint Save', ref: 'Reference Number', copied: 'Copied!',
    copy: 'Copy', steps: ['Problem', 'Location', 'Review', 'Saved'],
    disclaimer: 'Sirf demo — municipality ko nahi bheja jaata.',
  },
};

const CAT_NAMES = {
  road:    ['Damaged Roads',  'खराब सड़क',   'Kharab Road'],
  light:   ['Streetlights',   'स्ट्रीट लाइट', 'Streetlights'],
  garbage: ['Garbage',        'कचरा',        'Kachra'],
  water:   ['Water Supply',   'पानी',         'Paani'],
};
const CAT_EMOJI = { road: '🛣️', light: '💡', garbage: '🗑️', water: '💧' };
const LOCALE    = { en: 'en-IN', hi: 'hi-IN', mix: 'hi-IN' };
const LANG_IDX  = { en: 0, hi: 1, mix: 2 };

async function api(path, body) {
  if (import.meta.env.VITE_PAGES_DEMO === 'true') return pagesApi(path, body);
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || 'Request failed');
  return data;
}

/* ───── App ───── */

function App() {
  const [lang, setLang]           = useState('en');
  const [session, setSession]     = useState(null);
  const [history, setHistory]     = useState([]);
  const [input, setInput]         = useState('');
  const [busy, setBusy]           = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking]   = useState(false);
  const [error, setError]         = useState('');
  const [voiceOn, setVoiceOn]     = useState(true);
  const [copied, setCopied]       = useState(false);

  const rec         = useRef(null);
  const pending     = useRef(false);
  const generation  = useRef(0);
  const bottom      = useRef(null);
  const preferLocal = useRef(false);

  const Speech = typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  const t   = LABELS[lang];
  const idx = LANG_IDX[lang];

  /* ── Voice helpers ── */

  function stopAudio() {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  function speak(text, l = lang) {
    if (!voiceOn || !window.speechSynthesis || !text) return;
    endMic(); setListening(false); stopAudio();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[l]; u.rate = 0.88;
    u.onstart = () => setSpeaking(true);
    u.onend = u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }

  /* ── API helpers ── */

  async function start(l = lang) {
    if (pending.current) return;
    pending.current = true;
    const token = ++generation.current;
    endMic(); stopAudio();
    setBusy(true); setLang(l); setError(''); setInput('');
    setHistory([]); setSession(null); setCopied(false);
    try {
      const data = await api('conversation/start', { lang: l });
      if (token !== generation.current) return;
      setSession(data);
      setHistory([{ role: 'assistant', text: data.message }]);
      setTimeout(() => speak(data.message, l), 400);
    } catch { setError('Could not connect. Please try again.'); }
    finally { pending.current = false; setBusy(false); }
  }

  useEffect(() => () => { endMic(); window.speechSynthesis?.cancel(); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [history]);

  async function send(value = input) {
    const text = value.trim();
    if (!text || !session || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    endMic(); setListening(false); stopAudio();
    try {
      const data = await api('conversation/message', { id: session.id, text });
      setSession(data);
      setHistory(h => [...h, { role: 'user', text }, { role: 'assistant', text: data.message }]);
      setInput(''); speak(data.message);
    } catch {
      setError('Could not send. Your message is still available; please retry.');
      setInput(text);
    } finally { pending.current = false; setBusy(false); }
  }

  /* ── Microphone ── */

  function endMic() {
    const a = rec.current; rec.current = null; a?.abort(); setListening(false);
  }

  function microphone() {
    if (rec.current) { rec.current.stop(); return; }

    function startLocal() {
      stopAudio();
      const local = localMicrophone({
        lang, status: setError, listening: setListening, result: setInput,
        done: () => { if (rec.current === local) { rec.current = null; setListening(false); } },
      });
      rec.current = local; local.run();
    }

    if (!Speech || preferLocal.current) { startLocal(); return; }
    stopAudio(); setError('');
    let attempts = 0, heard = false, stopped = false, timer, current;

    const control = {
      abort() { stopped = true; clearTimeout(timer); current?.abort(); },
      stop()  { stopped = true; clearTimeout(timer); current ? current.stop() : finish(); },
    };
    function finish() { if (rec.current !== control) return; rec.current = null; setListening(false); }

    function listen() {
      if (stopped || rec.current !== control) return;
      const r = new Speech(); current = r;
      r.lang = LOCALE[lang]; r.interimResults = true; r.continuous = true;
      r.onstart = () => { if (current === r && rec.current === control) setListening(true); };
      r.onresult = e => {
        if (current !== r || rec.current !== control) return;
        const transcript = Array.from(e.results, p => p[0].transcript).join(' ').trim();
        if (!transcript) return;
        heard = true; setInput(transcript); setError('');
        if (e.results[e.results.length - 1].isFinal) setError('Transcript ready — review and send.');
      };
      r.onerror = e => {
        if (current !== r || rec.current !== control) return;
        if (e.error === 'no-speech') return;
        if ((e.error === 'network' || e.error === 'service-not-allowed') && !heard && !stopped) {
          preferLocal.current = true; stopped = true; clearTimeout(timer);
          finish(); startLocal(); return;
        }
        stopped = true;
        const msgs = {
          'not-allowed': 'Allow microphone access in your browser site settings, then tap the mic again.',
          'audio-capture': 'Check that your microphone is connected and selected.',
          'network': 'Speech recognition could not connect. Check your connection or type below.',
        };
        setError(msgs[e.error] || 'Speech recognition stopped. Tap the mic to retry or type below.');
        finish();
      };
      r.onend = () => {
        if (current !== r || rec.current !== control) return; current = null;
        if (!stopped && !heard && attempts < 2) { attempts++; timer = setTimeout(listen, 350 * attempts); return; }
        if (!stopped && !heard) setError('No speech detected. Check your microphone, then tap to retry.');
        finish();
      };
      try { r.start(); } catch { finish(); setError('Microphone unavailable. Check permissions or type below.'); }
    }
    rec.current = control; setListening(true); listen();
  }

  async function copyRef() {
    if (!session?.reference) return;
    try { await navigator.clipboard.writeText(session.reference); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  }

  /* ── Derived ── */

  const step = session?.step;
  const done = step === 'done' || step === 'cancelled';
  const draft = session?.draft || {};
  const progress = ({ issue: 0, category: 0, city: 1, area: 1, review: 2, edit: 2, done: 3, cancelled: 0 })[step] ?? 2;

  /* ════════ WELCOME SCREEN ════════ */

  if (!session) {
    return (
      <div className="welcome">
        <div className={`welcome-logo${busy ? ' spinning' : ''}`}>
          <AudioLines size={38} />
        </div>
        <h1 className="welcome-title">Bolo<span>Sahayak</span></h1>
        <p className="welcome-tagline">Your voice. Your city. Your services.</p>
        <p className="welcome-sub">
          {lang === 'hi' ? 'अपनी आवाज़ से नागरिक शिकायत दर्ज करें' :
           lang === 'mix' ? 'Apni awaaz se civic complaint register karein' :
           'Register civic complaints with just your voice'}
        </p>

        {error && <p className="welcome-error">{error}</p>}

        <div className="welcome-langs">
          <p className="welcome-langs-label">Choose your language / भाषा चुनें</p>
          {['en', 'hi', 'mix'].map(l => (
            <button key={l} className="welcome-lang-btn" disabled={busy} onClick={() => start(l)}>
              🌐 <span>{LABELS[l].name}</span> <span className="arrow">→</span>
            </button>
          ))}
        </div>

        <div className="welcome-cats">
          <p>What you can report</p>
          <div className="welcome-cat-grid">
            {Object.entries(CAT_NAMES).map(([k, names]) => (
              <div key={k} className="welcome-cat-item">
                <span className="emoji">{CAT_EMOJI[k]}</span>
                <span>{names[0]}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="welcome-disclaimer">
          <ShieldCheck size={13} /> {LABELS.en.disclaimer} {import.meta.env.VITE_PAGES_DEMO === 'true' && 'Confirmed demos are saved only in this browser. Use sample details.'}
        </p>
      </div>
    );
  }

  /* ════════ MAIN APP ════════ */

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="header">
        <div className="header-brand">
          <div className="header-logo"><AudioLines size={20} /></div>
          <strong>Bolo<span>Sahayak</span></strong>
        </div>
        <div className="header-actions">
          <div className="lang-switcher">
            {['en', 'hi', 'mix'].map(l => (
              <button key={l} className={lang === l ? 'active' : ''} disabled={busy} onClick={() => start(l)}>
                {LABELS[l].name}
              </button>
            ))}
          </div>
          <button className="icon-btn" onClick={() => start()} disabled={busy} title="Restart">
            <RotateCcw size={16} />
          </button>
        </div>
      </header>

      {/* ── Progress ── */}
      <div className="progress-bar">
        {t.steps.map((label, i) => (
          <div key={i} className={`progress-step${progress >= i ? ' active' : ''}${progress === i ? ' current' : ''}`}>
            <div className="progress-dot">{progress > i ? '✓' : i + 1}</div>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* ── Chat ── */}
      <div className="content">
        <div className="messages" role="log" aria-live="polite">
          {history.map((msg, i) => (
            <div key={i} className={`msg ${msg.role === 'assistant' ? 'msg-bot' : 'msg-user'}`}>
              {msg.role === 'assistant' && (
                <div className="msg-avatar"><AudioLines size={15} /></div>
              )}
              <div className="msg-bubble">
                <small>{msg.role === 'assistant' ? t.bot : t.you}</small>
                <p>{msg.text}</p>
              </div>
            </div>
          ))}

          {/* Review Card */}
          {step === 'review' && (
            <div className="review-card">
              <h3><MapPin size={16} /> Complaint Summary</h3>
              <div className="review-details">
                <div className="review-row">
                  <span className="review-label">Category</span>
                  <span className="review-value">{CAT_EMOJI[draft.category]} {CAT_NAMES[draft.category]?.[idx]}</span>
                </div>
                <div className="review-row">
                  <span className="review-label">Issue</span>
                  <span className="review-value">{draft.description}</span>
                </div>
                <div className="review-row">
                  <span className="review-label">Location</span>
                  <span className="review-value">{draft.city}, {draft.area}</span>
                </div>
              </div>
              <div className="review-actions">
                <button className="btn btn-primary" disabled={busy} onClick={() => send('confirm')}>
                  <CheckCircle2 size={16} /> {t.confirm}
                </button>
                <button className="btn btn-secondary" disabled={busy} onClick={() => send('edit')}>
                  {t.edit}
                </button>
                <button className="btn btn-danger" disabled={busy} onClick={() => send('cancel')}>
                  {t.cancel}
                </button>
              </div>
            </div>
          )}

          {/* Success Card */}
          {step === 'done' && (
            <div className="success-card">
              <div className="success-icon"><CheckCircle2 size={34} /></div>
              <h3>{t.saved}</h3>
              <div className="success-ref">
                <span className="success-ref-label">{t.ref}</span>
                <div className="success-ref-id">
                  <strong>{session.reference}</strong>
                  <button className="copy-btn" onClick={copyRef}>
                    <Copy size={13} /> {copied ? t.copied : t.copy}
                  </button>
                </div>
              </div>
              <p className="success-disclaimer">{t.disclaimer}</p>
            </div>
          )}

          {done && (
            <button className="btn btn-primary new-complaint-btn" onClick={() => start()}>
              {t.newComplaint} <ArrowUpRight size={16} />
            </button>
          )}

          <div ref={bottom} />
        </div>
      </div>

      {/* ── Voice Area ── */}
      <div className="voice-area">
        {error && <p className="voice-notice" role="status">{error}</p>}

        <div className="mic-wrapper">
          <div className={`mic-rings${listening ? ' active' : ''}`}>
            <button
              className={`mic-btn${listening ? ' listening' : ''}`}
              disabled={busy || done || !session}
              onClick={microphone}
              aria-label={listening ? 'Stop listening' : t.tapMic}
            >
              {listening ? <MicOff size={30} /> : <Mic size={34} />}
            </button>
          </div>
          <p className="mic-status">
            {listening ? t.listening : speaking ? t.speaking : t.ready}
          </p>
        </div>

        <div className="audio-controls">
          <button className="control-btn" disabled={!session} onClick={() => speak(session?.message)}>
            <Volume2 size={14} /> {t.repeat}
          </button>
          <button
            className={`control-btn${voiceOn ? ' active-toggle' : ''}`}
            onClick={() => { if (voiceOn) stopAudio(); setVoiceOn(!voiceOn); }}
          >
            {voiceOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {voiceOn ? 'Voice On' : 'Voice Off'}
          </button>
          <button className="control-btn" onClick={stopAudio}>
            <VolumeX size={14} /> {t.stop}
          </button>
        </div>

        <form className="text-input" onSubmit={e => { e.preventDefault(); send(); }}>
          <input
            type="text"
            placeholder={t.typing}
            value={input}
            maxLength={500}
            onChange={e => setInput(e.target.value)}
            disabled={done || !session}
            aria-label="Message or speech transcript"
          />
          <button type="submit" className="send-btn" disabled={!input.trim() || busy || done || !session} aria-label="Send">
            <Send size={18} />
          </button>
        </form>

        <p className="voice-disclaimer"><ShieldCheck size={11} /> {t.disclaimer}</p>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
