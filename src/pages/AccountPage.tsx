import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { getAuthToken, rozzorApi } from '../services/api.ts';
import { ROLE_LABELS, type AuthProvider } from '../shared/types.ts';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { RozzorBrandLockup } from '../components/RozzorBrandMark.tsx';
import { InteractiveOutfitFigure } from '../components/InteractiveOutfitFigure.tsx';

const REMEMBERED_EMAIL_KEY = 'rozzor_remembered_email';

type SocialProviderId = Exclude<AuthProvider, 'email'>;

const SOCIAL_PROVIDERS: Array<{ id: 'google' | 'github'; label: string }> = [
  { id: 'google', label: 'Continue with Google' },
  { id: 'github', label: 'Continue with GitHub' },
];

function ProviderLogo({ id }: { id: 'google' | 'github' | 'apple' | 'microsoft' }) {
  if (id === 'google') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
        />
      </svg>
    );
  }
  if (id === 'apple') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
        <path d="M16.4 12.8c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.7-1.4 0-2.7.8-3.4 2.1-1.5 2.6-.4 6.4 1 8.5.7 1 1.5 2.1 2.6 2.1 1 0 1.5-.7 2.7-.7 1.2 0 1.6.7 2.7.7 1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4-.1 0-2.2-.8-2.2-3.5zM14.3 6.5c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2z" />
      </svg>
    );
  }
  if (id === 'microsoft') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
        <rect x="3" y="3" width="8.5" height="8.5" fill="currentColor" opacity="0.92" />
        <rect x="12.5" y="3" width="8.5" height="8.5" fill="currentColor" opacity="0.68" />
        <rect x="3" y="12.5" width="8.5" height="8.5" fill="currentColor" opacity="0.68" />
        <rect x="12.5" y="12.5" width="8.5" height="8.5" fill="currentColor" opacity="0.45" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.38 6.84 9.74.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.89-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0 1 12 6.9c.85 0 1.71.12 2.51.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.6.69.49A10.26 10.26 0 0 0 22 12.26C22 6.58 17.52 2 12 2z" />
    </svg>
  );
}

