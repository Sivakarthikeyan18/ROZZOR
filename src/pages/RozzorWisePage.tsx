import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BellRing,
  ClipboardCheck,
  Command,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Receipt,
  ScanBarcode,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Sun,
  Tags,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { RozzorShirtCrest } from '../components/RozzorBrandMark.tsx';
import { useRozzorWise } from '../rozzorwise/store.ts';
import {
  RW_ROLE_ALLOWED_TABS,
  RW_ROLE_LABELS,
  type RwTabId,
} from '../rozzorwise/types.ts';
import { stockStatus } from '../rozzorwise/utils.ts';
import { DashboardView, ReportsView } from '../rozzorwise/components/OverviewAndReports.tsx';
import { PosView } from '../rozzorwise/components/PosView.tsx';
import {
  AlertsView,
  CategoriesView,
  ProductsView,
  StockControlView,
  SuppliersView,
} from '../rozzorwise/components/CatalogInventoryView.tsx';
import { PurchasesView, SalesView } from '../rozzorwise/components/PurchasesSalesView.tsx';
import { OperationsView } from '../rozzorwise/components/OperationsView.tsx';
import { DocumentIntakeView, InsightsView } from '../rozzorwise/components/InsightsAndIntakeView.tsx';
import { SettingsBackupView } from '../rozzorwise/components/SettingsBackupView.tsx';

const NAV_ITEMS: { id: RwTabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'POS Billing', icon: ScanBarcode },
  { id: 'products', label: 'Products & SKUs', icon: Package },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'suppliers', label: 'Suppliers & Mills', icon: Truck },
  { id: 'stock', label: 'Stock Ledger', icon: Warehouse },
  { id: 'alerts', label: 'Low Stock Alerts', icon: BellRing },
  { id: 'purchases', label: 'Purchases', icon: ShoppingCart },
  { id: 'sales', label: 'Sales Invoices', icon: Receipt },
  { id: 'operations', label: 'Operations Centre', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'insights', label: 'Insights', icon: Sparkles },
  { id: 'intake', label: 'Invoice Intake', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings & Backup', icon: Settings },
];

