import { useState } from 'react';
import { Droplets, Eye, EyeOff, LogIn, Lock, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export default function LoginPage() {
  const { login } = useAuth();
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
    // Small delay for UX feel
    await new Promise((r) => setTimeout(r, 600));
    const success = login(username.trim(), password);
    if (!success) {
      setError('Incorrect username or password. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden">
      {/* Background water image */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url('https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/fcLGAztvyZDaBHUgwxbw8s/pasted-image-1776854397198.jpg')`,
        }}
      />
      {/* Overlay */}
      <div className="absolute inset-0 bg-primary/70 backdrop-blur-sm" />

      {/* Login card */}
      <div className="relative z-10 w-full max-w-sm mx-4">
        <div className="bg-card rounded-3xl shadow-2xl border border-border overflow-hidden">
          {/* Top header band */}
          <div className="bg-primary px-8 pt-8 pb-6 text-center">
            <div className="flex justify-center mb-3">
              <img
                src="https://images.fillout.com/orgid-650474/flowpublicid-default/widgetid-default/sry3VJJKS3raqKbpxBLMpA/pasted-image-1775870206065.jpeg"
                alt="WATSAN Logo"
                className="h-20 w-20 rounded-full object-cover border-4 border-white/30 shadow-lg"
              />
            </div>
            <p className="text-primary-foreground/80 text-xs font-semibold uppercase tracking-widest">Tsrukpe-Tota</p>
            <h1 className="text-white text-2xl font-bold mt-0.5">WATER & SANITATION</h1>
            <p className="text-primary-foreground/70 text-xs tracking-wide mt-0.5">(WATSAN) Staff Portal</p>
          </div>

          {/* Form */}
          <div className="px-8 py-8">
            <p className="text-center text-muted-foreground text-sm mb-6">
              Sign in to access the management system
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Username */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-foreground">Username</Label>
                <div className="relative">
                  <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError(''); }}
                    placeholder="Enter your username"
                    autoComplete="username"
                    className="pl-9"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-foreground">Password</Label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="pl-9 pr-10"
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

              {/* Error message */}
              {error && (
                <div className="bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-sm text-destructive text-center">
                  {error}
                </div>
              )}

              {/* Submit */}
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-primary text-primary-foreground font-bold py-5 rounded-xl text-base mt-2 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <LogIn size={17} /> Sign In
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Droplets size={12} className="text-primary" />
              <span>Authorised personnel only</span>
              <Droplets size={12} className="text-primary" />
            </div>
          </div>
        </div>

        <p className="text-center text-white/60 text-xs mt-4">
          © {new Date().getFullYear()} Tsrukpe-Tota WATSAN. All rights reserved.
        </p>
      </div>
    </div>
  );
}
