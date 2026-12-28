import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bot, Check, Code2, Command, Copy, Heart, Menu, MessageSquare, Mic, MicOff, Moon, Plus, Sun, Trash2, X } from 'lucide-react';
import { fetchConversations, removeConversation, sendChatMessage } from './services/api.js';

const STORAGE_KEY = 'common-chat-conversations-v1';
const THEME_KEY = 'optimus-ai-theme';
const MODE_KEY = 'optimus-ai-mode';

const MODES = [
  {
    id: 'tech-mentor',
    label: 'Tech Mentor',
    icon: Code2,
    description: 'Clear coding explanations with examples',
    placeholder: 'Ask a coding question, e.g. "What is Node.js?"…',
  },
  {
    id: 'friendly-companion',
    label: 'Friendly Companion',
    icon: Heart,
    description: 'Casual, warm & encouraging chat',
    placeholder: 'Share what’s on your mind, let’s chat…',
  },
];

function readInitialMode() {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    if (MODES.some((item) => item.id === saved)) return saved;
  } catch { /* ignore storage errors */ }
  return 'tech-mentor';
}

function readInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* ignore storage errors */ }
  return 'light';
}

function readConversations() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}

function App() {
  const [conversations, setConversations] = useState(readConversations);
  const [activeId, setActiveId] = useState(() => readConversations()[0]?.id ?? null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [theme, setTheme] = useState(readInitialTheme);
  const [mode, setMode] = useState(readInitialMode);
  const [isListening, setIsListening] = useState(false);
  const endRef = useRef(null);
  const textareaRef = useRef(null);
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceBaseRef = useRef('');

  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const messages = active?.messages ?? [];
  const activeMode = MODES.find((item) => item.id === mode) ?? MODES[0];

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); }, [conversations]);
  useEffect(() => {
    try { localStorage.setItem(MODE_KEY, mode); } catch { /* ignore storage errors */ }
  }, [mode]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages.length, loading, activeId]);
  useEffect(() => {
    let cancelled = false;
    fetchConversations()
      .then(({ conversations: remote, dbConnected }) => {
        if (cancelled || !dbConnected || !Array.isArray(remote)) return;
        setConversations(remote);
        setActiveId((current) => current ?? remote[0]?.id ?? null);
      })
      .catch(() => { /* fallback to localStorage silently */ });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore storage errors */ }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#141513' : '#f8f8f7');
  }, [theme]);
  useEffect(() => () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
  }, []);

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }

  function switchMode(nextMode) {
    if (nextMode === mode) return;
    if (isListening && recognitionRef.current) recognitionRef.current.stop();
    setMode(nextMode);
    startNewChat();
  }

  function toggleVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    setError('');
    voiceBaseRef.current = input.trim();
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      const combined = voiceBaseRef.current ? `${voiceBaseRef.current} ${transcript.trim()}` : transcript.trim();
      setInput(combined);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
          textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
        }
      });
    };
    recognition.onerror = (event) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(event.error === 'not-allowed'
          ? 'Microphone access was denied. Please allow microphone permission in your browser.'
          : 'Voice input ran into an error. Please try again.');
      }
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      textareaRef.current?.focus();
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setError('Could not start voice input. Please try again.');
    }
  }

  function startNewChat() {
    setActiveId(null);
    setInput('');
    setError('');
    setSidebarOpen(false);
    textareaRef.current?.focus();
  }

  function selectConversation(id) {
    setActiveId(id);
    const chosen = conversations.find((conversation) => conversation.id === id);
    if (chosen?.mode && MODES.some((item) => item.id === chosen.mode)) {
      setMode(chosen.mode);
    }
    setInput('');
    setError('');
    setSidebarOpen(false);
  }

  function deleteConversation(event, id) {
    event.stopPropagation();
    setConversations((current) => current.filter((conversation) => conversation.id !== id));
    if (activeId === id) setActiveId(null);
    removeConversation(id).catch(() => { /* ignore network errors for local-only items */ });
  }

  async function sendMessage(text = input, retry = false) {
    const message = text.trim();
    if (!message || loading) return;
    if (isListening && recognitionRef.current) recognitionRef.current.stop();
    setError('');
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    const id = activeId ?? crypto.randomUUID();
    const currentConversation = conversations.find((conversation) => conversation.id === id);
    const priorMessages = currentConversation?.messages ?? [];
    const retryingLastUser = retry && priorMessages.at(-1)?.role === 'user' && priorMessages.at(-1)?.text === message;
    const historyMessages = retryingLastUser ? priorMessages.slice(0, -1) : priorMessages;
    const history = historyMessages.map(({ role, text: content }) => ({ role: role === 'assistant' ? 'model' : 'user', text: content }));
    const userMessage = retryingLastUser ? priorMessages.at(-1) : { id: crypto.randomUUID(), role: 'user', text: message, createdAt: Date.now() };
    const conversation = currentConversation ?? {
      id, title: message.length > 34 ? `${message.slice(0, 34).trim()}…` : message,
      mode, createdAt: Date.now(), messages: [],
    };
    const pending = { ...conversation, mode, messages: [...(retryingLastUser ? historyMessages : conversation.messages), userMessage] };
    setActiveId(id);
    setConversations((current) => current.some((item) => item.id === id)
      ? current.map((item) => item.id === id ? pending : item)
      : [pending, ...current]);
    setLoading(true);

    try {
      const data = await sendChatMessage({ message, history, conversationId: id, mode });
      const assistantMessage = { id: crypto.randomUUID(), role: 'assistant', text: data.reply, createdAt: Date.now() };
      setConversations((current) => current.map((item) => item.id === id
        ? { ...item, messages: [...item.messages, assistantMessage] } : item));
    } catch (requestError) {
      setError(requestError.message || 'Could not reach the server. Check that it is running and try again.');
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  }

  function handleInputKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); }
  }

  function resizeInput(event) {
    event.currentTarget.style.height = 'auto';
    event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 160)}px`;
  }

  function handleScroll() {
    const node = scrollRef.current;
    if (node) setShowScrollButton(node.scrollHeight - node.scrollTop - node.clientHeight > 360);
  }

  async function copyMessage(message) {
    try { await navigator.clipboard.writeText(message.text); setCopiedId(message.id); setTimeout(() => setCopiedId(null), 1600); } catch { setError('Copying is unavailable in this browser.'); }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <a className="brand" href="#" onClick={(event) => { event.preventDefault(); startNewChat(); }} aria-label="Optimus AI home">
            <span className="brand-mark"><Bot size={17} strokeWidth={1.9} /></span><span>Optimus AI</span>
          </a>
          <button className="icon-button mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={18} /></button>
        </div>
        <button className="new-chat" onClick={startNewChat}><Plus size={17} strokeWidth={2} /><span>New conversation</span><kbd><Command size={10} /> K</kbd></button>
        <div className="history-heading">YOUR RECENT <span>{conversations.length || ''}</span></div>
        <div className="history-list">
          {conversations.length === 0 ? <div className="history-empty">Your conversations will appear here.</div> : conversations.map((conversation) => (
            <button key={conversation.id} className={`history-item ${activeId === conversation.id ? 'history-active' : ''}`} onClick={() => selectConversation(conversation.id)}>
              <MessageSquare size={15} /><span className="history-title">{conversation.title}</span>
              <span className="history-actions"><span className="history-count">{conversation.messages.length}</span><span role="button" tabIndex={0} className="delete-chat" aria-label="Delete conversation" onClick={(event) => deleteConversation(event, conversation.id)} onKeyDown={(event) => event.key === 'Enter' && deleteConversation(event, conversation.id)}><Trash2 size={14} /></span></span>
            </button>
          ))}
        </div>
      </aside>
      {sidebarOpen && <button className="sidebar-scrim" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} />}

      <main className="main-panel">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><Menu size={19} /></button>
          <div className="mode-switcher" role="group" aria-label="Chat mode">
            {MODES.map((item) => {
              const Icon = item.icon;
              const isSelected = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mode-pill ${isSelected ? 'mode-active' : ''}`}
                  onClick={() => switchMode(item.id)}
                  aria-pressed={isSelected}
                  title={item.description}
                >
                  <Icon size={13} strokeWidth={2.1} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </header>

        <section className={`conversation ${messages.length ? 'has-messages' : 'is-empty'}`} onScroll={handleScroll} ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="welcome-wrap">
              <div className="welcome-eyebrow"><span className="eyebrow-sparkle"><Bot size={13} strokeWidth={2} /></span> A FRESH PERSPECTIVE, ON DEMAND</div>
              <h1>Good ideas start<br />with <span>a conversation.</span></h1>
              <p className="welcome-subtitle">
                {mode === 'tech-mentor'
                  ? <>Explaining coding concepts clearly, step by step with examples.<br className="desktop-break" /> Try asking &ldquo;What is Node.js?&rdquo;</>
                  : <>Casual, warm, and encouraging everyday conversation.<br className="desktop-break" /> How’s your day going?</>}
              </p>
            </div>
          ) : (
            <div className="message-list">
              <div className="conversation-date"><span /> TODAY <span /></div>
              {messages.map((message) => (
                <article key={message.id} className={`message message-${message.role}`}>
                  <div className="message-avatar">{message.role === 'assistant' ? <Bot size={15} strokeWidth={2} /> : 'Y'}</div>
                  <div className="message-body"><div className="message-label">{message.role === 'assistant' ? 'OPTIMUS AI' : 'YOU'} <time>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div><div className="message-text">{message.text}</div>
                    {message.role === 'assistant' && <button className="copy-button" onClick={() => copyMessage(message)} aria-label="Copy response">{copiedId === message.id ? <Check size={14} /> : <Copy size={14} />}<span>{copiedId === message.id ? 'Copied' : 'Copy'}</span></button>}
                  </div>
                </article>
              ))}
              {loading && <article className="message message-assistant"><div className="message-avatar"><Bot size={15} strokeWidth={2} /></div><div className="message-body"><div className="message-label">OPTIMUS AI <span className="thinking-label">IS THINKING</span></div><div className="typing-indicator"><i /><i /><i /></div></div></article>}
              {error && <div className="error-banner"><span>{error}</span><button onClick={() => sendMessage(messages.at(-1)?.role === 'user' ? messages.at(-1)?.text : '', true)}>Try again</button></div>}
              <div ref={endRef} />
            </div>
          )}
          {showScrollButton && <button className="scroll-down" onClick={() => endRef.current?.scrollIntoView({ behavior: 'smooth' })} aria-label="Scroll to latest"><ArrowDown size={17} /></button>}
        </section>

        <footer className="composer-area">
          {error && messages.length === 0 && <div className="error-banner empty-error"><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}
          <div className="composer">
            <textarea ref={textareaRef} value={input} onChange={(event) => { setInput(event.target.value); resizeInput(event); }} onKeyDown={handleInputKeyDown} placeholder={isListening ? 'Listening… speak now' : activeMode.placeholder} rows={1} maxLength={8000} aria-label="Message Optimus AI" />
            <div className="composer-tools">
              <span className="composer-hint">A good question is a great place to start <kbd>↵</kbd></span>
              <div className="composer-actions">
                <button
                  type="button"
                  className={`voice-button ${isListening ? 'voice-active' : ''}`}
                  onClick={toggleVoiceInput}
                  disabled={loading}
                  aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                  aria-pressed={isListening}
                  title={isListening ? 'Stop listening' : 'Voice search'}
                >
                  {isListening ? <MicOff size={16} strokeWidth={2.1} /> : <Mic size={16} strokeWidth={2.1} />}
                </button>
                <button className={`send-button ${input.trim() ? 'send-active' : ''}`} disabled={!input.trim() || loading} onClick={() => sendMessage()} aria-label="Send message">{loading ? <span className="send-spinner" /> : <ArrowUp size={18} strokeWidth={2.4} />}</button>
              </div>
            </div>
          </div>
          <div className="composer-legal">Optimus AI can make mistakes. Check important info. <span>Made for the curious <span className="tiny-sparkle">✳</span></span></div>
        </footer>
      </main>
    </div>
  );
}

export default App;
