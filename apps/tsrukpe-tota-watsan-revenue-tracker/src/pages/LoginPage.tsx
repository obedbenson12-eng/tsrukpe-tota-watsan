import { useState } from 'react';
import { Eye, EyeOff, Lock, User, AlertTriangle, Info } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';

const LOGO =
  'https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png';

export default function LoginPage() {
  const { login, daysUntilExpiry } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password.');
      return;
    }
    setLoading(true);
    const result = await login(username.trim(), password);
    if (!result.success && !result.expired) {
      setError(result.error ?? 'Incorrect username or password. Please try again.');
    }
    setLoading(false);
  };

  const fieldClass =
    'w-full h-14 rounded-2xl border border-slate-300 bg-white pl-14 pr-4 text-base text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 disabled:opacity-60';

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-blue-100 px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="bg-white rounded-3xl shadow-xl shadow-blue-900/10 border border-blue-100 px-6 sm:px-10 py-10">
          <div className="flex flex-col items-center text-center">
            <img
              src={LOGO}
              alt="WATSAN Logo"
              className="h-24 w-24 rounded-full object-contain bg-white border-4 border-blue-100 shadow-md"
            />
            <h1 className="mt-5 text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
              Welcome Back
            </h1>
            <p className="mt-2 text-slate-500 text-base sm:text-lg">
              Log in to your account to continue
            </p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-blue-700">
              Tsrukpe-Tota WATSAN Staff e-Portal
            </p>
          </div>

          {daysUntilExpiry !== null && daysUntilExpiry <= 14 && (
            <div className="mt-6 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-700 font-medium flex items-center justify-center gap-2">
              <AlertTriangle size={14} />
              Password expires in {daysUntilExpiry} day{daysUntilExpiry !== 1 ? 's' : ''}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <div className="relative">
              <User size={20} className="absolute left-5 top-1/2 -translate-y-1/2 text-blue-700" />
              <input
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(''); }}
                placeholder="Enter your Username"
                autoComplete="username"
                className={fieldClass}
                disabled={loading}
              />
            </div>

            <div className="relative">
              <Lock size={20} className="absolute left-5 top-1/2 -translate-y-1/2 text-blue-700" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                placeholder="Enter your Password"
                autoComplete="current-password"
                className={`${fieldClass} pr-12`}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-700 transition-colors"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600 text-center font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-14 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-xl font-bold shadow-lg shadow-blue-700/25 transition flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {loading ? (
                <>
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Logging in...
                </>
              ) : (
                'Log in'
              )}
            </button>
          </form>

          <Link
            to="/"
            className="mt-6 flex items-center justify-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 transition-colors"
          >
            <Info size={14} /> About Us
          </Link>
        </div>

        <p className="text-center text-slate-400 text-xs mt-5">
          © {new Date().getFullYear()} Tsrukpe-Tota WATSAN. All rights reserved.
        </p>
      </div>
    </div>
  );
}
