import { useState, useEffect, useRef, useCallback } from 'react';
import { auth, restaurants as R, cart as C, orders as O, groups as G, streamAgent } from './lib/api';
import Login from './components/Login';

const ICONS = {
  send: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>`,
  mic: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.5 14a9 9 0 011.5 4.5h2a3 3 0 10-1.1-5.628A9 9 0 0115.5 14z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v4m0 0a2 2 0 10-4 0V3"/></svg>`,
  micStop: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
  cart: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4h2.293c.891 0 1.337-1.077.707-1.707M7 13v2M16 7v2"/></svg>`,
  clock: `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
  users: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>`,
  sparkles: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M19 3v4M21 5h4M5 19v4M3 21h4M19 19v4M21 21h4"/></svg>`,
  star: `<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M10 15.27L16.18 19l-1.64-7.03L20 7.24l-7.19-.61L10 0 7.19 6.63 0 7.24l5.46 4.73L3.82 19z"/></svg>`,
  bell: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.15V11a6 6 0 10-12 0v3.15c0 .538-.214 1.055-.595 1.445L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>`,
  search: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>`,
  x: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>`,
  link: `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.19 8.688a3 3 0 013.432 4.384L15.682 14H19v-2l-2.018-2.018a3 3 0 00-4.243-2.44L9.106 9.107a3 3 0 010-4.243l2.53-2.53a3 3 0 014.243 0zM7 11l2.53 2.53a3 3 0 004.243 0L17 11v-2l-2.018-2.018A3 3 0 009.106 4.107l-2.53 2.53A3 3 0 007 11z"/></svg>`,
  trash: `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>`,
  check: `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>`,
  location: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`
};

const BRAND_GRADIENT = 'bg-gradient-to-r from-brand-600 via-brand-700 to-amber-500';

function icon(name) {
  return <span dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}

function priceRange(band) {
  return band === 1 ? '₹' : band === 2 ? '₹₹' : '₹₹₹';
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [user, setUser] = useState(localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [cart, setCart] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [hinglish, setHinglish] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('All');
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  const CATEGORIES = ['All', 'Biryani', 'Chinese', 'South Indian', 'North Indian', 'Street Food', 'Desserts', 'Healthy', 'Seafood'];

  useEffect(() => {
    const hour = new Date().getHours();
    let sugg = [];
    if (hour >= 6 && hour < 11) sugg = ['Idli Sambhar', 'Masala Dosa', 'Poha', 'Upma'];
    else if (hour >= 11 && hour < 16) sugg = ['Chicken Biryani', 'Paneer Butter Masala', 'Dal Makhani', 'Veg Thali'];
    else if (hour >= 16 && hour < 20) sugg = ['Vada Pav', 'Samosa', 'Paneer Tikka', 'Spring Rolls'];
    else sugg = ['Butter Chicken', 'Mutton Curry', 'Palak Paneer', 'Tandoori Roti'];
    setSuggestions(sugg);
  }, []);

  useEffect(() => {
    if (user) fetchCart();
  }, [user]);

  useEffect(() => {
    if (token) loadRestaurants();
  }, [token]);

  useEffect(() => {
    let mounted = true;
    async function validate() {
      if (!token) return;
      try {
        const d = await auth.me(token);
        if (mounted && d.user) setUser(d.user);
      } catch {
        if (mounted) logout();
      }
    }
    validate();
    return () => { mounted = false; };
  }, [token]);

  const loadRestaurants = useCallback(async (q = '', cat = 'All') => {
    try {
      const params = { city: user?.city };
      if (q) params.q = q;
      if (cat && cat !== 'All') params.cuisine = cat;
      const d = await R.list(token, params);
      setRestaurants(d.restaurants || []);
    } catch (e) {
      if (e.message && e.message.includes('401')) logout();
    }
  }, [token, user]);

  const fetchCart = useCallback(async () => {
    if (!token) return;
    try { const d = await C.get(token); setCart(d.cart); } catch { /* ignore */ }
  }, [token]);

  const login = (t, u) => { setToken(t); setUser(u); };

  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setToken(null); setUser(null); setMessages([]); setCart(null); setRestaurants([]); };

  const speak = (text) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = hinglish ? 'hi-IN' : 'en-IN';
    u.rate = 1;
    synthRef.current.speak(u);
  };

  const startVoice = useCallback(async () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { alert('Voice not supported in this browser'); return; }
    const rec = new SpeechRecognition();
    rec.lang = hinglish ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e) => { const t = e.results[0][0].transcript; setInput(t); sendMessage(t); };
    rec.onend = () => setVoiceOn(false);
    rec.onerror = () => setVoiceOn(false);
    recognitionRef.current = rec;
    setVoiceOn(true);
    rec.start();
  }, [hinglish]);

  const stopVoice = () => { if (recognitionRef.current) recognitionRef.current.stop(); setVoiceOn(false); };

  const addAssistant = (content, extra) => {
    setMessages((prev) => [...prev, { role: 'assistant', content, id: Date.now(), ...extra }]);
  };

  const sendMessage = async (text) => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', content: text, id: Date.now() }]);
    setInput('');
    setStreaming(true);
    let assistantContent = '';
    const assistantId = Date.now() + 1;
    setMessages((prev) => [...prev, { role: 'assistant', content: '', id: assistantId, toolCalls: [], confirm: null }]);
    try {
      await streamAgent(token, text, (ev) => {
        if (ev.type === 'message') {
          assistantContent += ev.text;
          setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, content: assistantContent } : m));
        } else if (ev.type === 'tool') {
          setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, toolCalls: [...(m.toolCalls || []), { name: ev.name, args: ev.args, status: 'done' }] } : m));
        } else if (ev.type === 'confirm') {
          setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, confirm: ev } : m));
            speak(ev.text || ('Order total ₹' + ev.total + '. Say yes to confirm.'));
        } else if (ev.type === 'cart') {
          setCart(ev.cart);
        } else if (ev.type === 'order') {
          setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, order: ev } : m));
          fetchCart();
          loadRestaurants();
        } else if (ev.type === 'tracking') {
          setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, tracking: ev } : m));
        }
      });
    } catch (err) {
      addAssistant('Sorry, something went wrong: ' + err.message);
    } finally {
      setStreaming(false);
    }
  };

  const handleConfirm = (yes) => {
    const msg = messages.find((m) => m.role === 'assistant' && m.confirm);
    if (!msg) return;
    sendMessage(yes ? 'yes' : 'no');
  };

  const formatMoney = (n) => '₹' + Number(n || 0).toFixed(0);

  const cartTotal = (items) => items.reduce((s, it) => s + Number(it.price_snapshot) * it.quantity, 0);

  const filteredRestaurants = restaurants;

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {!token || !user ? <Login onLogin={login} /> : (
        <>
          {/* Premium Header */}
          <header className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-4">
              {/* Brand */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-brand-600 to-amber-500 flex items-center justify-center shadow-lg shadow-brand-200">
                  <span className="text-lg">🧞‍♂️</span>
                </div>
                <div className="hidden sm:block">
                  <span className="font-bold text-brand-600 tracking-tight">Twiggy<span className="text-gray-600">Genie</span></span>
                  <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Order from {user?.city}</p>
                </div>
              </div>

              {/* Location */}
              <button className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-100 text-sm font-medium text-gray-700 transition shrink-0">
                {icon('location')} {user?.city}
              </button>

              {/* Search */}
              <div className="flex-1 max-w-xl relative hidden md:block">
                <span dangerouslySetInnerHTML={{ __html: ICONS.search }} className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  className="w-full pl-11 pr-4 py-2.5 rounded-2xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 transition"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); loadRestaurants(e.target.value, category); }}
                  placeholder="Search restaurants or dishes…"
                />
              </div>

              {/* Right actions */}
              <div className="flex items-center gap-2 ml-auto">
                <button className="hidden lg:flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-100 text-sm font-medium text-gray-600 transition">
                  {icon('bell')} <span className="relative"><span className="w-2 h-2 rounded-full bg-red-500 absolute -top-0.5 -right-0.5"></span></span>
                </button>
                <button className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-100 text-sm font-medium text-gray-600 transition" onClick={() => setHinglish(!hinglish)}>
                  🇮🇳 <span className="hidden md:inline">{hinglish ? 'Hinglish On' : 'Hinglish Off'}</span>
                </button>
                <button className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-100 text-sm font-medium text-gray-600 transition" onClick={voiceOn ? stopVoice : startVoice}>
                  {icon(voiceOn ? 'micStop' : 'mic')} <span className="hidden md:inline">{voiceOn ? 'Listening…' : 'Voice'}</span>
                </button>
                <button onClick={()=>setCartOpen(!cartOpen)} className="relative flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-brand-600 to-amber-500 text-white text-sm font-bold shadow-lg shadow-brand-200 transition hover:shadow-brand-300">
                  {icon('cart')} <span className="hidden md:inline">Cart</span>
                  {cart?.items?.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{cart.items.length}</span>
                  )}
                </button>
                <button onClick={logout} className="text-xs font-medium text-gray-400 hover:text-red-500 hover:underline transition hidden sm:block">Sign out</button>
              </div>
            </div>
          </header>

          <div className="flex">
            {/* Main content */}
            <main className="flex-1 min-w-0 max-w-7xl mx-auto px-4 sm:px-6 py-6">
              {/* Hero banner */}
              <div className="relative rounded-3xl overflow-hidden mb-8 bg-gradient-to-br from-brand-700 via-brand-600 to-amber-500 shadow-xl">
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo/1579871494447-9811cf80d66c?w=1200&h=400&fit=crop')] bg-cover bg-center opacity-20"></div>
                <div className="relative z-10 px-6 sm:px-10 py-10 sm:py-14">
                  <div className="max-w-lg">
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/20 backdrop-blur text-white text-xs font-bold uppercase tracking-wider mb-4">
                      <span dangerouslySetInnerHTML={{ __html: ICONS.sparkles }} className="w-4 h-4" />
                      AI-Powered Ordering
                    </span>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight mb-3">
                      What are you<br />craving today?
                    </h1>
                    <p className="text-white/80 text-sm sm:text-base mb-6 max-w-sm">
                      Order from 120 restaurants with smart AI. Just tell Twiggy Genie what you want.
                    </p>
                    {/* Search on mobile */}
                    <div className="md:hidden relative mb-4">
                      <span dangerouslySetInnerHTML={{ __html: ICONS.search }} className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
                        value={searchQuery}
                        onChange={(e) => { setSearchQuery(e.target.value); loadRestaurants(e.target.value, category); }}
                        placeholder="Search restaurants or dishes…"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.map((s) => (
                        <button key={s} onClick={()=>sendMessage(s)} className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/20 backdrop-blur border border-white/30 text-white text-xs font-medium hover:bg-white/30 transition">
                          <span className="text-xs">⚡</span> {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Category chips */}
              <div className="flex gap-2 overflow-x-auto scroll-hidden mb-6 pb-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    onClick={() => { setCategory(c); loadRestaurants(searchQuery, c); }}
                    className={`flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-medium transition-all whitespace-nowrap ${category === c ? 'bg-brand-600 text-white shadow-md shadow-brand-200' : 'bg-white text-gray-700 border border-gray-100 hover:border-brand-200 hover:text-brand-600'}`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              {/* Restaurant grid */}
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {category === 'All' ? 'Popular nearby' : category + ' restaurants'}
                </h2>
                <button className="text-xs text-brand-600 font-medium hover:underline">View all</button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredRestaurants.slice(0, 12).map((r) => (
                  <div key={r.id} className="group bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all cursor-pointer">
                    <div className="relative h-48 overflow-hidden">
                      <img
                        src={r.image}
                        alt={r.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => { e.target.src = 'https://images.unsplash.com/photo/1559339352-11d035aa65de?w=600&h=400&fit=crop'; }}
                      />
                      <div className="absolute top-3 left-3 flex gap-2">
                        <span className="flex items-center gap-1 bg-white/90 backdrop-blur px-2 py-1 rounded-full text-xs font-bold text-gray-800 shadow-sm">
                          {icon('star')} {r.rating}
                        </span>
                        {r.is_open && (
                          <span className="bg-green-100 text-green-700 text-[10px] font-bold uppercase px-2 py-1 rounded-full">Open</span>
                        )}
                      </div>
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-1">
                        <h3 className="font-bold text-gray-900 text-base leading-tight">{r.name}</h3>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
                        <span className="font-medium text-gray-600">{r.cuisine}</span>
                        <span className="text-gray-300">·</span>
                        <span>{r.city}</span>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                        <span className="text-sm font-bold text-gray-900">{priceRange(r.price_band)}</span>
                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          {icon('clock')} {r.eta_minutes ? r.eta_minutes + ' min' : '25 min'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Chat messages */}
              <div className="mt-10 border-t border-gray-100 pt-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Order with AI</h2>
                <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                  {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center text-gray-400">
                      <div className="w-16 h-16 rounded-full bg-brand-50 flex items-center justify-center mb-3">
                        <span dangerouslySetInnerHTML={{ __html: ICONS.sparkles }} className="w-6 h-6 text-brand-500" />
                      </div>
                      <p className="font-medium text-gray-700 mb-1">Ask Twiggy Genie to order food</p>
                      <p className="text-sm max-w-sm">Try: "order spicy paneer under ₹300" or "a light jain lunch"</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {messages.map((m) => (
                        <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                          {m.role === 'user' ? (
                            <div className="bg-gradient-to-r from-brand-600 to-amber-500 text-white px-4 py-2.5 rounded-2xl rounded-tr-none shadow-md max-w-[85%]">{m.content}</div>
                          ) : (
                            <div className="bg-gray-50 rounded-2xl p-4 max-w-[85%] border border-gray-100">
                              {m.content || '…'}
                              {(m.toolCalls || []).length > 0 && (
                                <div className="flex gap-2 mt-2">
                                  {(m.toolCalls || []).map((tc, i) => (
                                    <span key={i} className="flex items-center gap-1 bg-brand-50 text-brand-600 rounded-lg px-2 py-1 text-[10px] font-mono font-bold">
                                      <span className="w-1.5 h-1.5 rounded-full bg-brand-400"></span>
                                      {tc.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {m.confirm && (
                                <div className="mt-3 flex items-center gap-3 bg-amber-50 border border-amber-100 rounded-xl p-3">
                                  <div className="flex-1">
                                    <p className="font-medium text-amber-800 text-sm">Confirm order?</p>
                                    <p className="text-xs text-amber-700">{m.confirm.restaurant} · {formatMoney(m.confirm.total)} · ETA ~{m.confirm.eta_minutes} min</p>
                                  </div>
                                  <div className="flex gap-2">
                                    <button onClick={()=>handleConfirm(true)} className="px-3 py-1.5 bg-brand-600 text-white rounded-lg text-xs font-bold hover:bg-brand-700 transition">Yes</button>
                                    <button onClick={()=>handleConfirm(false)} className="px-3 py-1.5 bg-white text-amber-700 border border-amber-200 rounded-lg text-xs font-bold hover:bg-amber-100 transition">No</button>
                                  </div>
                                </div>
                              )}
{m.order && (
                          <div className="mt-3 flex items-center gap-2 bg-green-50 border border-green-100 rounded-xl p-3">
                            <span className="text-green-600">{icon('check')}</span>
                            <span className="text-green-800 text-sm font-bold">Order placed</span>
                            <span className="text-green-700 text-xs">#{m.order.order_id.slice(-6)} · {m.order.status} · {formatMoney(m.order.total)}</span>
                          </div>
                        )}
                        {m.tracking && (
                          <div className="mt-2 flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-xl p-3">
                            <span className="text-blue-600">{icon('clock')}</span>
                            <span className="text-blue-800 text-sm font-bold">Tracking</span>
                            <span className="text-blue-700 text-xs">#{m.tracking.order_id.slice(-6)} · {m.tracking.status}</span>
                          </div>
                        )}
                            </div>
                          )}
                        </div>
                      ))}
                      {streaming && (
                        <div className="flex justify-start">
                          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 animate-pulse">
                            <div className="h-3 bg-gray-100 rounded w-3/4 mb-2"></div>
                            <div className="h-3 bg-gray-100 rounded w-1/2"></div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Group orders */}
              <div className="mt-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-900">Group orders</h2>
                </div>
                <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <div className="flex-1">
                    <p className="font-medium text-gray-800 text-sm">Order together with friends</p>
                    <p className="text-xs text-gray-500 mt-0.5">Create a group, share the link, and everyone adds items to a shared cart</p>
                  </div>
                  <button onClick={async ()=>{
                    const name = prompt('Group name:');
                    if(!name) return;
                    try { const g = await G.create(token, name); setGroups([...groups, g.group]); setActiveGroup(g.group); } catch(e){ alert(e.message); }
                  }} className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-brand-600 text-white text-sm font-bold hover:bg-brand-700 transition">
                    {icon('users')} Create group
                  </button>
                  {groups.length > 0 && (
                    <div className="w-full sm:w-auto">
                      {groups.map((g) => (
                        <div key={g.id} className={'flex items-center gap-2 p-2 rounded-xl border cursor-pointer hover:bg-gray-50 transition ' + (activeGroup?.id===g.id ? 'bg-brand-50 border-brand-200' : 'border-gray-100')} onClick={()=>setActiveGroup(activeGroup?.id===g.id ? null : g)}>
                          <span className="text-xs font-medium text-gray-700">{g.name}</span>
                          <span className="ml-auto text-[10px] text-gray-400">{g.member_count || 1} members</span>
                        </div>
                      ))}
                      {activeGroup && (
                        <div className="mt-2">
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Share link:</p>
                          <div className="flex gap-1">
                            <input className="flex-1 text-[10px] p-1.5 border border-gray-200 rounded-lg bg-gray-50" readOnly value={location.origin + '/group/' + activeGroup.id}/>
                            <button className="text-[10px] px-2 py-1 border border-gray-200 rounded-lg text-brand-600 bg-brand-50 font-bold" onClick={()=>{
                              navigator.clipboard.writeText(location.origin + '/group/' + activeGroup.id);
                            }}>Copy</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </main>

            {/* Live Cart sidebar */}
            <aside className="fixed inset-y-0 right-0 w-80 bg-white border-l border-gray-100 shadow-2xl z-30 transform transition-transform duration-300 flex flex-col" style={{ translate: cartOpen ? '0' : '100%' }}>
              <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {icon('cart')} <h3 className="font-bold text-lg text-gray-900">Live Cart</h3>
                </div>
                <button onClick={()=>setCartOpen(false)} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 hover:text-gray-900 transition">{icon('x')}</button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {!cart || !cart.items?.length ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-gray-400">
                    <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-3">{icon('cart')}</div>
                    <p className="text-sm font-medium text-gray-600">Your cart is empty</p>
                    <p className="text-xs text-gray-400 mt-1 max-w-[160px]">Start by telling Twiggy Genie what you want to order</p>
                  </div>
                ) : (
                  <>
                    {cart.items.map((item) => (
                      <div key={item.id} className="flex gap-3 mb-5 items-start">
                        <div className="flex-1">
                          <div className="font-semibold text-sm text-gray-900">{item.name}</div>
                          <div className="text-xs text-gray-500 mt-0.5">₹{item.price_snapshot} each</div>
                          <div className="flex items-center gap-2 mt-2">
                            <button onClick={()=>C.add(token, item.dish_id, 1).then(fetchCart)} className="text-xs text-brand-600 hover:text-brand-700 font-bold">+</button>
                            <span className="text-xs font-bold text-gray-900">{item.quantity}</span>
                            <button onClick={()=>C.remove(token, item.dish_id).then(fetchCart)} className="text-xs text-gray-400 hover:text-red-500">−</button>
                          </div>
                        </div>
                        <div className="font-bold text-sm text-gray-900">₹{Number(item.price_snapshot)*item.quantity}</div>
                      </div>
                    ))}
                    <div className="mt-6 pt-6 border-t border-gray-50">
                      <div className="flex justify-between text-sm font-bold mb-3">Total <span className="text-brand-600">₹{cartTotal(cart.items)}</span></div>
                      <button onClick={()=>sendMessage('place my order')} className="w-full py-3.5 rounded-2xl text-white font-bold text-sm tracking-wider shadow-lg bg-gradient-to-r from-brand-600 via-brand-600 to-amber-500 hover:from-brand-700 hover:to-amber-600 focus:outline-none focus:ring-4 focus:ring-brand-200 transition-all">Place order</button>
                      <button onClick={()=>C.clear(token).then(fetchCart)} className="w-full mt-3 py-2 rounded-2xl text-xs font-bold text-gray-500 uppercase tracking-widest hover:text-red-500 transition">Clear cart</button>
                    </div>
                  </>
                )}
              </div>
              <div className="p-4 border-t border-gray-50 bg-gray-50 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Guardian: allergens & diet enforced on every add · Orders above ₹2,000 need re-confirmation
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
