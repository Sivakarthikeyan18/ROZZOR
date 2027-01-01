import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { ROLE_LABELS, type PortalRole } from '../shared/types.ts';

interface PortalGuardProps {
  allowedRoles: PortalRole[];
  portalLabel: string;
  children: ReactNode;
}

export function PortalGuard({ allowedRoles, portalLabel, children }: PortalGuardProps) {
  const { user, navigate } = useRozzor();

  if (!user || !allowedRoles.includes(user.role)) {
    const requiredText = allowedRoles.map((r) => ROLE_LABELS[r]).join(' or ');
    return (
      <main className="flex min-h-screen items-center justify-center bg-jet px-4 py-12">
        <div className="rozzor-glass-surface w-full max-w-lg rounded-2xl p-8 text-center sm:p-10">
          <ShieldAlert className="mx-auto h-10 w-10 text-silver" strokeWidth={1.75} />
          <h1 className="mt-4 font-display text-2xl font-semibold text-platinum">
            Access restricted
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-silver-muted">
            The <span className="font-semibold text-platinum">{portalLabel}</span> requires verified{' '}
            <span className="font-semibold text-platinum">{requiredText}</span> access.
            {user
              ? ` You are currently signed in as ${ROLE_LABELS[user.role]}.`
              : ' Please sign in with an authorized account.'}
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/portal-access')}
              className="rozzor-glass-btn-solid rounded-lg px-5 py-2.5 text-sm font-medium cursor-pointer"
            >
              Portal Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rozzor-glass-btn rounded-lg px-5 py-2.5 text-sm font-medium cursor-pointer"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
