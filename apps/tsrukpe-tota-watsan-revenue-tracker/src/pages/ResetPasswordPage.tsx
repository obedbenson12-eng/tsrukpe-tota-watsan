import { useState } from 'react';
import { Lock, Phone, ShieldCheck, KeyRound, ArrowLeft, Loader2, CheckCircle, Send } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Label } from '@project/components/ui/label';
import { toast } from 'sonner';
import { sendResetCode, verifyResetCode, resetPassword } from 'zitejs/api';

type Step = 'phone' | 'verify' | 'newpass' | 'done';

export default function ResetPasswordPage({ username, onComplete }: { username: string; onComplete: () => void }) {
  const [step, setStep] = useState<Step>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSendCode = async () => {
    if (!phoneNumber.trim() || phoneNumber.replace(/\D/g, '').length < 9) {
      toast.error('Please enter a valid phone number.');
      return;
    }
    setLoading(true);
    try {
      const res = await sendResetCode({ username, phoneNumber: phoneNumber.trim() });
      if (res.success) {
        setMaskedPhone(res.maskedPhone ?? '');
        setStep('verify');
        toast.success('Verification code sent!');
      } else {
        toast.error(res.error ?? 'Failed to send code.');
      }
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (code.length !== 6) {
      toast.error('Please enter the 6-digit code.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyResetCode({ phoneNumber: phoneNumber.trim(), code });
      if (res.valid) {
        setStep('newpass');
        toast.success('Code verified!');
      } else {
        toast.error(res.error ?? 'Invalid code.');
      }
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await resetPassword({ username, phoneNumber: phoneNumber.trim(), newPassword });
      if (res.success) {
        setStep('done');
        toast.success('Password reset successfully!');
      } else {
        toast.error(res.error ?? 'Failed to reset password.');
      }
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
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
      <div className="absolute inset-0 bg-black/50" />

      <div className="relative z-10 w-full max-w-md mx-4">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <img
              src="https://images.fillout.com/orgid-650474/flowpublicid-6zxgdaf1kb/widgetid-default/4BU4NcVeHKG5hK2qTSGuf6/pasted-image-1776900516807.png"
              alt="WATSAN Logo"
              className="h-20 w-20 rounded-full object-contain border-4 border-white/40 shadow-2xl bg-white"
            />
          </div>
          <h1 className="text-white text-2xl font-extrabold tracking-tight drop-shadow-lg">
            Password Reset
          </h1>
          <p className="text-white/80 text-sm mt-1 font-medium drop-shadow">
            Verify your identity to set a new password
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/30 overflow-hidden">
          {/* Progress bar */}
          <div className="h-1.5 bg-muted w-full">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: step === 'phone' ? '25%' : step === 'verify' ? '50%' : step === 'newpass' ? '75%' : '100%' }}
            />
          </div>

          <div className="px-8 py-8">
            {/* ── Step 1: Phone number ── */}
            {step === 'phone' && (
              <div className="space-y-5">
                <div className="text-center">
                  <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Phone size={24} className="text-primary" />
                  </div>
                  <h2 className="text-lg font-bold text-foreground">Enter Your Phone Number</h2>
                  <p className="text-sm text-muted-foreground mt-1">We'll send a verification code to confirm your identity.</p>
                </div>

                <div className="bg-destructive/5 border border-destructive/20 rounded-xl px-4 py-3 text-sm text-destructive text-center font-medium">
                  <Lock size={14} className="inline mr-1.5 -mt-0.5" />
                  Your password has expired after 90 days
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">Phone Number</Label>
                  <Input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g. 0241234567"
                    className="h-11"
                    disabled={loading}
                  />
                  <p className="text-xs text-muted-foreground">Enter the phone number registered with your staff account</p>
                </div>

                <Button onClick={handleSendCode} disabled={loading} className="w-full h-12 bg-primary text-primary-foreground font-bold rounded-xl text-base flex items-center justify-center gap-2">
                  {loading ? <><Loader2 size={17} className="animate-spin" /> Sending...</> : <><Send size={17} /> Send Verification Code</>}
                </Button>
              </div>
            )}

            {/* ── Step 2: Verify code ── */}
            {step === 'verify' && (
              <div className="space-y-5">
                <div className="text-center">
                  <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <ShieldCheck size={24} className="text-primary" />
                  </div>
                  <h2 className="text-lg font-bold text-foreground">Enter Verification Code</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    A 6-digit code was sent to <strong>{maskedPhone}</strong>
                  </p>
                </div>

                <div className="bg-muted border border-border rounded-xl p-5">
                  <Input
                    type="text"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="text-center text-3xl font-mono tracking-[0.5em] h-14 bg-card"
                    disabled={loading}
                  />
                  <p className="text-xs text-muted-foreground text-center mt-2">Code expires in 10 minutes</p>
                </div>

                <Button onClick={handleVerify} disabled={loading || code.length !== 6} className="w-full h-12 bg-primary text-primary-foreground font-bold rounded-xl text-base flex items-center justify-center gap-2">
                  {loading ? <><Loader2 size={17} className="animate-spin" /> Verifying...</> : <><ShieldCheck size={17} /> Verify Code</>}
                </Button>

                <button type="button" onClick={() => { setStep('phone'); setCode(''); }} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mx-auto transition-colors">
                  <ArrowLeft size={14} /> Use a different number
                </button>
              </div>
            )}

            {/* ── Step 3: New password ── */}
            {step === 'newpass' && (
              <div className="space-y-5">
                <div className="text-center">
                  <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <KeyRound size={24} className="text-primary" />
                  </div>
                  <h2 className="text-lg font-bold text-foreground">Set New Password</h2>
                  <p className="text-sm text-muted-foreground mt-1">Choose a strong password. It will expire in 90 days.</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">New Password</Label>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="h-11"
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">Confirm Password</Label>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="h-11"
                      disabled={loading}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                    <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} className="rounded" />
                    Show passwords
                  </label>
                </div>

                <Button onClick={handleReset} disabled={loading} className="w-full h-12 bg-primary text-primary-foreground font-bold rounded-xl text-base flex items-center justify-center gap-2">
                  {loading ? <><Loader2 size={17} className="animate-spin" /> Resetting...</> : <><KeyRound size={17} /> Reset Password & Sign In</>}
                </Button>
              </div>
            )}

            {/* ── Step 4: Done ── */}
            {step === 'done' && (
              <div className="space-y-5 text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle size={32} className="text-primary" />
                </div>
                <h2 className="text-xl font-bold text-foreground">Password Reset Complete!</h2>
                <p className="text-sm text-muted-foreground">Your new password is active. It will expire in 90 days.</p>
                <Button onClick={onComplete} className="w-full h-12 bg-primary text-primary-foreground font-bold rounded-xl text-base">
                  Sign In with New Password
                </Button>
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-white/50 text-xs mt-4 drop-shadow">
          © {new Date().getFullYear()} Tsrukpe-Tota WATSAN. All rights reserved.
        </p>
      </div>
    </div>
  );
}
