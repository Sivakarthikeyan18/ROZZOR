import { ArrowUpRight, Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { RozzorBrandLockup } from './RozzorBrandMark.tsx';
import { isDevEnvironment } from '../lib/env.ts';

export function StoreFooter() {
  const { categories, settings, navigate, storageMode, setContactModalOpen, theme } = useRozzor();

  const emailValue =
    settings?.emailPlaceholder && !settings.emailPlaceholder.startsWith('[')
      ? settings.emailPlaceholder
      : 'robogarmentstvl@gmail.com';
  const phoneValue =
    settings?.phonePlaceholder && !settings.phonePlaceholder.startsWith('[')
      ? settings.phonePlaceholder
      : '+91 98651 09136';

  const isLightPage = theme === 'light';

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
          fill="var(--rozzor-contrast-footer-bg)"
        />
      </svg>

      <footer className="rozzor-contrast-footer relative overflow-hidden">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-24 left-1/2 h-64 w-[76%] -translate-x-1/2 rounded-full blur-3xl ${
            isLightPage ? 'bg-white/10' : 'bg-black/10'
          }`}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-4">
              <div className={isLightPage ? 'text-[#f4f5f7]' : 'text-[#0d0d0f]'}>
                <RozzorBrandLockup invertedContrast onClick={() => navigate('/')} />
              </div>
              <p className="rozzor-contrast-footer-muted max-w-sm text-sm leading-relaxed">
                {settings?.tagline ??
                  'Menswear cloth bolts, tailored shirting, heavyweight hoodies, and utility cargos.'}
              </p>
              <div className="rozzor-contrast-footer-card rozzor-squircle-md inline-flex items-start gap-2.5 p-4 text-xs leading-relaxed">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 opacity-80" />
                <span className="rozzor-contrast-footer-muted">
                  Woven in pure long-staple cotton. Every cloth cut and garment is inspected in-house before dispatch.
                </span>
              </div>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em]">
                Departments
              </h3>
              <ul className="rozzor-contrast-footer-muted mt-4 space-y-2.5 text-sm">
                {categories.map((cat) => (
                  <li key={cat.slug}>
                    <button
                      type="button"
                      onClick={() => navigate(`/catalog?category=${cat.slug}`)}
                      className="text-left transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-4">
              <div className="rozzor-contrast-footer-card rozzor-squircle-md p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.14em]">
                    Showroom &amp; Cloth Desk
                  </h3>
                  <button
                    type="button"
                    onClick={() => setContactModalOpen(true)}
                    className="rozzor-contrast-footer-btn rozzor-squircle-xs inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold transition-transform hover:scale-[1.03] cursor-pointer"
                  >
                    <span>Message</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
                <ul className="mt-4 space-y-3 text-xs leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
                    <span>
                      {settings?.addressPlaceholder && !settings.addressPlaceholder.startsWith('[')
                        ? settings.addressPlaceholder
                        : 'ROBO Garments · Tirunelveli, Tamil Nadu'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 shrink-0 opacity-75" />
                    <a
                      href={`tel:${phoneValue.replace(/[^\d+]/g, '')}`}
                      className="font-mono-tabular hover:underline"
                    >
                      {phoneValue}
                    </a>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 opacity-75" />
                    <a href={`mailto:${emailValue}`} className="font-mono-tabular hover:underline">
                      {emailValue}
                    </a>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 shrink-0 opacity-75" />
                    <span>
                      {settings?.hoursPlaceholder && !settings.hoursPlaceholder.startsWith('[')
                        ? settings.hoursPlaceholder
                        : 'Mon – Sat · 10:00 AM – 8:30 PM IST'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em]">
                Pages &amp; Access
              </h3>
              <ul className="rozzor-contrast-footer-muted mt-4 space-y-2.5 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/catalog')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    Shop
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/cart')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    Cart
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/orders')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    Orders
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/about')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    About
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/faq')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    FAQ
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/account')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    Customer Account
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/rozzor-ai')}
                    className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                  >
                    ROZZOR AI
                  </button>
                </li>
                {isDevEnvironment() && (
                  <li>
                    <button
                      type="button"
                      onClick={() => navigate('/portal-access')}
                      className="transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
                    >
                      Team Portal Sign In (Dev)
                    </button>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="rozzor-contrast-footer-card rozzor-squircle-md mt-10 grid gap-4 p-5 text-xs leading-relaxed md:grid-cols-2 lg:grid-cols-4">
            <p className="rozzor-contrast-footer-muted">{settings?.tradeModeNotice}</p>
            <p className="rozzor-contrast-footer-muted">{settings?.shippingPolicyNotice}</p>
            <p className="rozzor-contrast-footer-muted">{settings?.returnPolicyNotice}</p>
            <p className="rozzor-contrast-footer-muted">{settings?.paymentPolicyNotice}</p>
          </div>

          <div
            className="rozzor-contrast-footer-muted mt-8 flex flex-col items-start justify-between gap-3 pt-6 text-xs sm:flex-row sm:items-center"
            style={{ borderTop: '1px solid var(--rozzor-contrast-footer-border)' }}
          >
            <p>&copy; {new Date().getFullYear()} ROZZOR · ROBO Garments Tirunelveli.</p>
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
