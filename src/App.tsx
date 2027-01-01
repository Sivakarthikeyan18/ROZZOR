import { X } from 'lucide-react';
import { RozzorProvider, useRozzor } from './context/RozzorContext.tsx';
import { StoreHeader } from './components/StoreHeader.tsx';
import { StoreFooter } from './components/StoreFooter.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { QuickViewModal } from './components/QuickViewModal.tsx';
import { PortalGuard } from './components/PortalGuard.tsx';
import { RozzorAssistantLauncher } from './components/RozzorAssistant.tsx';
import { ContactPopupModal } from './components/ContactPopupModal.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { CatalogPage } from './pages/CatalogPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { WishlistPage } from './pages/WishlistPage.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { PortalAccessPage } from './pages/PortalAccessPage.tsx';
import { CeoPortalPage } from './pages/CeoPortalPage.tsx';
import { ManagerPortalPage } from './pages/ManagerPortalPage.tsx';
import { StaffPortalPage } from './pages/StaffPortalPage.tsx';
import { RozzorWisePage } from './pages/RozzorWisePage.tsx';
import { RozzorAiPage } from './pages/RozzorAiPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { FaqPage } from './pages/FaqPage.tsx';

function ToastBanner() {
  const { toast, dismissToast } = useRozzor();
  if (!toast) return null;

  const toneClass =
    toast.tone === 'error'
      ? 'bg-charcoal border-silver/50 text-platinum'
      : toast.tone === 'success'
      ? 'bg-silver border-platinum/40 text-jet'
      : 'bg-charcoal-mid border-charcoal-light text-silver-light';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rozzor-modal-in rozzor-squircle-md fixed bottom-20 right-5 z-50 flex max-w-sm items-center gap-3 border px-4 py-3 text-sm font-medium shadow-[0_18px_40px_-14px_rgba(0,0,0,0.75)] backdrop-blur-md ${toneClass}`}
    >
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={dismissToast}
        className="rounded p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function RozzorRouter() {
  const { pathname, navigate } = useRozzor();
  const normalized = pathname.replace(/\/+$/, '') || '/';

  // Separate Portal Routes (protected by strict role guards)
  if (normalized === '/portal-access') {
    return (
      <>
        <PortalAccessPage />
        <ToastBanner />
      </>
    );
  }

  if (normalized === '/ceo' || normalized.startsWith('/ceo/')) {
    return (
      <>
        <PortalGuard allowedRoles={['ceo']} portalLabel="CEO / Super Admin Portal">
          <CeoPortalPage />
        </PortalGuard>
        <ToastBanner />
      </>
    );
  }

  if (normalized === '/manager' || normalized.startsWith('/manager/')) {
    return (
      <>
        <PortalGuard allowedRoles={['manager', 'ceo']} portalLabel="Manager Portal">
          <ManagerPortalPage />
        </PortalGuard>
        <ToastBanner />
      </>
    );
  }

  if (normalized === '/staff' || normalized.startsWith('/staff/')) {
    return (
      <>
        <PortalGuard allowedRoles={['staff', 'manager', 'ceo']} portalLabel="Staff Portal">
          <StaffPortalPage />
        </PortalGuard>
        <ToastBanner />
      </>
    );
  }

  if (normalized === '/rozzorwise' || normalized.startsWith('/rozzorwise/')) {
    return (
      <>
        <PortalGuard allowedRoles={['ceo', 'manager', 'staff']} portalLabel="ROZZORWise Business Suite">
          <RozzorWisePage />
        </PortalGuard>
        <ToastBanner />
      </>
    );
  }

  if (normalized === '/rozzor-ai' || normalized.startsWith('/rozzor-ai/')) {
    return (
      <>
        <RozzorAiPage />
        <ToastBanner />
      </>
    );
  }

  // Customer Storefront Routes
  let page = <HomePage />;
  if (normalized === '/catalog') {
    page = <CatalogPage />;
  } else if (normalized === '/about') {
    page = <AboutPage />;
  } else if (normalized === '/faq') {
    page = <FaqPage />;
  } else if (normalized.startsWith('/product/')) {
    const slug = normalized.slice('/product/'.length);
    page = <ProductDetailPage slug={slug} />;
  } else if (normalized === '/cart') {
    page = <CartPage />;
  } else if (normalized === '/wishlist') {
    page = <WishlistPage />;
  } else if (normalized === '/account') {
    page = <AccountPage />;
  } else if (normalized === '/orders') {
    page = <OrdersPage />;
  } else if (normalized !== '/') {
    page = (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-platinum">Page not found</h1>
        <p className="mt-2 text-sm text-silver-muted">
          The requested ROZZOR page does not exist.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rozzor-glass-btn-solid rozzor-squircle-sm mt-6 px-5 py-2.5 text-sm font-semibold cursor-pointer"
        >
          Return Home
        </button>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-jet text-silver-light">
      <StoreHeader />
      <div key={normalized} className="rozzor-page-enter flex-1">
        {page}
      </div>
      <StoreFooter />
      <CartDrawer />
      <QuickViewModal />
      <ContactPopupModal />
      <RozzorAssistantLauncher scope="storefront" />
      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <RozzorProvider>
      <RozzorRouter />
    </RozzorProvider>
  );
}
