import { useState } from 'react';
import { Eye, EyeOff, LogIn, Lock, User, Droplets, AlertTriangle, Info } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Label } from '@project/components/ui/label';
import { Link } from 'react-router-dom';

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
    // If expired, AuthContext will trigger the reset page via App.tsx
    setLoading(false);
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center relative"
      style={{
        backgroundImage: `url('https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/3cVifi79a6x5HVBqHjmRo6/pasted-image-1776854611684.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Login card */}
      <div className="relative z-10 w-full max-w-md mx-4">
        {/* Logo + org name above card */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <img
              src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
              alt="WATSAN Logo"
              className="h-24 w-24 rounded-full object-contain border-4 border-white/40 shadow-2xl bg-white"
            />
          </div>
          <h1 className="text-white text-3xl font-extrabold tracking-tight drop-shadow-lg">
            Tsrukpe-Tota WATSAN
          </h1>
          <p className="text-white/80 text-sm mt-1 font-medium tracking-wide drop-shadow">
            Water & Sanitation Staff 
                  e-Portal
          </p>
        </div>

        {/* Form card */}
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/30 overflow-hidden">
          {/* Blue top bar */}
          <div className="h-1.5 bg-primary w-full" />

          <div className="px-8 py-8">
            <p className="text-center text-muted-foreground text-sm font-medium mb-6">
              Sign in to access the management e-system
            </p>

            {/* Expiry warning */}
            {daysUntilExpiry !== null && daysUntilExpiry <= 14 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700 text-center font-medium mb-5 flex items-center justify-center gap-2">
                <AlertTriangle size={14} />
                Password expires in {daysUntilExpiry} day{daysUntilExpiry !== 1 ? 's' : ''}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold text-foreground">Username</Label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError(''); }}
                    placeholder="Enter your username"
                    autoComplete="username"
                    className="pl-9 h-11 bg-white border-border"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold text-foreground">Password</Label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="pl-9 pr-11 h-11 bg-white border-border"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3 text-sm text-destructive text-center font-medium">
                  {error}
                </div>
              )}

              {/* Submit */}
              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 bg-primary text-primary-foreground font-bold rounded-xl text-base flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <LogIn size={17} /> Sign In
                  </>
                )}
              </Button>
            </form>

            {/* Footer */}
            <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Droplets size={11} className="text-primary" />
              <span>Authorised personnel only</span>
              <Droplets size={11} className="text-primary" />
            </div>
          </div>
        </div>

        <p className="text-center text-white/50 text-xs mt-4 drop-shadow">
          © {new Date().getFullYear()} Tsrukpe-Tota WATSAN. All rights reserved.
        </p>
        <Link to="/about" className="flex items-center justify-center gap-1.5 text-white/70 hover:text-white text-sm mt-3 transition-colors">
          <Info size={14} /> About Us
        </Link>
      </div>
    </div>
  );
}
