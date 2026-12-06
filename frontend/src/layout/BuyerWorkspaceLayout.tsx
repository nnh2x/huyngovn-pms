import { Outlet } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer';
import { WorkspaceUtilityBar } from '../components/workspace/WorkspaceUtilityBar';
import { useI18n } from '../i18n/LocaleProvider';
import './workspace.css';

export function BuyerWorkspaceLayout() {
  const { t } = useI18n();
  return (
    <div className="workspace-canvas">
      <WorkspaceUtilityBar portalLabel={t('shell.buyerPortal')} />
      <PageContainer>
        <div className="workspace-canvas__body">
          <Outlet />
        </div>
      </PageContainer>
    </div>
  );
}