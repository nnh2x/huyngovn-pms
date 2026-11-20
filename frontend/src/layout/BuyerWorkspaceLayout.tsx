import { Outlet } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer';
import { WorkspaceUtilityBar } from '../components/workspace/WorkspaceUtilityBar';
import './workspace.css';

export function BuyerWorkspaceLayout() {
  return (
    <div className="workspace-canvas">
      <WorkspaceUtilityBar portalLabel="Procura / Buyer portal" />
      <PageContainer>
        <div className="workspace-canvas__body">
          <Outlet />
        </div>
      </PageContainer>
    </div>
  );
}