import { useState } from 'react';
import { Eye, EyeOff, LogIn, Lock, User, Droplets } from 'lucide-react';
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
    await new Promise((r) => setTimeout(r, 600));
    const success = login(username.trim(), password);
    if (!success) {
      setError('Incorrect username or password. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex">
      {/* Left panel — background image */}
      <div
        className="hidden lg:flex lg:w-1/2 relative items-center justify-center"
        style={{
          backgroundImage: `url('https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/3cVifi79a6x5HVBqHjmRo6/pasted-image-1776854611684.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="absolute inset-0 bg-primary/60" />
        <div className="relative z-10 text-center px-10">
          <Droplets size={48} className="text-white mx-auto mb-4 opacity-90" />
          <h2 className="text-white text-4xl font-extrabold leading-tight">
            Tsrukpe-Tota<br />WATSAN
          </h2>
          <p className="text-white/80 text-lg mt-3">Water & Sanitation Services</p>
          <div className="w-16 h-1 bg-white/40 rounded-full mx-auto mt-6" />
          <p className="text-white/70 text-sm mt-4 max-w-xs leading-relaxed">
            Providing clean water and sanitation services to the Tsrukpe-Tota community.
          </p>
        </div>
      </div>

      {/* Right panel — login form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-md">

          {/* Logo + title */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <div className="relative">
                <img
                  src="https://images.fillout.com/orgid-650474/flowpublicid-default/widgetid-default/sry3VJJKS3raqKbpxBLMpA/pasted-image-1775870206065.jpeg"
                  alt="WATSAN Logo"
                  className="h-24 w-24 rounded-full object-cover border-4 border-primary/20 shadow-lg"
                />
                <div className="absolute -bottom-1 -right-1 bg-primary rounded-full p-1.5 border-2 border-background">
                  <Droplets size={12} className="text-primary-foreground" />
                </div>
              </div>
            </div>
            <h1 className="text-2xl font-extrabold text-foreground tracking-tight">Staff Portal</h1>
            <p className="text-muted-foreground text-sm mt-1">Tsrukpe-Tota WATSAN Management System</p>
          </div>

          {/* Card */}
          <div className="bg-card border border-border rounded-2xl shadow-lg p-8">
            <p className="text-sm font-semibold text-foreground mb-5">Sign in to your account</p>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Username</Label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError(''); }}
                    placeholder="Enter your username"
                    autoComplete="username"
                    className="pl-9 h-11"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Password</Label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="pl-9 pr-11 h-11"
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
          </div>

          {/* Footer */}
          <p className="text-center text-muted-foreground text-xs mt-6">
            © {new Date().getFullYear()} Tsrukpe-Tota WATSAN · Authorised personnel only
          </p>

          {/* Mobile background image strip */}
          <div
            className="lg:hidden mt-8 rounded-2xl h-28 w-full overflow-hidden relative"
            style={{
              backgroundImage: `url('https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/3cVifi79a6x5HVBqHjmRo6/pasted-image-1776854611684.jpg')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="absolute inset-0 bg-primary/50 flex items-center justify-center">
              <p className="text-white font-bold text-sm tracking-wide uppercase">Water & Sanitation Services</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
