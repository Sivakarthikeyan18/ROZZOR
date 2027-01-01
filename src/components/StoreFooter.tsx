import { Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { AmbientBackdrop } from './AmbientBackdrop.tsx';

export function StoreFooter() {
  const { categories, settings, navigate, storageMode } = useRozzor();

  return (
    <div className="relative mt-24">
      <svg
        viewBox="0 0 1440 84"
        fill="none"
        preserveAspectRatio="none"
        className="block h-12 w-full sm:h-16 lg:h-20"
        aria-hidden="true"
      >
        <path
          d="M0,48 C360,96 1080,0 1440,48 L1440,84 L0,84 Z"
          fill="var(--color-jet-deep)"
        />
      </svg>

      <footer className="relative overflow-hidden bg-jet-deep text-silver-light">
        <AmbientBackdrop variant="navy" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-4">
              <p className="font-display text-3xl font-bold tracking-[0.06em] text-platinum">
                <span className="rozzor-silver-text">{settings?.businessName ?? 'ROZZOR'}</span>
                <span className="text-silver">.</span>
              </p>
              <p className="max-w-sm text-sm leading-relaxed text-silver-muted">
                {settings?.tagline ?? 'Textile trading, retail and fabric distribution.'}
              </p>
              <div className="rozzor-glass-surface inline-flex items-start gap-2.5 rounded-2xl p-4 text-xs leading-relaxed text-silver">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-silver" />
                <span>
                  Placeholder storefront data pending ROZZOR business confirmation. Unapproved offers are never publicly advertised.
                </span>
              </div>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-platinum">
                Confirmed Categories
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-silver-muted">
                {categories.map((cat) => (
                  <li key={cat.slug}>
                    <button
                      type="button"
                      onClick={() => navigate(`/catalog?category=${cat.slug}`)}
                      className="text-left transition-colors hover:text-platinum cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-4">
              <div className="rozzor-glass-surface rounded-2xl p-5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-platinum">
                  Contact & Store Info (Configurable)
                </h3>
                <ul className="mt-4 space-y-3 text-xs leading-relaxed text-silver-bright">
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-silver" />
                    <span>{settings?.addressPlaceholder ?? '[Business address pending confirmation]'}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 shrink-0 text-silver" />
                    <span>{settings?.phonePlaceholder ?? '[Business phone pending confirmation]'}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-silver" />
                    <span>{settings?.emailPlaceholder ?? '[Business email pending confirmation]'}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 shrink-0 text-silver" />
                    <span>{settings?.hoursPlaceholder ?? '[Operating hours pending confirmation]'}</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-platinum">
                Portals & Account
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-silver-muted">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/catalog')}
                    className="transition-colors hover:text-platinum cursor-pointer"
                  >
                    Full Catalogue
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/orders')}
                    className="transition-colors hover:text-platinum cursor-pointer"
                  >
                    Order Tracking
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/account')}
                    className="transition-colors hover:text-platinum cursor-pointer"
                  >
                    Customer Account
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/rozzor-ai')}
                    className="transition-colors hover:text-platinum cursor-pointer"
                  >
                    ROZZOR AI
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/portal-access')}
                    className="transition-colors hover:text-platinum cursor-pointer"
                  >
                    Team Portal Sign In
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="rozzor-glass-surface mt-10 grid gap-4 rounded-2xl p-5 text-xs leading-relaxed text-silver-muted md:grid-cols-2 lg:grid-cols-4">
            <p>{settings?.tradeModeNotice}</p>
            <p>{settings?.shippingPolicyNotice}</p>
            <p>{settings?.returnPolicyNotice}</p>
            <p>{settings?.paymentPolicyNotice}</p>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-charcoal pt-6 text-xs text-silver-muted sm:flex-row sm:items-center">
            <p>&copy; {new Date().getFullYear()} ROZZOR. All rights reserved.</p>
            <p>
              {storageMode === 'supabase'
                ? 'Connected to dedicated ROZZOR Supabase project'
                : 'Preview mode — connect independent ROZZOR Supabase project for persistent storage'}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
