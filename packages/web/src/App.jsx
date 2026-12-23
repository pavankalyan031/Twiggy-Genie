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
  location: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`,
  close: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>`,
};

const CUISINE_COLORS = {
  'South Indian': 'bg-pink-50 text-pink-600 border-pink-100',
  'North Indian': 'bg-indigo-50 text-indigo-600 border-indigo-100',
  'Chinese': 'bg-orange-50 text-orange-600 border-orange-100',
  'Street Food': 'bg-amber-50 text-amber-600 border-amber-100',
  'Desserts': 'bg-purple-50 text-purple-600 border-purple-100',
  'Healthy': 'bg-emerald-50 text-emerald-600 border-emerald-100',
  'Seafood': 'bg-cyan-50 text-cyan-600 border-cyan-100',
  'Biryani': 'bg-rose-50 text-rose-600 border-rose-100',
};

const CUISINE_EMOJI = {
  'South Indian': '🍚',
  'North Indian': '🍛',
  'Chinese': '🥡',
  'Street Food': '🥙',
  'Desserts': '🍰',
  'Healthy': '🥗',
  'Seafood': '🦐',
  'Biryani': '🍗',
};

const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=600&h=400&fit=crop';
const HERO_IMAGE = 'https://images.unsplash.com/photo/1579871494447-9811cf80d66c?w=1600&h=600&fit=crop';

function icon(name) {
  return <span dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}

function priceRange(band) {
  return band === 1 ? '₹' : band === 2 ? '₹₹' : '₹₹₹';
}