export function AccountPage() {
  const {
    user,
    setSession,
    signOut,
    navigate,
    showToast,
    theme,
    toggleTheme,
    setContactModalOpen,
    settings,
  } = useRozzor();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember30Days, setRemember30Days] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Real OAuth Popup / Redirect flow state
  const [connectingProvider, setConnectingProvider] = useState<SocialProviderId | null>(null);
  const [oauthSetupInfo, setOauthSetupInfo] = useState<{
    message: string;
    missingEnv?: string[];
    callbackUri?: string;
  } | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Email verification state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [emailVerifiedLocal, setEmailVerifiedLocal] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const syncOAuthSession = async () => {
    try {
      const session = await rozzorApi.getOAuthSession();
      if (session.connected && session.token && session.user) {
        setSession(session.token, session.user);
        setOauthSetupInfo(null);
        showToast(`Signed in as ${session.user.fullName}.`, 'success');
        return true;
      }
    } catch {
      // Ignore transient status poll failures
    }
    return false;
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        setError(null);
        void syncOAuthSession();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        setError(event.data.error || 'OAuth authentication failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (saved) setEmail(saved);
    } catch {
      // Ignore storage access errors in restricted iframes
    }
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone);
      setAddress(user.address);
    }
  }, [user]);

  const handleOAuthConnect = async (providerId: SocialProviderId) => {
    setError(null);
    setOauthSetupInfo(null);
    setConnectingProvider(providerId);
    try {
      const { url } = await rozzorApi.getOAuthUrl(providerId);

      // Open the provider's external authorization URL directly (Google, Apple, Microsoft, GitHub)
      const popup = window.open(url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        // Fallback when top-level window isn't iframe-restricted
        if (window.top === window.self) {
          window.location.href = url;
          return;
        }
        setConnectingProvider(null);
        setError('Pop-ups were blocked by your browser. Please allow pop-ups for OAuth sign-in.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        void syncOAuthSession();
      }, 500);
    } catch (err) {
      setConnectingProvider(null);
      const oauthErr = err as Error & { missingEnv?: string[]; callbackUri?: string };
      if (oauthErr.missingEnv && oauthErr.missingEnv.length > 0) {
        setOauthSetupInfo({
          message: oauthErr.message,
          missingEnv: oauthErr.missingEnv,
          callbackUri: oauthErr.callbackUri ?? `${window.location.origin}/auth/callback`,
        });
      } else {
        setError(oauthErr.message || 'Could not start OAuth redirect.');
      }
    }
  };

  const handleRequestOtp = async (targetEmail: string, targetName?: string) => {
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter a valid email address first to send a verification code.');
      return;
    }
    setError(null);
    setOtpBusy(true);
    try {
      const res = await rozzorApi.requestEmailVerification({
        email: cleanEmail,
        fullName: targetName?.trim() || undefined,
      });
      setOtpSent(true);
      setPreviewOtp(res.previewCode ?? null);
      showToast(`Verification code sent to ${res.email}.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (targetEmail: string) => {
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!otpCode.trim()) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setError(null);
    setOtpBusy(true);
    try {
      await rozzorApi.verifyEmailCode({ email: cleanEmail, code: otpCode.trim() });
      setEmailVerifiedLocal(true);
      if (user) {
        setSession(getAuthToken(), { ...user, emailVerified: true });
      }
      showToast('Email address verified.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result =
        mode === 'login'
          ? await rozzorApi.login({ email, password })
          : await rozzorApi.register({
              fullName,
              email,
              password,
              phone,
              verificationCode: otpCode.trim() || undefined,
            });
      try {
        if (remember30Days && email.trim()) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        // Ignore storage write failure
      }
      setSession(result.token, result.user);
      setFullName(result.user.fullName);
      setPhone(result.user.phone);
      setAddress(result.user.address);
      showToast(`Signed in as ${result.user.fullName}.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setBusy(false);
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { user: updated } = await rozzorApi.updateProfile({ fullName, phone, address });
      setSession(getAuthToken(), updated);
      showToast('Profile details updated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setBusy(false);
    }
  };

  const supportEmail =
    settings?.emailPlaceholder && !settings.emailPlaceholder.startsWith('[')
      ? settings.emailPlaceholder
      : 'robogarmentstvl@gmail.com';
  const supportPhone =
    settings?.phonePlaceholder && !settings.phonePlaceholder.startsWith('[')
      ? settings.phonePlaceholder
      : '+91 98651 09136';

  if (!user) {
    return (
      <main className="relative overflow-x-clip px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        <AmbientBackdrop variant="warm" />

        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="rozzor-squircle overflow-hidden border border-charcoal-light bg-jet/95 shadow-[0_32px_90px_-28px_rgba(0,0,0,0.95)] backdrop-blur-xl">
            <div className="grid lg:grid-cols-12">
              {/* LEFT PANE: Real Google / Apple / Microsoft / GitHub OAuth + Email Auth */}
              <div className="flex flex-col justify-between p-6 sm:p-9 lg:col-span-6 lg:p-11">
                {/* Top Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <RozzorBrandLockup compact showSubline={false} onClick={() => navigate('/')} />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="rozzor-glass-btn inline-flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer"
                      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                      title={theme === 'dark' ? 'Invert to light outfit' : 'Invert to dark outfit'}
                    >
                      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    </button>

                    <div className="flex items-center gap-2 text-xs text-silver-muted">
                      <span className="hidden sm:inline">
                        {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setMode(mode === 'login' ? 'register' : 'login');
                          setError(null);
                          setForgotOpen(false);
                        }}
                        className="rozzor-glass-btn rounded-lg px-3 py-1.5 text-xs font-semibold text-platinum cursor-pointer"
                      >
                        {mode === 'login' ? 'Register' : 'Sign In'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Main Center Form Block */}
                <div className="mx-auto my-6 w-full max-w-md lg:my-8">
                  <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                    ROZZOR Member Access · Open Storefront
                  </p>
                  <h1 className="mt-2 font-display text-3xl font-bold tracking-[0.02em] text-platinum sm:text-[34px]">
                    {mode === 'login' ? 'Welcome back' : 'Create your account'}
                  </h1>
                  <p className="mt-1 text-sm text-silver-muted">
                    {mode === 'login'
                      ? 'Continue directly with Google, Apple, Microsoft, GitHub, or email.'
                      : 'Register with verified email or federated OAuth for tracked dispatch.'}
                  </p>

                  {/* Real External OAuth Redirect Buttons */}
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    {SOCIAL_PROVIDERS.map((prov) => {
                      const isConnecting = connectingProvider === prov.id;
                      return (
                        <button
                          key={prov.id}
                          type="button"
                          disabled={Boolean(connectingProvider)}
                          onClick={() => void handleOAuthConnect(prov.id)}
                          className="rozzor-glass-btn rozzor-squircle-sm flex h-11 items-center justify-center gap-2.5 px-3 text-xs font-semibold text-platinum transition-transform hover:-translate-y-0.5 disabled:opacity-55 cursor-pointer"
                        >
                          <ProviderLogo id={prov.id} />
                          <span className="truncate">
                            {isConnecting ? 'Redirecting...' : prov.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Missing OAuth Secret Setup Notice (Transparent Guidance + Copyable Callback URI) */}
                  {oauthSetupInfo && (
                    <div className="rozzor-glass-surface rozzor-squircle-sm mt-3 space-y-2 p-3.5 text-xs">
                      <p className="font-semibold text-platinum">{oauthSetupInfo.message}</p>
                      {oauthSetupInfo.missingEnv && (
                        <p className="font-mono-tabular text-[11px] text-silver">
                          Required Secrets: {oauthSetupInfo.missingEnv.join(', ')}
                        </p>
                      )}
                      {oauthSetupInfo.callbackUri && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-charcoal bg-jet px-2.5 py-1.5">
                          <span className="truncate font-mono-tabular text-[11px] text-silver-light">
                            {oauthSetupInfo.callbackUri}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(oauthSetupInfo.callbackUri ?? '');
                              setCopiedCallback(true);
                              window.setTimeout(() => setCopiedCallback(false), 1800);
                            }}
                            className="rozzor-glass-btn inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold shrink-0 cursor-pointer"
                          >
                            {copiedCallback ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedCallback ? 'Copied' : 'Copy Callback'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode Switch Tabs */}
                  <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-charcoal bg-charcoal-dark/80 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-all cursor-pointer ${
                        mode === 'login'
                          ? 'rozzor-glass-btn-solid'
                          : 'text-silver-muted hover:text-platinum'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError(null);
                        setForgotOpen(false);
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-all cursor-pointer ${
                        mode === 'register'
                          ? 'rozzor-glass-btn-solid'
                          : 'text-silver-muted hover:text-platinum'
                      }`}
                    >
                      Register
                    </button>
                  </div>

                  {/* Divider */}
                  <div className="my-4 flex items-center gap-3">
                    <span className="h-px flex-1 bg-charcoal-light" />
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-silver-dim">
                      Or Continue with Email
                    </span>
                    <span className="h-px flex-1 bg-charcoal-light" />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="mb-4 rounded-xl border border-silver/45 bg-charcoal px-3.5 py-2.5 text-xs text-platinum"
                    >
                      {error}
                    </div>
                  )}

                  <form onSubmit={handleAuth} className="space-y-3.5">
                    {mode === 'register' && (
                      <div>
                        <label htmlFor="acc-name" className="block text-xs font-semibold text-silver-light">
                          Full Name
                        </label>
                        <div className="relative mt-1">
                          <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-dim" />
                          <input
                            id="acc-name"
                            type="text"
                            required
                            placeholder="Arjun Menon"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="h-11 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-10 pr-3.5 text-sm text-platinum placeholder:text-silver-dim/60 focus:border-silver focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="acc-email" className="block text-xs font-semibold text-silver-light">
                          Email Address
                        </label>
                        {mode === 'register' && emailVerifiedLocal && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-platinum">
                            <CheckCircle2 className="h-3.5 w-3.5 text-silver" />
                            Email Verified
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex gap-2">
                        <div className="relative flex-1">
                          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-dim" />
                          <input
                            id="acc-email"
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="name@example.com"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              setEmailVerifiedLocal(false);
                              setOtpSent(false);
                            }}
                            className="h-11 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-10 pr-3.5 text-sm text-platinum placeholder:text-silver-dim/60 focus:border-silver focus:outline-none"
                          />
                        </div>
                        {mode === 'register' && !emailVerifiedLocal && (
                          <button
                            type="button"
                            disabled={otpBusy || !email.trim()}
                            onClick={() => void handleRequestOtp(email, fullName)}
                            className="rozzor-glass-btn rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap disabled:opacity-50 cursor-pointer"
                          >
                            {otpBusy ? 'Sending...' : otpSent ? 'Resend' : 'Send Code'}
                          </button>
                        )}
                      </div>
                    </div>

                    {mode === 'register' && otpSent && !emailVerifiedLocal && (
                      <div className="rozzor-glass-surface rozzor-squircle-sm space-y-2 p-3">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-platinum">Verify 6-digit email code</span>
                          {previewOtp && (
                            <span className="font-mono-tabular text-silver">
                              Preview code: <strong>{previewOtp}</strong>
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="Enter 6-digit OTP"
                            className="h-9 flex-1 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs tracking-[0.2em] text-platinum focus:border-silver focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={otpBusy || otpCode.length < 6}
                            onClick={() => void handleVerifyOtp(email)}
                            className="rozzor-glass-btn-solid rounded-lg px-3.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            Verify
                          </button>
                        </div>
                      </div>
                    )}

                    <div>
                      <label htmlFor="acc-password" className="block text-xs font-semibold text-silver-light">
                        Password
                      </label>
                      <div className="relative mt-1">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-dim" />
                        <input
                          id="acc-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          minLength={mode === 'register' ? 8 : 1}
                          placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-11 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-10 pr-11 text-sm text-platinum placeholder:text-silver-dim/60 focus:border-silver focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-silver-muted hover:text-platinum cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {mode === 'register' && (
                      <div>
                        <label htmlFor="acc-phone" className="block text-xs font-semibold text-silver-light">
                          Phone Number (optional)
                        </label>
                        <div className="relative mt-1">
                          <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-dim" />
                          <input
                            id="acc-phone"
                            type="tel"
                            placeholder="+91 98651 09136"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="h-11 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-10 pr-3.5 text-sm text-platinum placeholder:text-silver-dim/60 focus:border-silver focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {mode === 'login' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                        <label className="inline-flex items-center gap-2 text-silver-light cursor-pointer">
                          <span className="relative inline-flex h-4 w-4 items-center justify-center">
                            <input
                              type="checkbox"
                              checked={remember30Days}
                              onChange={(e) => setRemember30Days(e.target.checked)}
                              className="peer sr-only"
                            />
                            <span className="rozzor-squircle-xs flex h-4 w-4 items-center justify-center border border-silver/60 bg-charcoal-dark peer-checked:bg-platinum peer-checked:text-jet">
                              {remember30Days && <Check className="h-3 w-3" strokeWidth={3} />}
                            </span>
                          </span>
                          <span>Remember for 30 days</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => setForgotOpen((prev) => !prev)}
                          className="font-semibold text-platinum underline underline-offset-4 hover:text-silver cursor-pointer"
                        >
                          Forgot password
                        </button>
                      </div>
                    )}

                    {forgotOpen && mode === 'login' && (
                      <div className="rozzor-glass-surface rozzor-squircle-sm p-3.5 text-xs leading-relaxed text-silver-light">
                        <p className="font-semibold text-platinum">Need a password reset?</p>
                        <p className="mt-1 text-silver-muted">
                          Message our concierge desk from your registered Gmail ({supportEmail}) or call{' '}
                          <a
                            href={`tel:${supportPhone.replace(/[^\d+]/g, '')}`}
                            className="font-mono-tabular text-platinum underline"
                          >
                            {supportPhone}
                          </a>{' '}
                          to reset customer access.
                        </p>
                        <button
                          type="button"
                          onClick={() => setContactModalOpen(true)}
                          className="rozzor-glass-btn rozzor-squircle-xs mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                        >
                          <span>Open Contact Concierge</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="rozzor-glass-btn-solid rozzor-squircle-sm mt-2 flex h-12 w-full items-center justify-center gap-2 px-5 text-sm font-semibold uppercase tracking-[0.06em] disabled:opacity-50 cursor-pointer"
                    >
                      <span>{busy ? 'Authenticating...' : mode === 'login' ? 'Login' : 'Create Account'}</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </form>
                </div>

                {/* Bottom Footer Bar inside Left Form Pane */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-charcoal pt-4 text-xs">
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="inline-flex items-center gap-1.5 font-medium text-silver-muted hover:text-platinum cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Continue browsing without login</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/portal-access')}
                    className="inline-flex items-center gap-1.5 font-medium text-silver hover:text-platinum cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Team Portal Sign In</span>
                  </button>
                </div>
              </div>

              {/* RIGHT PANE: Animated 5-Figure Runway Stage */}
              <div className="border-t border-charcoal p-3 sm:p-4 lg:col-span-6 lg:border-l lg:border-t-0">
                <InteractiveOutfitFigure className="h-full" />
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative overflow-x-clip">
      <section className="relative overflow-hidden border-b border-charcoal">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto flex max-w-4xl flex-wrap items-end justify-between gap-4 px-4 pb-7 pt-8 sm:px-6 lg:px-8">
          <div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted transition-colors hover:text-platinum cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Storefront</span>
            </button>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
              {ROLE_LABELS[user.role]} Account
              <span aria-hidden="true"> · </span>
              <span className="capitalize">{user.authProvider ?? 'email'} sign-in</span>
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold text-platinum sm:text-4xl">
              {user.fullName}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-silver-muted">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-platinum">
                <CheckCircle2 className="h-3.5 w-3.5 text-silver" />
                {user.emailVerified ? 'Verified Email' : 'Pending Email Verification'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user.role !== 'customer' && (
              <button
                type="button"
                onClick={() => navigate(`/${user.role}`)}
                className="rounded-xl bg-silver px-4 py-2 text-xs font-medium text-jet transition-colors hover:bg-platinum cursor-pointer"
              >
                Open {ROLE_LABELS[user.role]} Portal
              </button>
            )}
            <button
              type="button"
              onClick={signOut}
              className="rounded-xl border border-charcoal-light bg-charcoal-dark px-4 py-2 text-xs font-medium text-silver-light transition-colors hover:bg-charcoal cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {!user.emailVerified && (
          <div className="rozzor-glass-surface rozzor-squircle-md mb-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-platinum">
                  Verify Your Email ({user.email})
                </h2>
                <p className="mt-0.5 text-xs text-silver-muted">
                  Verify your email address to unlock priority dispatch notifications and invoice copies.
                </p>
              </div>
              <button
                type="button"
                disabled={otpBusy}
                onClick={() => void handleRequestOtp(user.email, user.fullName)}
                className="rozzor-glass-btn-solid rozzor-squircle-xs px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {otpBusy ? 'Sending...' : otpSent ? 'Resend Code' : 'Send 6-Digit Code'}
              </button>
            </div>
            {otpSent && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-charcoal pt-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit OTP"
                  className="h-9 w-40 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs tracking-[0.2em] text-platinum focus:border-silver focus:outline-none"
                />
                <button
                  type="button"
                  disabled={otpBusy || otpCode.length < 6}
                  onClick={() => void handleVerifyOtp(user.email)}
                  className="rozzor-glass-btn-solid rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Confirm Code
                </button>
                {previewOtp && (
                  <span className="font-mono-tabular text-xs text-silver">
                    Preview OTP: <strong>{previewOtp}</strong>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="grid gap-8 md:grid-cols-12">
          <form
            onSubmit={handleProfileSave}
            className="editorial-card-surface space-y-4 rounded-3xl p-6 sm:p-7 md:col-span-7"
          >
            <h2 className="font-display text-xl font-semibold text-platinum">Profile Details</h2>

            {error && (
              <div className="rounded-lg border border-silver/40 bg-charcoal px-3 py-2 text-xs text-platinum">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-silver-light">
                Full name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-medium text-silver-light">
                Phone number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-addr" className="block text-xs font-medium text-silver-light">
                Saved delivery address
              </label>
              <textarea
                id="prof-addr"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-sm text-platinum focus:border-silver focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum disabled:opacity-50 cursor-pointer"
            >
              Save Changes
            </button>
          </form>

          <div className="space-y-4 md:col-span-5">
            <div className="rounded-2xl border border-charcoal-light bg-charcoal-dark p-6">
              <h2 className="font-display text-xl font-semibold text-platinum">Quick Links</h2>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/orders')}
                  className="rounded-lg border border-charcoal-light bg-jet px-4 py-2.5 text-left text-sm font-medium text-silver-light hover:bg-charcoal cursor-pointer"
                >
                  Track Orders (Live Tracker)
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/wishlist')}
                  className="rounded-lg border border-charcoal-light bg-jet px-4 py-2.5 text-left text-sm font-medium text-silver-light hover:bg-charcoal cursor-pointer"
                >
                  View Saved Wishlist
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cart')}
                  className="rounded-lg border border-charcoal-light bg-jet px-4 py-2.5 text-left text-sm font-medium text-silver-light hover:bg-charcoal cursor-pointer"
                >
                  Open Shopping Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
