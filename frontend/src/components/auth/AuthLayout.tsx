import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/LocaleProvider';
import { PortalRole } from '../../types/enums';
import { AuthBrandPanel } from './AuthBrandPanel';
import { AuthLanguageSwitcher } from './AuthLanguageSwitcher';
import './auth.css';

/**
 * Shared authentication shell for every auth screen (buyer and supplier,
 * sign-in and registration): a centered card holding the branding panel
 * and the form column. The page scrolls on short viewports; the card
 * never clips its top because `.auth-shell` centers via auto margins.
 */
export function AuthLayout({
  portal,
  brandPath,
  children,
}: {
  portal: PortalRole;
  brandPath?: string;
  children: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className={`auth-page auth-page--${portal}`}>
      <div className="auth-shell">
        <AuthBrandPanel portal={portal} brandPath={brandPath} />
        <main className="auth-main">
          <div className="auth-topbar">
            <span className="auth-mobile-brand" aria-hidden="true">
              <span className="auth-brand-mark auth-brand-mark--mobile">P</span>
              <span>{t('login.brand')}</span>
            </span>
            <AuthLanguageSwitcher />
          </div>
          <div className="auth-center">{children}</div>
        </main>
      </div>
    </div>
  );
}