export function RozzorWisePage() {
  const { user, navigate, showToast, theme, toggleTheme, products: storefrontProducts } = useRozzor();
  const rw = useRozzorWise();

  const staffPermissionsKey = user?.staffPermissions?.join(',') ?? '';
  const setRwRole = rw.setRole;

  // Synchronize ROZZORWise role with authenticated CEO / Manager / Staff (billing, restocking, online_ops)
  useEffect(() => {
    if (!user) return;
    if (user.role === 'ceo') {
      setRwRole('owner');
    } else if (user.role === 'manager') {
      setRwRole('manager');
    } else if (user.role === 'staff') {
      if (user.staffPermissions.includes('billing') && !user.staffPermissions.includes('restocking')) {
        setRwRole('billing');
      } else if (user.staffPermissions.includes('restocking') && !user.staffPermissions.includes('billing')) {
        setRwRole('restocking');
      } else if (user.staffPermissions.includes('billing')) {
        setRwRole('billing');
      } else if (user.staffPermissions.includes('restocking')) {
        setRwRole('restocking');
      }
    }
  }, [user, staffPermissionsKey, setRwRole]);

  const allowedTabs = RW_ROLE_ALLOWED_TABS[rw.role];
  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => allowedTabs.includes(item.id)),
    [allowedTabs]
  );

  const [activeTab, setActiveTab] = useState<RwTabId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readAlertIds, setReadAlertIds] = useState<string[]>([]);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  // Keep active tab valid when switching workspace role
  useEffect(() => {
    if (!allowedTabs.includes(activeTab)) {
      setActiveTab('dashboard');
    }
  }, [activeTab, allowedTabs]);

  // Ctrl+K / Cmd+K Command Palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const lowStockAlerts = useMemo(
    () => rw.state.products.filter((p) => stockStatus(p.quantity, p.minStock) !== 'healthy'),
    [rw.state.products]
  );
  const unreadAlerts = lowStockAlerts.filter((p) => !readAlertIds.includes(p.id));

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const cmdMatches = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    return visibleNav.filter((n) => !q || n.label.toLowerCase().includes(q));
  }, [visibleNav, cmdQuery]);

  const handleSelectTab = (id: RwTabId) => {
    setActiveTab(id);
    setSidebarOpen(false);
    setCmdOpen(false);
    setCmdQuery('');
  };

  return (
    <div className="flex min-h-screen bg-jet text-silver-light">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-[#070707]/75 lg:hidden cursor-pointer"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close ROZZORWise menu"
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-charcoal bg-jet-deep transition-transform duration-200 lg:static lg:translate-x-0 print:hidden ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-charcoal px-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 cursor-pointer"
            aria-label="ROZZOR Storefront"
          >
            <span className="rozzor-glass-btn inline-flex h-8 w-8 items-center justify-center rounded-[5px]">
              <RozzorShirtCrest size={18} className="text-platinum" />
            </span>
            <span className="flex items-baseline gap-0.5">
              <span className="rozzor-silver-text font-display text-lg font-bold tracking-[0.12em]">
                ROZZOR
              </span>
              <span className="font-sans text-xs font-semibold tracking-tight text-silver">
                Wise
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-silver-muted hover:bg-charcoal lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-charcoal px-5 py-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-silver-dim">
            Workspace View
          </p>
          <p className="mt-0.5 text-sm font-semibold text-platinum">
            {RW_ROLE_LABELS[rw.role]}
          </p>
          <p className="truncate text-[11px] text-silver-muted">{rw.state.settings.shopName}</p>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="ROZZORWise modules">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-silver text-jet font-semibold'
                    : 'text-silver-soft hover:bg-charcoal hover:text-platinum'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'alerts' && lowStockAlerts.length > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      active ? 'bg-jet text-silver-light' : 'bg-charcoal-light text-platinum'
                    }`}
                  >
                    {lowStockAlerts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-charcoal p-3">
          {user && user.role !== 'customer' && (
            <button
              type="button"
              onClick={() => navigate(`/${user.role}`)}
              className="rozzor-glass-btn flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>My {user.role.toUpperCase()} Portal</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rozzor-glass-btn flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Storefront</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-charcoal bg-jet/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-charcoal-light text-silver-light lg:hidden cursor-pointer"
              aria-label="Open ROZZORWise menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[11px] text-silver-dim">ROZZORWise / {currentNav.label}</p>
              <h1 className="truncate text-sm font-semibold text-platinum sm:text-base">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="rozzor-glass-btn hidden items-center gap-2 rounded-xl px-3 py-1.5 text-xs sm:inline-flex cursor-pointer"
              aria-label="Open quick jump command palette"
            >
              <Command className="h-3.5 w-3.5" />
              <span>Jump</span>
              <kbd className="rounded border border-charcoal-edge px-1 font-mono text-[10px]">Ctrl K</kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="rozzor-glass-btn relative inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" strokeWidth={1.8} />
                {unreadAlerts.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-silver px-1 font-mono text-[9px] font-bold text-jet">
                    {unreadAlerts.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="rozzor-glass-surface absolute right-0 mt-2 w-80 rounded-2xl p-4">
                  <div className="flex items-center justify-between border-b border-charcoal pb-2">
                    <span className="text-xs font-semibold text-platinum">Stock Notifications</span>
                    <button
                      type="button"
                      onClick={() => setReadAlertIds(lowStockAlerts.map((p) => p.id))}
                      className="text-[11px] text-silver hover:text-platinum cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                    {lowStockAlerts.length === 0 ? (
                      <p className="py-4 text-center text-xs text-silver-dim">All SKUs healthy.</p>
                    ) : (
                      lowStockAlerts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            handleSelectTab('alerts');
                          }}
                          className="flex w-full items-center justify-between rounded-xl bg-jet px-3 py-2 text-left text-xs hover:bg-charcoal cursor-pointer"
                        >
                          <span className="truncate font-medium text-platinum">{p.name}</span>
                          <span className="ml-2 shrink-0 font-mono text-[10px] text-silver-muted">
                            {p.quantity <= 0 ? 'OUT' : `${p.quantity}/${p.minStock}`}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="rozzor-glass-btn inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Invert to light mode' : 'Invert to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" strokeWidth={1.85} /> : <Moon className="h-4 w-4" strokeWidth={1.85} />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="rozzor-glass-btn hidden items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium md:inline-flex whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Storefront</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeTab === 'dashboard' && <DashboardView rw={rw} onNavigateTab={handleSelectTab} />}
          {activeTab === 'pos' && <PosView rw={rw} onToast={showToast} />}
          {activeTab === 'products' && (
            <ProductsView rw={rw} storefrontProducts={storefrontProducts} onToast={showToast} />
          )}
          {activeTab === 'categories' && <CategoriesView rw={rw} onToast={showToast} />}
          {activeTab === 'suppliers' && <SuppliersView rw={rw} onToast={showToast} />}
          {activeTab === 'stock' && <StockControlView rw={rw} onToast={showToast} />}
          {activeTab === 'alerts' && (
            <AlertsView rw={rw} onGoPurchases={() => handleSelectTab('purchases')} />
          )}
          {activeTab === 'purchases' && <PurchasesView rw={rw} onToast={showToast} />}
          {activeTab === 'sales' && <SalesView rw={rw} />}
          {activeTab === 'operations' && <OperationsView rw={rw} onToast={showToast} />}
          {activeTab === 'reports' && <ReportsView rw={rw} />}
          {activeTab === 'insights' && <InsightsView rw={rw} />}
          {activeTab === 'intake' && <DocumentIntakeView rw={rw} onToast={showToast} />}
          {activeTab === 'settings' && <SettingsBackupView rw={rw} onToast={showToast} />}
        </main>
      </div>

      {/* Ctrl+K Command Palette */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20" role="dialog" aria-modal="true" aria-label="Quick command palette">
          <button type="button" className="fixed inset-0 bg-[#070707]/75 backdrop-blur-sm cursor-pointer" onClick={() => setCmdOpen(false)} aria-label="Close command palette" />
          <div className="rozzor-modal-in relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-charcoal-light bg-charcoal-dark shadow-editorial">
            <div className="flex items-center gap-2 border-b border-charcoal px-4 py-3">
              <Search className="h-4 w-4 text-silver-dim" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to module..."
                className="w-full bg-transparent text-sm text-platinum placeholder:text-silver-dim focus:outline-none"
              />
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {cmdMatches.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-silver-light hover:bg-silver hover:text-jet cursor-pointer"
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
