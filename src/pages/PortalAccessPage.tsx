import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import type { PortalRole, StaffPermission } from '../shared/types.ts';
import { RozzorBrandLockup } from '../components/RozzorBrandMark.tsx';

export function PortalAccessPage() {
  const { setSession, navigate, showToast, theme, toggleTheme } = useRozzor();

  const [ceoSetupRequired, setCeoSetupRequired] = useState(false);
  const [previewAuthAllowed, setPreviewAuthAllowed] = useState(false);
  const [tab, setTab] = useState<'signin' | 'ceo_setup'>('signin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ceoName, setCeoName] = useState('');
  const [ceoEmail, setCeoEmail] = useState('');
  const [ceoPassword, setCeoPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    rozzorApi
      .getBootstrapStatus()
      .then((res) => {
        setCeoSetupRequired(res.ceoSetupRequired);
        setPreviewAuthAllowed(res.previewAuthAllowed);
      })
      .catch(() => {
        // Leave defaults closed on error
      });
  }, []);

  const routeByRole = (role: PortalRole) => {
    if (role === 'ceo') navigate('/ceo');
    else if (role === 'manager') navigate('/manager');
    else if (role === 'staff') navigate('/staff');
    else navigate('/account');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await rozzorApi.login({ email, password });
      setSession(result.token, result.user);
      showToast(`Signed in to ${result.user.role.toUpperCase()} access.`, 'success');
      routeByRole(result.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimCeo = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await rozzorApi.claimCeo({
        fullName: ceoName,
        email: ceoEmail,
        password: ceoPassword,
      });
      setSession(result.token, result.user);
      setCeoSetupRequired(false);
      showToast('CEO account configured and signed in.', 'success');
      navigate('/ceo');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not configure CEO account.');
    } finally {
      setBusy(false);
    }
  };

  const enterPreviewPortal = async (role: PortalRole, staffPermissions?: StaffPermission[]) => {
    setError(null);
    setBusy(true);
    try {
      const result = await rozzorApi.createPreviewSession({ role, staffPermissions });
      setSession(result.token, result.user);
      showToast(`Entered ${result.user.fullName}.`, 'info');
      routeByRole(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview sign-in unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-jet px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <RozzorBrandLockup compact showSubline={false} onClick={() => navigate('/')} />
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted hover:text-platinum cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Storefront</span>
            </button>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="rozzor-glass-btn inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Standard Login / First-run CEO setup */}
          <section className="rozzor-glass-surface rounded-2xl p-7 sm:p-8 lg:col-span-7">
            <p className="text-xs font-medium text-silver">ROZZOR Role-Based Access</p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-platinum">
              Portal Sign In
            </h1>
            <p className="mt-2 text-sm text-silver-muted">
              Separate dashboards and permissions govern CEO, Manager, Staff, and Customer portals.
            </p>

            {ceoSetupRequired && (
              <div className="mt-5 flex rounded-lg border border-charcoal bg-jet p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signin');
                    setError(null);
                  }}
                  className={`flex-1 rounded-md py-2 text-xs font-medium cursor-pointer ${
                    tab === 'signin' ? 'bg-silver text-jet' : 'text-silver-muted hover:text-platinum'
                  }`}
                >
                  Existing Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('ceo_setup');
                    setError(null);
                  }}
                  className={`flex-1 rounded-md py-2 text-xs font-medium cursor-pointer ${
                    tab === 'ceo_setup' ? 'bg-silver text-jet' : 'text-silver-muted hover:text-platinum'
                  }`}
                >
                  First-Run CEO Setup
                </button>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-lg border border-silver/40 bg-charcoal px-3 py-2 text-xs text-platinum">
                {error}
              </div>
            )}

            {tab === 'signin' ? (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="portal-email" className="block text-xs font-medium text-silver-light">
                    Email address
                  </label>
                  <input
                    id="portal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-charcoal-light bg-jet px-3.5 text-sm text-platinum focus:border-silver focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="portal-pass" className="block text-xs font-medium text-silver-light">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="portal-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 w-full rounded-xl border border-charcoal-light bg-jet pl-3.5 pr-11 text-sm text-platinum focus:border-silver focus:outline-none"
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
                <button
                  type="submit"
                  disabled={busy}
                  className="rozzor-glass-btn-solid w-full rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Verifying...' : 'Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleClaimCeo} className="mt-6 space-y-4">
                <p className="text-xs leading-relaxed text-silver-muted">
                  No CEO account is registered yet in this preview instance. Create the primary Super Admin account to manage products, banners, managers, and staff permissions.
                </p>
                <div>
                  <label htmlFor="ceo-name" className="block text-xs font-medium text-silver-light">
                    CEO Full name
                  </label>
                  <input
                    id="ceo-name"
                    type="text"
                    required
                    value={ceoName}
                    onChange={(e) => setCeoName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ceo-email" className="block text-xs font-medium text-silver-light">
                    Email address
                  </label>
                  <input
                    id="ceo-email"
                    type="email"
                    required
                    value={ceoEmail}
                    onChange={(e) => setCeoEmail(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ceo-pass" className="block text-xs font-medium text-silver-light">
                    Password (minimum 8 characters)
                  </label>
                  <input
                    id="ceo-pass"
                    type="password"
                    required
                    minLength={8}
                    value={ceoPassword}
                    onChange={(e) => setCeoPassword(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rozzor-glass-btn-solid w-full rounded-lg px-5 py-3 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Creating account...' : 'Claim CEO Account'}
                </button>
              </form>
            )}
          </section>

          {/* Controlled Preview Portal Selector (only active before Supabase env connects) */}
          <section className="rozzor-glass-surface rounded-2xl p-7 lg:col-span-5">
            <h2 className="font-display text-xl font-semibold text-platinum">
              Preview Workspaces
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-silver-muted">
              {previewAuthAllowed
                ? 'Active only in initial preview mode before your dedicated ROZZOR Supabase project is connected. Requests a verified server session for testing role separation.'
                : 'Preview sessions are disabled because production auth configuration is active.'}
            </p>

            {previewAuthAllowed && (
              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void enterPreviewPortal('ceo')}
                  className="rozzor-glass-btn-solid w-full rounded-lg px-4 py-2.5 text-left text-sm font-semibold cursor-pointer"
                >
                  CEO / Super Admin Portal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void enterPreviewPortal('manager')}
                  className="rozzor-glass-btn w-full rounded-lg px-4 py-2.5 text-left text-sm font-medium cursor-pointer"
                >
                  Manager Portal (Online + Shops)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void enterPreviewPortal('staff', ['online_ops'])}
                  className="rozzor-glass-btn w-full rounded-lg px-4 py-2.5 text-left text-sm font-medium cursor-pointer"
                >
                  Staff Portal · Online Ops
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void enterPreviewPortal('staff', ['billing'])}
                  className="rozzor-glass-btn w-full rounded-lg px-4 py-2.5 text-left text-sm font-medium cursor-pointer"
                >
                  Staff Portal · Billing
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void enterPreviewPortal('staff', ['restocking'])}
                  className="rozzor-glass-btn w-full rounded-lg px-4 py-2.5 text-left text-sm font-medium cursor-pointer"
                >
                  Staff Portal · Restocking
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void enterPreviewPortal('staff', ['online_ops', 'billing', 'restocking'])}
                  className="rozzor-glass-btn w-full rounded-lg px-4 py-2.5 text-left text-sm font-medium cursor-pointer"
                >
                  Staff Portal · All Permissions
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
