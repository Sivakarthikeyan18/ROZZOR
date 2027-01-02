import { useState, type ReactNode } from 'react';
import { ArrowLeft, Layers, LogOut, Menu, Moon, Sparkles, Sun, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { ROLE_LABELS } from '../shared/types.ts';
import type { AiPortalScope } from '../shared/aiTypes.ts';
import { RozzorAssistantDrawer } from './RozzorAssistant.tsx';
import { RozzorBrandLockup } from './RozzorBrandMark.tsx';
import { NotificationBell } from './NotificationBell.tsx';

export interface PortalNavItem {
  id: string;
  label: string;
}

interface PortalShellProps {
  portalTitle: string;
  subtitle: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function PortalShell({
  portalTitle,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  headerAction,
  children,
}: PortalShellProps) {
  const { user, signOut, navigate, theme, toggleTheme } = useRozzor();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const portalScope: AiPortalScope =
    user?.role === 'ceo' || user?.role === 'manager' || user?.role === 'staff'
      ? user.role
      : 'staff';

  const activeLabel = navItems.find((n) => n.id === activeTab)?.label ?? portalTitle;

  return (
    <div className="flex min-h-screen bg-jet text-silver-light">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-jet-deep/75 lg:hidden cursor-pointer"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close portal menu"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-charcoal bg-jet-deep text-silver-light transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-charcoal px-4">
          <RozzorBrandLockup compact showSubline={false} onClick={() => navigate('/')} />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-silver-muted hover:bg-charcoal lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-charcoal px-5 py-4">
          <p className="text-xs font-medium text-silver">{portalTitle}</p>
          <p className="mt-1 truncate text-sm font-medium text-platinum">{user?.fullName}</p>
          <p className="truncate text-xs text-silver-dim">
            {user ? ROLE_LABELS[user.role] : ''}
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label={`${portalTitle} navigation`}>
          {navItems.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-silver text-jet'
                    : 'text-silver-soft hover:bg-charcoal hover:text-platinum'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-charcoal p-3">
          <button
            type="button"
            onClick={() => navigate('/rozzorwise')}
            className="rozzor-glass-btn flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <Layers className="h-4 w-4" />
            <span>Open ROZZORWise</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rozzor-glass-btn flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Storefront</span>
          </button>
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium text-silver-soft hover:bg-charcoal hover:text-platinum cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-charcoal bg-jet/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-charcoal-light text-silver-light lg:hidden cursor-pointer"
              aria-label="Open portal menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-silver-muted">{portalTitle} / {activeLabel}</p>
              <h1 className="truncate text-base font-semibold text-platinum">{subtitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/rozzorwise')}
              className="rozzor-glass-btn-solid inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
              aria-label="Open ROZZORWise Business Suite"
            >
              <Layers className="h-3.5 w-3.5" strokeWidth={2} />
              <span>ROZZORWise</span>
            </button>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="rozzor-glass-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
              aria-label="Open ROZZOR AI Assistant"
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />
              <span className="hidden sm:inline">ROZZOR AI</span>
            </button>
            {(user?.role === 'manager' || user?.role === 'ceo') && <NotificationBell />}
            <button
              type="button"
              onClick={toggleTheme}
              className="rozzor-glass-btn inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl shrink-0 cursor-pointer"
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
              onClick={() => navigate('/')}
              className="rozzor-glass-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Storefront</span>
            </button>
            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <RozzorAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        scope={portalScope}
      />
    </div>
  );
}
