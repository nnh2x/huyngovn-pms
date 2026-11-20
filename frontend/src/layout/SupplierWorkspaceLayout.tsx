import { Outlet } from 'react-router-dom';
import { WorkspaceUtilityBar } from '../components/workspace/WorkspaceUtilityBar';
import './workspace.css';

export function SupplierWorkspaceLayout() {
  return (
    <div className="workspace-canvas">
      <WorkspaceUtilityBar portalLabel="Procura / Supplier portal" />
      <div className="workspace-canvas__body">
        <Outlet />
      </div>
    </div>
  );
}