function getImage(r) {
  return r.image || DEFAULT_IMAGE;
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
  const [loading, setLoading] = useState(false);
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
    setLoading(true);
    try {
      const params = { city: user?.city };
      if (q) params.q = q;
      if (cat && cat !== 'All') params.cuisine = cat;
      const d = await R.list(token, params);
      setRestaurants(d.restaurants || []);
    } catch (e) {
      if (e.message && e.message.includes('401')) logout();
    } finally {
      setLoading(false);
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

  const filteredRestaurants = restaurants.filter(r => {
    if (searchQuery && !r.name.toLowerCase().includes(searchQuery.toLowerCase()) && !r.cuisine.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (category !== 'All' && r.cuisine !== category) return false;
    return true;
  });

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streaming]);

  return (
    <div className="min-h-screen bg-[#fbfaf8] font-sans text-gray-900">
      {!token || !user ? <Login onLogin={login} /> : (
        <>
          {/* Top Navigation Bar */}
          <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between h-16">
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-lg shadow-orange-200 flex-shrink-0">
                    <span className="text-xl">🧞‍♂️</span>
                  </div>
                  <div className="hidden sm:flex flex-col items-start">
                    <span className="font-bold text-xl tracking-tight text-orange-600">Twiggy<span className="text-gray-700">Genie</span></span>
                    <p className="text-[11px] text-gray-500 font-medium uppercase tracking-wider">Food delivery in {user?.city}</p>
                  </div>
                </div>

                <div className="hidden md:flex items-center gap-8 flex-1 max-w-2xl">
                  <div className="relative flex-1">
                    <span dangerouslySetInnerHTML={{ __html: ICONS.search }} className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all"
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); loadRestaurants(e.target.value, category); }}
                      placeholder="Search restaurants, dishes, or cuisines…"
                    />
                  </div>
                  <button className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-100 text-sm font-medium text-gray-600 transition-all" onClick={() => setHinglish(!hinglish)}>
                    🇮🇳 <span className="hidden sm:inline">{hinglish ? 'Hinglish On' : 'Hinglish Off'}</span>
                  </button>
                  <button className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-100 text-sm font-medium text-gray-600 transition-all" onClick={voiceOn ? stopVoice : startVoice}>
                    {icon(voiceOn ? 'micStop' : 'mic')} <span className="hidden sm:inline">{voiceOn ? 'Listening…' : 'Voice'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button onClick={()=>setCartOpen(!cartOpen)} className="relative flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 via-orange-600 to-red-600 text-white text-sm font-bold shadow-lg shadow-orange-200 transition-all hover:shadow-orange-300">
                    {icon('cart')} <span className="hidden sm:inline">Cart</span>
                    {cart?.items?.length > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{cart.items.length}</span>
                    )}
                  </button>
                  <button onClick={logout} className="text-xs font-medium text-gray-400 hover:text-red-500 hover:underline transition hidden sm:block">Sign out</button>
                </div>
              </div>
            </div>
          </header>

          <div className="relative pt-4 pb-20">
            {/* Hero Banner */}
              <div className="relative rounded-3xl overflow-hidden mb-8 shadow-xl border border-orange-100/50" style={{ backgroundImage: `url(${HERO_IMAGE})` }}>
                <div className="absolute inset-0 bg-cover bg-center"></div>
                <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/0 to-black/20"></div>
              <div className="relative z-10 px-6 sm:px-10 lg:px-12 py-10 sm:py-16 lg:py-20">
                <div className="max-w-2xl">
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white text-xs font-bold uppercase tracking-wider mb-5">
                    <span dangerouslySetInnerHTML={{ __html: ICONS.sparkles }} className="w-4 h-4" />
                    AI-Powered Ordering
                  </span>
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-tight mb-4">
                    What are you<br />
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-300 to-yellow-300">craving today?</span>
                  </h1>
                  <p className="text-white/90 text-lg sm:text-xl mb-6 max-w-xl">
                    Order from 120 restaurants across 6 Indian cities with smart AI. Tell Twiggy Genie what you want.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {suggestions.map((s) => (
                      <button key={s} onClick={()=>sendMessage(s)} className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-gray-900 text-sm font-medium shadow-lg hover:bg-orange-50 hover:text-orange-600 transition-all border border-white/30">
                        <span className="text-sm">⚡</span> {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Category Chips */}
            <div className="flex gap-3 overflow-x-auto pb-2 mb-6 no-scrollbar custom-scrollbar">
              {CATEGORIES.map((c) => {
                const active = category === c;
                return (
                  <button
                    key={c}
                    onClick={() => { setCategory(c); loadRestaurants(searchQuery, c); }}
                    className={`flex items-center gap-2 whitespace-nowrap px-5 py-2.5 rounded-full text-sm font-medium transition-all border ${
                      active
                        ? 'bg-orange-600 text-white border-orange-600 shadow-lg shadow-orange-200'
                        : 'bg-white text-gray-700 border-gray-100 hover:border-orange-200 hover:text-orange-600 hover:bg-orange-50'
                    }`}
                  >
                    <span className="text-xs">{CUISINE_EMOJI[c]}</span> {c}
                  </button>
                );
              })}
            </div>

            {/* Restaurant Grid Header */}
            {filteredRestaurants.length > 0 && (
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-1">
                    {category === 'All' ? 'Popular Nearby' : category + ' Restaurants'}
                  </h2>
                  <p className="text-sm text-gray-500">{filteredRestaurants.length} restaurants found</p>
                </div>
                <button className="text-sm text-orange-600 font-medium hover:text-orange-700 hover:underline transition">View all →</button>
              </div>
            )}

            {/* Restaurant Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mb-12">
              {loading ? (
                <div className="col-span-4 flex flex-col items-center justify-center py-20">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mb-4"></div>
                  <p className="text-gray-500 font-medium">Loading restaurants…</p>
                </div>
              ) : filteredRestaurants.length === 0 ? (
                <div className="col-span-4 flex flex-col items-center justify-center py-20 text-center">
                  <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                    {icon('search')}
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">No restaurants found</h3>
                  <p className="text-gray-500 max-w-sm">Try adjusting your search or category filter.</p>
                </div>
              ) : (
                filteredRestaurants.slice(0, 16).map((r) => (
                  <div key={r.id} className="group bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-300 cursor-pointer">
                    <div className="relative h-56 overflow-hidden">
                      <img
                        src={getImage(r)}
                        alt={r.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        onError={(e) => { e.target.src = DEFAULT_IMAGE; }}
                        loading="lazy"
                      />
                      <div className="absolute top-3 left-3 flex flex-col gap-2">
                        <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shadow-sm ${CUISINE_COLORS[r.cuisine] || 'bg-gray-50 text-gray-600 border-gray-100'}`}>
                          {icon('star')} {r.rating}
                        </span>
                        {r.is_open && (
                          <span className="bg-emerald-500 text-white text-[10px] font-bold uppercase px-2 py-1 rounded-full shadow-sm">Open</span>
                        )}
                        {!r.is_open && (
                          <span className="bg-gray-200 text-gray-500 text-[10px] font-bold uppercase px-2 py-1 rounded-full">Closed</span>
                        )}
                      </div>
                      <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end p-2">
                        <div className="flex items-center gap-1 bg-black/60 backdrop-blur px-3 py-1.5 rounded-lg text-white">
                          {icon('clock')} <span className="text-xs font-medium">{r.eta_minutes ? r.eta_minutes + ' min' : '25 min'}</span>
                        </div>
                        <span className="bg-black/60 backdrop-blur px-3 py-1.5 rounded-lg text-white text-xs font-bold">
                          {priceRange(r.price_band)}
                        </span>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-gray-900 text-base mb-1 group-hover:text-orange-600 transition">{r.name}</h3>
                      <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
                        <span className="font-medium text-gray-600">{r.cuisine}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                        <span>{r.city}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* AI Chat Section */}
            <div className="mt-12">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-orange-500 flex items-center justify-center">
                    {icon('sparkles')}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Order with AI</h2>
                    <p className="text-sm text-gray-500">Tell Twiggy Genie what you want to order</p>
                  </div>
                </div>
                <button className="text-xs text-orange-600 font-medium hover:text-orange-700 hover:underline transition">Clear chat</button>
              </div>

              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col h-[600px]">
                <div className="flex-1 overflow-y-auto p-6 sm:p-8 scroll-smooth" ref={scrollRef}>
                  {messages.length === 0 && !streaming ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <div className="w-16 h-16 rounded-full bg-orange-50 flex items-center justify-center mb-5">
                        <span dangerouslySetInnerHTML={{ __html: ICONS.sparkles }} className="w-8 h-8 text-orange-500" />
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 mb-2">Ask Twiggy Genie</h3>
                      <p className="text-gray-500 max-w-md">Try: "order spicy paneer under ₹300" or "a light Jain lunch"</p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {messages.map((m) => (
                        <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                          {m.role === 'user' ? (
                            <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-5 py-3 rounded-3xl rounded-tr-none shadow-lg max-w-[85%]">
                              {m.content}
                            </div>
                          ) : (
                            <div className="bg-gray-50 rounded-3xl p-4 border border-gray-100 max-w-[85%]">
                              {m.content && (
                                <div className="prose prose-sm max-w-none text-gray-800 mb-3">
                                  {m.content}
                                </div>
                              )}
                              {(m.toolCalls || []).length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-3">
                                  {(m.toolCalls || []).map((tc, i) => (
                                    <span key={i} className="flex items-center gap-1.5 bg-orange-50 text-orange-700 rounded-lg px-3 py-1.5 text-[10px] font-bold border border-orange-100">
                                      <span className="w-2 h-2 rounded-full bg-orange-400"></span>
                                      {tc.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {m.confirm && (
                                <div className="mt-4 flex items-center gap-3 bg-orange-50 border border-orange-100 rounded-2xl p-4">
                                  <div className="flex-1">
                                    <p className="font-medium text-orange-800 text-sm">Confirm order?</p>
                                    <p className="text-xs text-orange-600 mt-1">{m.confirm.restaurant} · {formatMoney(m.confirm.total)} · ETA ~{m.confirm.eta_minutes} min</p>
                                  </div>
                                  <div className="flex gap-2">
                                    <button onClick={()=>handleConfirm(true)} className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 transition shadow-lg shadow-orange-200">Yes, place order</button>
                                    <button onClick={()=>handleConfirm(false)} className="px-4 py-2 bg-white text-orange-700 border border-orange-200 rounded-xl text-xs font-bold hover:bg-orange-50 transition">Cancel</button>
                                  </div>
                                </div>
                              )}
                              {m.order && (
                                <div className="mt-4 flex items-center gap-3 bg-emerald-50 border border-emerald-100 rounded-2xl p-4">
                                  <span className="text-emerald-600">{icon('check')}</span>
                                  <div className="flex-1">
                                    <p className="font-bold text-emerald-800 text-sm">Order Placed</p>
                                    <p className="text-xs text-emerald-600 mt-1">#{m.order.order_id.slice(-6)} · {m.order.status} · {formatMoney(m.order.total)}</p>
                                  </div>
                                </div>
                              )}
                              {m.tracking && (
                                <div className="mt-4 flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-2xl p-4">
                                  <span className="text-blue-600">{icon('clock')}</span>
                                  <div className="flex-1">
                                    <p className="font-bold text-blue-800 text-sm">Tracking Your Order</p>
                                    <p className="text-xs text-blue-600 mt-1">#{m.tracking.order_id.slice(-6)} · {m.tracking.status}</p>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                      {streaming && (
                        <div className="flex justify-start">
                          <div className="bg-gray-50 rounded-3xl p-4 border border-gray-100 animate-pulse max-w-[60%]">
                            <div className="h-3 bg-gray-200 rounded w-3/4 mb-2"></div>
                            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Chat Input */}
                <div className="border-t border-gray-100 bg-white p-4 sm:p-6">
                  <div className="relative flex items-center gap-3">
                    <button onClick={voiceOn ? stopVoice : startVoice} className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                      voiceOn ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                    }`}>
                      {icon(voiceOn ? 'micStop' : 'mic')}
                    </button>
                    <input
                      className="flex-1 pl-4 pr-10 py-3 rounded-2xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
                      placeholder="Type your order…"
                    />
                    <button onClick={() => sendMessage(input)} disabled={!input.trim() || streaming} className="w-12 h-12 rounded-2xl bg-gradient-to-r from-orange-500 to-orange-600 text-white flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-orange-200">
                      {icon('send')}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Group Orders */}
            <div className="mt-12">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-bold text-gray-900">Group Orders</h2>
              </div>
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1">
                    <p className="font-medium text-gray-800 text-sm">Order together with friends</p>
                    <p className="text-xs text-gray-500 mt-1">Create a group, share the link, everyone adds items</p>
                  </div>
                  <button onClick={async ()=>{
                    const name = prompt('Group name:');
                    if(!name) return;
                    try { const g = await G.create(token, name); setGroups([...groups, g.group]); setActiveGroup(g.group); } catch(e){ alert(e.message); }
                  }} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 transition shadow-lg shadow-orange-200">
                    {icon('users')} Create Group
                  </button>
                  {groups.length > 0 && (
                    <div className="mt-4 sm:mt-0 w-full sm:w-auto">
                      {groups.map((g) => (
                        <div key={g.id} className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition ${
                          activeGroup?.id === g.id
                            ? 'bg-orange-50 border-orange-200'
                            : 'border-gray-100 hover:border-orange-200 hover:bg-gray-50'
                        }`} onClick={()=>setActiveGroup(activeGroup?.id===g.id ? null : g)}>
                          <span className="text-sm font-medium text-gray-700">{g.name}</span>
                          <span className="ml-auto text-[10px] text-gray-400">{g.member_count || 1} members</span>
                        </div>
                      ))}
                      {activeGroup && (
                        <div className="mt-3">
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Share link:</p>
                          <div className="flex gap-2">
                            <input className="flex-1 text-[10px] px-3 py-2 border border-gray-200 rounded-xl bg-gray-50 text-xs" readOnly value={location.origin + '/group/' + activeGroup.id}/>
                            <button className="text-[10px] px-3 py-2 border border-orange-200 rounded-xl text-orange-600 bg-orange-50 font-bold" onClick={()=>{
                              navigator.clipboard.writeText(location.origin + '/group/' + activeGroup.id);
                            }}>Copy</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Live Cart Sidebar */}
          <aside className="fixed inset-y-0 right-0 w-96 bg-white border-l border-gray-100 shadow-2xl z-50 transform transition-transform duration-300 flex flex-col" style={{ translate: cartOpen ? '0' : '100%' }}>
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center">
                  {icon('cart')}
                </div>
                <div>
                  <h3 className="font-bold text-lg text-gray-900">Live Cart</h3>
                  <p className="text-[11px] text-gray-500">Items ready to order</p>
                </div>
              </div>
              <button onClick={()=>setCartOpen(false)} className="w-8 h-8 rounded-xl bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 hover:text-gray-900 transition">{icon('close')}</button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {!cart || !cart.items?.length ? (
                <div className="flex flex-col items-center justify-center h-full py-10 text-center">
                  <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                    {icon('cart')}
                  </div>
                  <h4 className="font-bold text-gray-900 mb-1">Your cart is empty</h4>
                  <p className="text-sm text-gray-500 max-w-xs">Start by telling Twiggy Genie what you want to order</p>
                </div>
              ) : (
                <>
                  {cart.items.map((item) => (
                    <div key={item.id} className="flex gap-4 mb-5 items-center">
                      <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border border-gray-100">
                        <img src={DEFAULT_IMAGE} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1">
                        <div className="font-semibold text-sm text-gray-900">{item.name}</div>
                        <div className="text-xs text-gray-500 mt-0.5">₹{item.price_snapshot} each</div>
                        <div className="flex items-center gap-3 mt-3">
                          <button onClick={()=>C.add(token, item.dish_id, 1).then(fetchCart)} className="w-7 h-7 rounded-full bg-orange-50 text-orange-600 text-xs font-bold flex items-center justify-center hover:bg-orange-100 transition">+</button>
                          <span className="w-5 text-center text-xs font-bold text-gray-900">{item.quantity}</span>
                          <button onClick={()=>C.remove(token, item.dish_id).then(fetchCart)} className="w-7 h-7 rounded-full bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center hover:bg-gray-200 transition">−</button>
                        </div>
                      </div>
                      <div className="font-bold text-sm text-gray-900">₹{Number(item.price_snapshot)*item.quantity}</div>
                    </div>
                  ))}
                  <div className="mt-8 pt-6 border-t border-gray-50">
                    <div className="flex justify-between text-sm font-bold text-gray-900 mb-4">
                      <span>Total</span>
                      <span className="text-orange-600">₹{cartTotal(cart.items)}</span>
                    </div>
                    <button onClick={()=>sendMessage('place my order')} className="w-full py-4 rounded-2xl text-white font-bold text-sm tracking-wider shadow-lg bg-gradient-to-r from-orange-500 via-orange-600 to-red-600 hover:from-orange-600 hover:via-orange-700 hover:to-red-700 focus:outline-none focus:ring-4 focus:ring-orange-200 transition-all">
                      Place Order
                    </button>
                    <button onClick={()=>C.clear(token).then(fetchCart)} className="w-full mt-3 py-2.5 rounded-2xl text-xs font-bold text-gray-500 uppercase tracking-widest hover:text-red-500 transition">Clear Cart</button>
                  </div>
                </>
              )}
            </div>

            <div className="p-4 border-t border-gray-50 bg-gray-50 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              Guardian: allergens & diet enforced · Orders above ₹2,000 need re-confirmation
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
