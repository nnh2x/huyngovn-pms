import { Outlet } from "react-router-dom";
import { PageContainer } from "../components/layout/PageContainer";
import "./workspace.css";

export function SupplierWorkspaceLayout() {
  return (
    <div className="workspace-canvas">
      <PageContainer>
        <div className="workspace-canvas__body">
          <Outlet />
        </div>
      </PageContainer>
    </div>
  );
}
