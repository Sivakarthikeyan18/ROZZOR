import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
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
import { ROLE_LABELS } from '../shared/types.ts';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { RozzorBrandLockup } from '../components/RozzorBrandMark.tsx';
import { InteractiveOutfitFigure } from '../components/InteractiveOutfitFigure.tsx';

const REMEMBERED_EMAIL_KEY = 'rozzor_remembered_email';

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

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (saved) setEmail(saved);
    } catch {
      // Ignore storage access errors in restricted iframes
    }
  }, []);

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result =
        mode === 'login'
          ? await rozzorApi.login({ email, password })
          : await rozzorApi.register({ fullName, email, password, phone });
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
              {/* LEFT PANE: Production-Ready Masculine Login & Register Form */}
              <div className="flex flex-col justify-between p-6 sm:p-9 lg:col-span-6 lg:p-11">
                {/* Top Header Row: Single R Lockup + Theme Toggle + Register Switch */}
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
                <div className="mx-auto my-8 w-full max-w-md lg:my-10">
                  <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                    ROZZOR Member Access · Open Storefront
                  </p>
                  <h1 className="mt-2 font-display text-3xl font-bold tracking-[0.02em] text-platinum sm:text-[34px]">
                    {mode === 'login' ? 'Login to your account' : 'Create your account'}
                  </h1>
                  <p className="mt-1.5 text-sm text-silver-muted">
                    {mode === 'login'
                      ? 'Enter your details to view saved menswear orders and sizing.'
                      : 'Optional customer profile for faster bespoke & readymade dispatch.'}
                  </p>

                  {/* Mode Switch Tabs */}
                  <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-xl border border-charcoal bg-charcoal-dark/80 p-1">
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
                  <div className="my-5 flex items-center gap-3">
                    <span className="h-px flex-1 bg-charcoal-light" />
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-silver-dim">
                      Continue with Email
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

                  <form onSubmit={handleAuth} className="space-y-4">
                    {mode === 'register' && (
                      <div>
                        <label htmlFor="acc-name" className="block text-xs font-semibold text-silver-light">
                          Full Name
                        </label>
                        <div className="relative mt-1.5">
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
                      <label htmlFor="acc-email" className="block text-xs font-semibold text-silver-light">
                        Email Address
                      </label>
                      <div className="relative mt-1.5">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-dim" />
                        <input
                          id="acc-email"
                          type="email"
                          required
                          autoComplete="email"
                          placeholder="name@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-11 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-10 pr-3.5 text-sm text-platinum placeholder:text-silver-dim/60 focus:border-silver focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="acc-password" className="block text-xs font-semibold text-silver-light">
                        Password
                      </label>
                      <div className="relative mt-1.5">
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
                      <p className="mt-1.5 text-[11px] text-silver-dim">
                        {mode === 'register'
                          ? 'Use at least 8 characters with letters and numbers.'
                          : 'Secured session authentication · Landing storefront stays open.'}
                      </p>
                    </div>

                    {mode === 'register' && (
                      <div>
                        <label htmlFor="acc-phone" className="block text-xs font-semibold text-silver-light">
                          Phone Number (optional)
                        </label>
                        <div className="relative mt-1.5">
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

                    {/* Remember 30 days & Forgot password */}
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

                    {/* Working Inline Password Recovery Helper */}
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

              {/* RIGHT PANE: Interactive Theme-Inverting 3D Character (Black/White Hoodie + Cargo Pants) */}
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
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold text-platinum sm:text-4xl">
              {user.fullName}
            </h1>
            <p className="mt-1 text-sm text-silver-muted">{user.email}</p>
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
                View Order History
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
