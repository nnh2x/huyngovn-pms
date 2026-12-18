import { Card, Empty, Space } from "antd";
import { ApprovalProgress } from "../../ApprovalProgress";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { PurchaseRequisitionWorkspace } from "../../../types/purchase-requisition";

/**
 * Approval tab: the original PR approval and the cancellation
 * approval are separate workflows and are never merged into one
 * timeline. Each renders its own step progress.
 */
export function PrApprovalTab({ pr }: { pr: PurchaseRequisitionWorkspace }) {
  const { t } = useI18n();
  const hasCancellationApproval = Boolean(
    pr.cancellationApprovalInstanceId ||
    pr.cancellationApprovalStatus === "pending",
  );

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card
        title={t("pr.ws.approval.original")}
        size="small"
        variant="borderless"
      >
        <ApprovalProgress
          documentType="purchase_requisition"
          documentId={pr.id}
          defaultCollapsed={false}
        />
      </Card>
      <Card
        title={t("pr.ws.approval.cancellation")}
        size="small"
        variant="borderless"
      >
        {hasCancellationApproval ? (
          <ApprovalProgress
            documentType="cancellation"
            documentId={pr.id}
            defaultCollapsed={false}
          />
        ) : (
          <Empty description={t("pr.ws.approval.none")} />
        )}
      </Card>
    </Space>
  );
}
