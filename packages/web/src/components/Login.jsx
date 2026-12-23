import { useState } from 'react';
import { auth } from '../lib/api';

const DEMO_EMAIL = 'demo@twiggy.in';
const DEMO_PASS = 'demo123';

const ICON_MAIL = `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>`;
const ICON_LOCK = `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>`;
const ICON_USER = `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>`;
const ICON_ARROW = `<svg class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>`;
const ICON_SPARKLE = `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M19 3v4M21 5h4M5 19v4M3 21h4M19 19v4M21 21h4"/></svg>`;
const ICON_CHECK = `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>`;

const BRAND_GRADIENT = 'bg-gradient-to-r from-brand-600 via-brand-700 to-amber-500';

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [diet, setDiet] = useState('veg');
  const [allergens, setAllergens] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [budget, setBudget] = useState('500');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handle = async (e) => {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { token, user } = await auth.login({ email, password });
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        onLogin(token, user);
      } else {
        const { token, user } = await auth.signup({
          email,
          password,
          diet,
          allergens: allergens.split(',').map((s) => s.trim()).filter(Boolean),
          city,
          default_budget: Number(budget) || 500
        });
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        onLogin(token, user);
      }
    } catch (err_) {
      setErr(err_.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const useDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASS);
  };

  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[#f8fafc]">
      {/* Background gradient mesh */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40rem] h-[40rem] bg-brand-500/20 rounded-full blur-[128px] animate-pulse-slow"></div>
        <div className="absolute top-[-10%] right-[-10%] w-[40rem] h-[40rem] bg-amber-500/15 rounded-full blur-[128px] animate-pulse-slow" style={{ animationDelay: '2s' }}></div>
        <div className="absolute bottom-[-10%] left-[20%] w-[32rem] h-[32rem] bg-amber-400/10 rounded-full blur-[112px] animate-pulse-slow" style={{ animationDelay: '4s' }}></div>
        <div className="absolute bottom-[-10%] right-[20%] w-[32rem] h-[32rem] bg-brand-600/10 rounded-full blur-[112px] animate-pulse-slow" style={{ animationDelay: '6s' }}></div>
      </div>

      {/* Subtle pattern */}
      <div className="absolute inset-0 z-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-30 pointer-events-none"></div>

      <div className="relative z-10 flex items-center justify-center min-h-screen px-4 pb-8">
        <div className="w-full max-w-4xl">
          <div className="flex flex-col lg:flex-row gap-0 bg-white border border-gray-100 rounded-3xl shadow-2xl overflow-hidden relative">
            {/* Left brand panel - visible on tablet+ */}
            <div className="hidden md:flex lg:flex lg:w-1/2 bg-gradient-to-br from-brand-600 via-brand-700 to-amber-500 relative p-8 lg:p-12 flex-col justify-between min-h-[560px]">
              <div className="space-y-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur border border-white/30">
                    <span className="text-xl">🧞‍♂️</span>
                  </div>
                  <div>
                    <span className="block text-xl font-bold tracking-tight text-white">Twiggy</span>
                    <span className="block text-sm text-amber-100 tracking-wider uppercase">Genie</span>
                  </div>
                </div>
                <div className="space-y-4">
                  <h2 className="text-3xl lg:text-4xl font-bold text-white leading-tight">
                    {mode === 'login' ? 'Welcome back to Twiggy Genie' : 'Join Twiggy Genie'}
                  </h2>
                  <p className="text-amber-100/90 text-lg leading-relaxed max-w-xs">
                    Order food from any AI assistant over MCP. Smart, fast, and built for India.
                  </p>
                </div>
                <div className="flex items-center gap-3 opacity-90">
                  <span dangerouslySetInnerHTML={{ __html: ICON_SPARKLE }} className="w-6 h-6 text-white" />
                  <span className="text-amber-100/90 text-sm font-medium">120 restaurants · 3,000 dishes · 6 cities</span>
                </div>
              </div>
              <div className="mt-auto">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/10 border border-white/20">
                    <span dangerouslySetInnerHTML={{ __html: ICON_CHECK }} className="w-5 h-5 text-brand-400" />
                    <span className="text-white text-sm">Allergen-safe ordering</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/10 border border-white/20">
                    <span dangerouslySetInnerHTML={{ __html: ICON_CHECK }} className="w-5 h-5 text-brand-400" />
                    <span className="text-white text-sm">Diet-preference enforcement</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right form panel */}
            <div className="flex-1 p-6 lg:p-10 xl:p-16 flex flex-col justify-center min-h-[560px]">
              <div className="max-w-sm lg:max-w-md mx-auto w-full">
                {/* Header */}
                <div className="text-center mb-10">
                  <h2 className="text-3xl font-bold text-gray-900 mb-2">
                    {mode === 'login' ? 'Welcome back' : 'Create account'}
                  </h2>
                  <p className="text-gray-500 text-sm">
                    {mode === 'login'
                      ? 'Sign in to continue your food journey'
                      : 'Join Twiggy Genie today'}
                  </p>
                </div>

                {/* Signup fields */}
                {mode === 'signup' && (
                  <div className="space-y-4 mb-8">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">Diet preference</label>
                        <select className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 transition" value={diet} onChange={(e) => setDiet(e.target.value)}>
                          <option value="veg">Vegetarian</option>
                          <option value="nonveg">Non-Vegetarian</option>
                          <option value="jain">Jain</option>
                          <option value="eggetarian">Eggetarian</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">City</label>
                        <select className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 transition" value={city} onChange={(e) => setCity(e.target.value)}>
                          <option value="Bengaluru">Bengaluru</option>
                          <option value="Mumbai">Mumbai</option>
                          <option value="Delhi">Delhi</option>
                          <option value="Hyderabad">Hyderabad</option>
                          <option value="Chennai">Chennai</option>
                          <option value="Pune">Pune</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">Allergens (optional)</label>
                      <input className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 transition" placeholder="peanut, dairy, shellfish" value={allergens} onChange={(e) => setAllergens(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">Default budget (₹)</label>
                      <input className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 transition" type="number" value={budget} onChange={(e) => setBudget(e.target.value)} />
                    </div>
                  </div>
                )}

                {/* Main input fields */}
                <form onSubmit={handle} className="space-y-5">
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">Email address</label>
                    <div className="relative group">
                      <span dangerouslySetInnerHTML={{ __html: ICON_MAIL }} className="absolute left-4 top-3.5 w-5 h-5 text-gray-400 group-focus-within:text-brand-500 transition" />
                      <input
                        type="email"
                        className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 transition-all"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                        autoComplete={mode === 'login' ? 'email' : 'username'}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">Password</label>
                    <div className="relative group">
                      <span dangerouslySetInnerHTML={{ __html: ICON_LOCK }} className="absolute left-4 top-3.5 w-5 h-5 text-gray-400 group-focus-within:text-brand-500 transition" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="w-full pl-12 pr-12 py-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 transition-all"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-3.5 text-gray-400 hover:text-gray-600 transition"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? '👁️‍🗨️' : '👁️'}
                      </button>
                    </div>
                  </div>

                  {/* Error state */}
                  {err && (
                    <div className="mb-4 p-4 rounded-2xl bg-red-50 border border-red-100">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 text-red-500">⚠</span>
                        <span className="text-sm text-red-700 font-medium">{err}</span>
                      </div>
                    </div>
                  )}

                  {/* Submit button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full py-4 rounded-2xl text-white font-semibold text-sm tracking-wider shadow-xl transition-all transform active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed
                      ${!loading ? BRAND_GRADIENT + ' hover:from-brand-700 hover:to-amber-600 focus:ring-4 focus:ring-brand-200' : 'bg-gray-300'}`}
                  >
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="w-5 h-5 animate-spin text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 2 5.373 2 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        {mode === 'signup' ? 'Creating account…' : 'Signing in…'}
                      </span>
                    ) : mode === 'login' ? (
                      <span className="flex items-center justify-center gap-2">Sign in <span dangerouslySetInnerHTML={{ __html: ICON_ARROW }} /></span>
                    ) : (
                      'Create account'
                    )}
                  </button>
                </form>

                {/* Mode toggle */}
                <p className="mt-8 text-center text-xs text-gray-500 font-medium">
                  {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
                  {' '}
                  <button
                    type="button"
                    onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                    className="text-brand-600 font-bold hover:text-brand-700 hover:underline transition"
                  >
                    {mode === 'login' ? 'Sign up' : 'Sign in'}
                  </button>
                </p>

                {/* Demo credentials */}
                <div className="mt-8 pt-8 border-t border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">Quick start</p>
                  <button
                    type="button"
                    onClick={useDemo}
                    className="w-full py-4 rounded-2xl border border-gray-200 bg-gray-50 text-xs font-bold text-gray-600 tracking-widest hover:bg-gray-100 hover:border-gray-300 transition-all flex items-center justify-center gap-3 group"
                  >
                    <span className="text-sm">⚡</span>
                    <div className="flex flex-col items-start">
                      <span className="text-gray-500 uppercase text-[10px] font-bold tracking-wider">Demo account</span>
                      <span className="text-gray-800">{DEMO_EMAIL} / {DEMO_PASS}</span>
                    </div>
                    <span className="ml-auto text-[10px] text-brand-600 font-bold group-hover:text-brand-700 transition">Fill</span>
                  </button>
                  <p className="mt-4 text-[10px] text-gray-400 text-center">Need an eval token? POST /api/eval/token</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">TWIGGY GENIE · MCP STREAMABLE HTTP</p>
        </div>
      </div>
    </div>
  );
}
