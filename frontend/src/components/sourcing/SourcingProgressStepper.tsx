import { Alert, Button, Card, Flex, Steps, Typography } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import type { SourcingEventDetail } from "../../types/sourcing";

type Props = {
  event: SourcingEventDetail;
  awardStatus: string | null;
  resultsCount: number;
  submittedCount: number;
  eventPosCount: number;
  openBusy?: boolean;
  closeBusy?: boolean;
  onOpenQuotations?: () => void;
  onCloseRfq?: () => void;
  onGoTab: (tab: string) => void;
};

type StepStatus = "wait" | "process" | "finish";

/**
 * RFQ progress stepper + next-best-action banner, derived purely from
 * business state already loaded by the detail page (opened quotations,
 * evaluation results, award status, generated POs, closed flag) —
 * never from a client-only status copy (rfq_supplier.md §10.1/§16).
 */
export function SourcingProgressStepper({
  event,
  awardStatus,
  resultsCount,
  submittedCount,
  eventPosCount,
  openBusy,
  closeBusy,
  onOpenQuotations,
  onCloseRfq,
  onGoTab,
}: Props) {
  const { t } = useI18n();
  if (event.status === "cancelled") return null;

  const opened = Boolean(event.quotationsOpenedAt);
  const hasDraft = awardStatus === "draft";
  const approved = awardStatus === "approved";
  const hasPos = eventPosCount > 0;
  const closed = event.status === "closed";

  const finishOr = (done: boolean, current: boolean): StepStatus =>
    done ? "finish" : current ? "process" : "wait";

  const steps = [
    {
      title: t("sourcingDetail.step.openQuotations"),
      status: finishOr(closed || opened, !opened),
    },
    {
      title: t("sourcingDetail.step.negotiation"),
      status: finishOr(
        closed || approved || hasDraft || resultsCount > 0,
        opened,
      ),
    },
    {
      title: t("sourcingDetail.step.evaluation"),
      status: finishOr(
        closed || approved || hasDraft || resultsCount > 0,
        opened,
      ),
    },
    {
      title: t("sourcingDetail.step.selection"),
      status: finishOr(
        closed || approved || hasDraft,
        opened && submittedCount > 0,
      ),
    },
    {
      title: t("sourcingDetail.step.awardApproval"),
      status: finishOr(closed || approved, hasDraft),
    },
    {
      title: t("sourcingDetail.step.purchaseOrders"),
      status: finishOr(closed || hasPos, approved),
    },
    {
      title: t("sourcingDetail.step.closed"),
      status: finishOr(closed, approved && hasPos),
    },
  ];
  const current = Math.max(
    0,
    steps.findIndex((s) => s.status === "process"),
  );

  let alertType: "info" | "success" | "warning" = "info";
  let message: string;
  let action: React.ReactNode = null;
  if (closed) {
    alertType = "success";
    message = t("sourcingDetail.next.closed");
  } else if (!opened) {
    message =
      submittedCount > 0
        ? t("sourcingDetail.next.openQuotations")
        : t("sourcingDetail.next.waitQuotes");
    if (submittedCount > 0 && onOpenQuotations) {
      action = (
        <Button
          type="primary"
          size="small"
          loading={openBusy}
          onClick={onOpenQuotations}
        >
          {t("sourcingDetail.next.ctaOpen")}
        </Button>
      );
    }
  } else if (approved && hasPos) {
    alertType = "success";
    message = t("sourcingDetail.next.closeRfq");
    if (onCloseRfq) {
      action = (
        <Button
          type="primary"
          size="small"
          loading={closeBusy}
          onClick={onCloseRfq}
        >
          {t("sourcingDetail.next.ctaClose")}
        </Button>
      );
    }
  } else if (approved) {
    alertType = "warning";
    message = t("sourcingDetail.next.generatePo");
    action = (
      <Button size="small" onClick={() => onGoTab("award")}>
        {t("sourcingDetail.next.ctaAward")}
      </Button>
    );
  } else if (hasDraft) {
    message = t("sourcingDetail.next.reviewApprove");
    action = (
      <Button size="small" onClick={() => onGoTab("award")}>
        {t("sourcingDetail.next.ctaAward")}
      </Button>
    );
  } else if (event.eventType === "rfp" && resultsCount === 0) {
    message = t("sourcingDetail.next.evaluate");
    action = (
      <Button size="small" onClick={() => onGoTab("evaluation")}>
        {t("sourcingDetail.next.ctaEvaluation")}
      </Button>
    );
  } else if (submittedCount === 0) {
    message = t("sourcingDetail.next.waitQuotes");
  } else {
    message =
      resultsCount > 0 || event.eventType === "rfq"
        ? t("sourcingDetail.next.createAward")
        : t("sourcingDetail.next.compare");
    action = (
      <Button size="small" onClick={() => onGoTab("award")}>
        {t("sourcingDetail.next.ctaAward")}
      </Button>
    );
  }

  return (
    <Card
      variant="borderless"
      size="small"
      style={{ marginBottom: 12 }}
      styles={{ body: { padding: "10px 16px" } }}
    >
      <Steps
        size="small"
        current={closed ? steps.length : current}
        items={steps}
        responsive={false}
        style={{ overflowX: "auto" }}
      />
      <Alert
        type={alertType}
        showIcon
        style={{
          marginTop: 8,
          background: `var(--ant-color-${alertType}-bg)`,
          border: `1px solid var(--ant-color-${alertType}-border)`,
        }}
        message={
          <Flex justify="space-between" align="center" gap="small" wrap>
            <span>
              <Typography.Text strong>
                {t("sourcingDetail.next.title")}:
              </Typography.Text>{" "}
              {message}
            </span>
            {action}
          </Flex>
        }
      />
    </Card>
  );
}
