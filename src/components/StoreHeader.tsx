import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronRight, Menu, Moon, Phone, Sun, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { RozzorBrandLockup } from './RozzorBrandMark.tsx';

export function StoreHeader() {
  const {
    navigate,
    pathname,
    cartCount,
    setCartDrawerOpen,
    setContactModalOpen,
    user,
    signOut,
    categories,
    theme,
    toggleTheme,
  } = useRozzor();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [cartBump, setCartBump] = useState(false);
  const prevCartCount = useRef(cartCount);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (cartCount > prevCartCount.current) {
      setCartBump(true);
      const timer = window.setTimeout(() => setCartBump(false), 320);
      prevCartCount.current = cartCount;
      return () => window.clearTimeout(timer);
    }
    prevCartCount.current = cartCount;
  }, [cartCount]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const navItems = [
    { label: 'Home', href: '/' },
    { label: 'Collections', href: '/catalog' },
    { label: 'About', href: '/about' },
    { label: 'FAQ', href: '/faq' },
    { label: 'ROZZOR AI', href: '/rozzor-ai' },
    { label: 'Orders', href: '/orders' },
    { label: 'Account', href: '/account' },
    {
      label: user && user.role !== 'customer' ? 'My Portal' : 'Portals',
      href: user && user.role !== 'customer' ? `/${user.role}` : '/portal-access',
    },
  ];

  const handleNav = (href: string) => {
    setMobileMenuOpen(false);
    navigate(href);
  };

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'border-b border-charcoal bg-jet/92 shadow-[0_8px_28px_-18px_rgba(0,0,0,0.9)] backdrop-blur-md'
            : 'border-b border-charcoal/70 bg-jet/95 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <RozzorBrandLockup onClick={() => handleNav('/')} />

          <nav className="hidden lg:flex items-center gap-4 xl:gap-6" aria-label="Primary navigation">
            {navItems.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : item.href.startsWith('/#')
                    ? false
                    : pathname.startsWith(item.href);
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => handleNav(item.href)}
                  className={`group relative py-1 text-[12.5px] font-medium tracking-[0.02em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-platinum' : 'text-silver-muted hover:text-platinum'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left bg-silver transition-transform duration-200 ${
                      isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setContactModalOpen(true)}
              className="group relative py-1 text-[13px] font-medium tracking-[0.02em] text-silver-muted transition-colors hover:text-platinum whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Contact</span>
              <span
                className="absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left scale-x-0 bg-silver transition-transform duration-200 group-hover:scale-x-100"
                aria-hidden="true"
              />
            </button>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="rozzor-glass-btn inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl shrink-0 cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Invert to light mode' : 'Invert to dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.85} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.85} />
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className={`group inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                cartBump ? 'rozzor-cart-bump rozzor-glass-btn-solid' : 'rozzor-glass-btn'
              }`}
              aria-label={`Open shopping cart with ${cartCount} items`}
            >
              <span className="tabular-nums">
                {cartCount > 0 ? `Bag (${cartCount})` : 'Discover'}
              </span>
              <ArrowUpRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={2}
              />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="rozzor-glass-btn inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl lg:hidden cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-in Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <button
            type="button"
            className="fixed inset-0 bg-jet-deep/75 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close mobile menu backdrop"
          />

          <aside className="rozzor-drawer-in relative z-10 flex h-full w-full max-w-xs flex-col border-l border-charcoal bg-jet shadow-2xl">
            <div className="flex items-center justify-between border-b border-charcoal px-5 py-4">
              <RozzorBrandLockup compact showSubline={false} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-5" aria-label="Mobile menu links">
              <p className="px-3 text-[11px] font-semibold tracking-[0.14em] text-silver uppercase">
                Navigate
              </p>
              <div className="mt-2 flex flex-col gap-1">
                {navItems.map((item) => {
                  const isActive =
                    item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => handleNav(item.href)}
                      className={`rozzor-squircle-sm flex min-h-[44px] items-center justify-between px-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-silver text-jet'
                          : 'text-silver-light hover:bg-charcoal'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="h-4 w-4 opacity-60" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleNav('/wishlist')}
                  className={`rozzor-squircle-sm flex min-h-[44px] items-center justify-between px-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                    pathname.startsWith('/wishlist')
                      ? 'bg-silver text-jet'
                      : 'text-silver-light hover:bg-charcoal'
                  }`}
                >
                  <span>Wishlist</span>
                  <ChevronRight className="h-4 w-4 opacity-60" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setContactModalOpen(true);
                  }}
                  className="rozzor-squircle-sm flex min-h-[44px] items-center justify-between px-3 text-left text-sm font-medium text-silver-light hover:bg-charcoal cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-silver" />
                    <span>Contact Desk</span>
                  </span>
                  <ChevronRight className="h-4 w-4 opacity-60" />
                </button>
              </div>

              {categories.length > 0 && (
                <div className="mt-7 border-t border-charcoal pt-5">
                  <p className="px-3 text-[11px] font-semibold tracking-[0.1em] text-silver uppercase">
                    Categories
                  </p>
                  <div className="mt-2 flex flex-col gap-1">
                    {categories.map((cat) => (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => handleNav(`/catalog?category=${cat.slug}`)}
                        className="flex min-h-[44px] items-center justify-between rounded-xl px-3 text-left text-sm text-silver-bright hover:bg-charcoal cursor-pointer"
                      >
                        <span className="truncate">{cat.name}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-45" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </nav>

            <div className="space-y-3 border-t border-charcoal bg-charcoal-dark p-4">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full min-h-[42px] items-center justify-between rounded-xl border border-charcoal-light bg-jet px-3.5 text-xs font-medium text-silver-light transition-colors hover:bg-charcoal cursor-pointer"
              >
                <span>{theme === 'dark' ? 'Light Palette Mode' : 'Dark Palette Mode'}</span>
                {theme === 'dark' ? <Sun className="h-4 w-4 text-silver" /> : <Moon className="h-4 w-4 text-silver" />}
              </button>
              {user ? (
                <div className="space-y-2.5">
                  <p className="truncate px-1 text-xs text-silver-muted">
                    Signed in as <strong className="text-platinum">{user.fullName}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOut();
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-charcoal-light bg-charcoal px-4 text-sm font-medium text-silver-light hover:bg-charcoal-light cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('/account')}
                  className="w-full min-h-[44px] rounded-xl bg-silver px-4 text-sm font-semibold text-jet hover:bg-platinum cursor-pointer"
                >
                  Sign In / Account
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
