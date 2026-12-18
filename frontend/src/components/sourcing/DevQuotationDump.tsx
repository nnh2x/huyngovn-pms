import { useRef, useState } from "react";
import {
  Alert,
  App as AntApp,
  Button,
  Checkbox,
  InputNumber,
  Modal,
  Progress,
  Segmented,
  Space,
  Tag,
  Typography,
} from "antd";
import { RobotOutlined, ThunderboltOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useI18n } from "../../i18n/LocaleProvider";
import { useSourcingInvitationsApi } from "../../api/sourcing-invitations";
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import { streamAgentMessage, useAiAgentApi } from "../../api/ai-agent";
import type { SupplierManagementRow } from "../../types/sourcing";

type Scope = "all" | "pending" | "accepted";
type RowStatus = "pending" | "running" | "done" | "failed" | "skipped";

type DumpRow = {
  key: string;
  supplierName: string;
  status: RowStatus;
  detail?: string;
};

type DumpParams = {
  scope: Scope;
  skipSubmitted: boolean;
  rounds: number;
  initialPremiumPct: number;
  stepDownPct: number;
  floorPct: number;
  feeStepPct: number;
  volatilityPct: number;
  expectedOffsetDays: number;
  seed: number;
  finalDecision: "none" | "auto" | "accept" | "reject";
};

const DEFAULT_PARAMS: DumpParams = {
  scope: "all",
  skipSubmitted: true,
  rounds: 20,
  initialPremiumPct: 8,
  stepDownPct: 3,
  floorPct: 95,
  feeStepPct: 5,
  volatilityPct: 6,
  expectedOffsetDays: 7,
  seed: 42,
  finalDecision: "none",
};

/** Deterministic PRNG so a seed reproduces the same price walk. */
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const round2 = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => round2(n).toFixed(2);

/**
 * Dev-only quick dump for RFQ demo data: creates/updates a quotation on
 * behalf of each selected supplier, submits it, then runs configurable
 * buyer-negotiation rounds (negotiate -> respond -> revise -> reprice ->
 * resubmit). Only rendered when `import.meta.env.DEV` is true, so it can
 * never ship to production bundles' UI.
 */
export function DevQuotationDumpButton({
  eventId,
  quotationsOpened,
  onDone,
}: {
  eventId: string;
  quotationsOpened: boolean;
  onDone?: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  if (!import.meta.env.DEV) return null;
  return (
    <>
      <Button
        danger
        icon={<ThunderboltOutlined aria-hidden="true" />}
        onClick={() => setOpen(true)}
      >
        {t("devDump.button")}
      </Button>
      <DevQuotationDumpModal
        open={open}
        onClose={() => setOpen(false)}
        eventId={eventId}
        quotationsOpened={quotationsOpened}
        onDone={onDone}
      />
    </>
  );
}

function DevQuotationDumpModal({
  open,
  onClose,
  eventId,
  quotationsOpened,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  eventId: string;
  quotationsOpened: boolean;
  onDone?: () => void;
}) {
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const { getSupplierManagement, getInvitationQuoteForm } =
    useSourcingInvitationsApi();
  const {
    createQuotationOnBehalf,
    updateQuotationOnBehalf,
    negotiateSupplierQuotation,
    submitQuotationOnBehalf,
    respondNegotiationOnBehalf,
    reviseQuotationOnBehalf,
    buyerDecisionQuotation,
    listSupplierQuotationsByEvent,
  } = useSupplierQuotationsApi();
  const { createConversation } = useAiAgentApi();

  const [params, setParams] = useState<DumpParams>(DEFAULT_PARAMS);
  const [running, setRunning] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [rows, setRows] = useState<DumpRow[]>([]);
  const [progress, setProgress] = useState(0);
  const [stepsTotal, setStepsTotal] = useState(1);
  const cancelledRef = useRef(false);

  const patch = (patchParams: Partial<DumpParams>) =>
    setParams((prev) => ({ ...prev, ...patchParams }));

  const updateRow = (key: string, patchRow: Partial<DumpRow>) =>
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patchRow } : r)),
    );

  async function suggestByAi(): Promise<void> {
    setAiBusy(true);
    try {
      const mgmt = await getSupplierManagement(eventId);
      const suppliers = mgmt?.invitations ?? [];
      const conv = await createConversation({
        module: "sourcing",
        entityType: "sourcing_event",
        entityId: eventId,
        title: t("devDump.title"),
      });
      const prompt = [
        "You are a procurement demo-data planner. Reply with ONLY a JSON object, no other text:",
        '{"rounds":number,"initialPremiumPct":number,"stepDownPct":number,"floorPct":number,"feeStepPct":number,"expectedOffsetDays":number}',
        `Recommend realistic parameters to generate negotiation demo data for this RFQ.`,
        `Invited suppliers: ${suppliers.length}. Accepted: ${suppliers.filter((s) => s.status === "accepted").length}.`,
        "Constraints: rounds 0-30, initialPremiumPct 0-30, stepDownPct 0.5-10, floorPct 80-100, feeStepPct 0-15, expectedOffsetDays 0-30.",
      ].join("\n");
      let text = "";
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 90_000);
      try {
        await streamAgentMessage({
          conversationId: conv.id,
          content: prompt,
          context: { rfqId: eventId },
          signal: controller.signal,
          onEvent: (e) => {
            if (e.event === "response.delta") text += e.data.text;
          },
        });
      } finally {
        window.clearTimeout(timer);
      }
      const match = text.match(/\{[\s\S]*?\}/);
      if (!match) throw new Error("no JSON in AI reply");
      const parsed = JSON.parse(match[0]) as Partial<DumpParams>;
      const clamp = (v: unknown, min: number, max: number, fallback: number) =>
        typeof v === "number" && Number.isFinite(v)
          ? Math.min(max, Math.max(min, v))
          : fallback;
      setParams((prev) => ({
        ...prev,
        rounds: Math.round(clamp(parsed.rounds, 0, 30, prev.rounds)),
        initialPremiumPct: clamp(
          parsed.initialPremiumPct,
          0,
          30,
          prev.initialPremiumPct,
        ),
        stepDownPct: clamp(parsed.stepDownPct, 0.5, 10, prev.stepDownPct),
        floorPct: clamp(parsed.floorPct, 80, 100, prev.floorPct),
        feeStepPct: clamp(parsed.feeStepPct, 0, 15, prev.feeStepPct),
        expectedOffsetDays: Math.round(
          clamp(parsed.expectedOffsetDays, 0, 30, prev.expectedOffsetDays),
        ),
      }));
      message.success(t("devDump.aiApplied"));
    } catch {
      message.error(t("devDump.aiFailed"));
    } finally {
      setAiBusy(false);
    }
  }

  async function runDump(): Promise<void> {
    cancelledRef.current = false;
    setRunning(true);
    setRows([]);
    setProgress(0);
    let done = 0;
    try {
      const mgmt = await getSupplierManagement(eventId);
      const byEvent = await listSupplierQuotationsByEvent(eventId).catch(
        () => null,
      );
      const submittedTenants = new Set(
        (byEvent?.quotations ?? []).map((q) => q.supplierTenantId),
      );
      const draftByTenant = new Map(
        (byEvent?.draftQuotations ?? []).map((q) => [q.supplierTenantId, q]),
      );
      const targets = (mgmt?.invitations ?? []).filter((inv) => {
        if (params.scope === "pending" && inv.status !== "pending")
          return false;
        if (params.scope === "accepted" && inv.status !== "accepted")
          return false;
        return true;
      });
      const stepsPerSupplier = 2 + params.rounds * 5;
      setStepsTotal(Math.max(1, targets.length * stepsPerSupplier));
      setRows(
        targets.map((inv) => ({
          key: inv.id,
          supplierName: inv.supplierName,
          status: "pending" as RowStatus,
        })),
      );
      let stepCounter = 0;
      const tick = (n = 1) => {
        stepCounter += n;
        setProgress(stepCounter);
      };

      for (let idx = 0; idx < targets.length; idx += 1) {
        if (cancelledRef.current) break;
        const inv: SupplierManagementRow = targets[idx];
        const rowKey = inv.id;
        if (
          params.skipSubmitted &&
          submittedTenants.has(inv.supplierTenantId)
        ) {
          updateRow(rowKey, { status: "skipped" });
          tick(stepsPerSupplier);
          done += 1;
          continue;
        }
        try {
          updateRow(rowKey, { status: "running", detail: undefined });
          const ctx = await getInvitationQuoteForm(inv.id);
          const premiumFactor =
            1 +
            params.initialPremiumPct / 100 +
            (((idx * 37 + params.seed) % 5) - 2) * 0.005;
          const curPrice = new Map<string, number>();
          const curFee = new Map<string, Map<string, number>>();
          const basePrice = new Map<string, number>();
          const meta = new Map<
            string,
            {
              quantity?: string;
              neededByDate?: string;
              expectedDeliveryDate?: string;
            }
          >();
          const linesPayload = (ctx.lines ?? []).map((cl) => {
            const qty = Number(cl.quantity) || 0;
            const base = qty > 0 ? Number(cl.amount || 0) / qty : 0;
            basePrice.set(cl.id, base);
            const price = round2(base * premiumFactor);
            curPrice.set(cl.id, price);
            const feesPayload: Array<{
              deliveryLocationId: string;
              feeAmount: string;
            }> = [];
            const feeMap = new Map<string, number>();
            (cl.deliveryLocations ?? []).forEach((loc, fi) => {
              const allocFee = Number(loc.deliveryFeeAmount || 0);
              const fee = allocFee > 0 ? allocFee : 50_000 * (fi + 1);
              feeMap.set(loc.id, fee);
              feesPayload.push({
                deliveryLocationId: loc.id,
                feeAmount: money(fee),
              });
            });
            curFee.set(cl.id, feeMap);
            const expected = cl.neededByDate
              ? dayjs(cl.neededByDate)
                  .subtract(params.expectedOffsetDays, "day")
                  .format("YYYY-MM-DD")
              : undefined;
            meta.set(cl.id, {
              quantity: cl.quantity ?? undefined,
              neededByDate: cl.neededByDate ?? undefined,
              expectedDeliveryDate: expected,
            });
            return {
              sourcingEventLineId: cl.id,
              unitPrice: money(price),
              quantity: cl.quantity ?? undefined,
              neededByDate: cl.neededByDate ?? undefined,
              expectedDeliveryDate: expected,
              deliveryFees: feesPayload,
            };
          });
          const firstTermId = (snap: unknown): string | undefined => {
            const terms = (
              snap as { terms?: Array<{ termId?: string }> } | null
            )?.terms;
            return terms?.[0]?.termId;
          };
          const body = {
            currency: ctx.currency || "VND",
            validityDate: (ctx.responseDeadline || "2026-12-30").slice(0, 10),
            leadTimeDays: 14,
            lines: linesPayload,
            paymentTermsResponse: firstTermId(ctx.paymentTerms)
              ? {
                  status: "accepted" as const,
                  proposedTermId: firstTermId(ctx.paymentTerms),
                }
              : undefined,
            deliveryTermsResponse: firstTermId(ctx.deliveryTerms)
              ? {
                  status: "accepted" as const,
                  proposedTermId: firstTermId(ctx.deliveryTerms),
                }
              : undefined,
          };
          const existingDraft = draftByTenant.get(inv.supplierTenantId);
          let quotationId: string;
          if (existingDraft) {
            const upd = await updateQuotationOnBehalf(existingDraft.id, body);
            quotationId = upd.id;
          } else {
            const created = await createQuotationOnBehalf({
              sourcingEventSupplierInvitationId: inv.id,
              ...body,
            });
            quotationId = created.id;
          }
          tick(1);
          await submitQuotationOnBehalf({
            quotationId,
            idempotencyKey: `dev-dump-submit-${quotationId}-${Date.now()}`,
          });
          tick(1);

          // Seeded per-line market walks: floors drift ±volatility each
          // round, so supplier counters can legitimately rise as well
          // as fall (e.g. 10 -> 12 -> 9) instead of only converging down.
          const rngByLine = new Map<string, () => number>();
          const shockByLine = new Map<string, number>();
          const feeShockByLine = new Map<string, number>();
          const initialFeeByLine = new Map<string, Map<string, number>>();
          (ctx.lines ?? []).forEach((cl, li) => {
            rngByLine.set(
              cl.id,
              mulberry32(params.seed * 100003 + idx * 1009 + li * 97),
            );
            shockByLine.set(cl.id, 0);
            feeShockByLine.set(cl.id, 0);
            initialFeeByLine.set(cl.id, new Map(curFee.get(cl.id) ?? []));
          });

          for (let round = 1; round <= params.rounds; round += 1) {
            if (cancelledRef.current) break;
            updateRow(rowKey, {
              detail: `R${round}/${params.rounds}`,
            });
            const negLines: Array<{
              sourcingEventLineId: string;
              targetUnitPrice: string;
              deliveryFeeTargets: Array<{
                deliveryLocationId: string;
                targetFeeAmount: string;
              }>;
            }> = [];
            const respLines: Array<{
              sourcingEventLineId: string;
              acceptedTarget: boolean;
              counterUnitPrice?: string;
              deliveryFeeTargets: Array<{
                deliveryLocationId: string;
                counterFeeAmount?: string;
              }>;
            }> = [];
            const newPrice = new Map<string, number>();
            const newFee = new Map<string, Map<string, number>>();
            for (const cl of ctx.lines ?? []) {
              const lid = cl.id;
              const cur = curPrice.get(lid) ?? 0;
              const base = basePrice.get(lid) ?? 0;
              const rng = rngByLine.get(lid) ?? Math.random;
              const vol = params.volatilityPct / 100;
              const shockStep = (rng() * 2 - 1) * vol;
              const shockCum = clamp(
                (shockByLine.get(lid) ?? 0) + shockStep,
                -0.2,
                0.2,
              );
              shockByLine.set(lid, shockCum);
              const floorR = round2(
                base * (params.floorPct / 100) * (1 + shockCum),
              );
              const target = Math.max(
                round2(base * 0.5),
                round2(cur * (1 - params.stepDownPct / 100)),
              );
              const feeTargets: Array<{
                deliveryLocationId: string;
                targetFeeAmount: string;
              }> = [];
              const feeResp: Array<{
                deliveryLocationId: string;
                counterFeeAmount?: string;
              }> = [];
              const feeNext = new Map<string, number>();
              for (const [locId, curFeeAmt] of curFee.get(lid) ??
                new Map<string, number>()) {
                const feeShockStep = (rng() * 2 - 1) * vol;
                const feeShockCum = clamp(
                  (feeShockByLine.get(lid) ?? 0) + feeShockStep,
                  -0.2,
                  0.2,
                );
                feeShockByLine.set(lid, feeShockCum);
                const initialFee =
                  initialFeeByLine.get(lid)?.get(locId) ?? curFeeAmt;
                const feeFloorR = round2(
                  initialFee * (params.floorPct / 100) * (1 + feeShockCum),
                );
                const ft = Math.max(
                  10_000,
                  round2(curFeeAmt * (1 - params.feeStepPct / 100)),
                );
                feeTargets.push({
                  deliveryLocationId: locId,
                  targetFeeAmount: money(ft),
                });
                if (ft >= feeFloorR * 1.02) {
                  feeResp.push({ deliveryLocationId: locId });
                  feeNext.set(locId, ft);
                } else {
                  let counter = clamp(
                    round2(((curFeeAmt + ft) / 2) * (1 + feeShockStep)),
                    feeFloorR,
                    round2(curFeeAmt * 1.3),
                  );
                  if (counter <= ft) counter = round2(ft * 1.05);
                  feeResp.push({
                    deliveryLocationId: locId,
                    counterFeeAmount: money(counter),
                  });
                  feeNext.set(locId, counter);
                }
              }
              negLines.push({
                sourcingEventLineId: lid,
                targetUnitPrice: money(target),
                deliveryFeeTargets: feeTargets,
              });
              if (target >= floorR * 1.02) {
                respLines.push({
                  sourcingEventLineId: lid,
                  acceptedTarget: true,
                  deliveryFeeTargets: feeResp,
                });
                newPrice.set(lid, target);
              } else {
                let counter = clamp(
                  round2(((cur + target) / 2) * (1 + shockStep)),
                  floorR,
                  round2(cur * 1.3),
                );
                if (counter <= target) counter = round2(target * 1.05);
                respLines.push({
                  sourcingEventLineId: lid,
                  acceptedTarget: false,
                  counterUnitPrice: money(counter),
                  deliveryFeeTargets: feeResp,
                });
                newPrice.set(lid, counter);
              }
              newFee.set(lid, feeNext);
            }
            await negotiateSupplierQuotation({
              quotationId,
              eventId,
              lines: negLines,
            });
            tick(1);
            await respondNegotiationOnBehalf({ quotationId, lines: respLines });
            tick(1);
            await reviseQuotationOnBehalf(quotationId);
            tick(1);
            const updLines = (ctx.lines ?? []).map((cl) => {
              const m = meta.get(cl.id);
              return {
                sourcingEventLineId: cl.id,
                unitPrice: money(newPrice.get(cl.id) ?? 0),
                quantity: m?.quantity,
                neededByDate: m?.neededByDate,
                expectedDeliveryDate: m?.expectedDeliveryDate,
                deliveryFees: [
                  ...(newFee.get(cl.id) ?? new Map()).entries(),
                ].map(([locId, v]) => ({
                  deliveryLocationId: locId,
                  feeAmount: money(v),
                })),
              };
            });
            await updateQuotationOnBehalf(quotationId, {
              currency: body.currency,
              validityDate: body.validityDate,
              leadTimeDays: 14,
              lines: updLines,
            });
            tick(1);
            await submitQuotationOnBehalf({
              quotationId,
              idempotencyKey: `dev-dump-round-${quotationId}-${round}`,
            });
            tick(1);
            curPrice.forEach((_, lid) =>
              curPrice.set(lid, newPrice.get(lid) ?? 0),
            );
            newFee.forEach((v, lid) => curFee.set(lid, v));
          }
          if (params.finalDecision !== "none" && !cancelledRef.current) {
            let decision: "accepted" | "rejected";
            if (params.finalDecision === "auto") {
              const finalTotal = (ctx.lines ?? []).reduce((sum, cl) => {
                const qty = Number(cl.quantity) || 0;
                const fees = [
                  ...(curFee.get(cl.id) ?? new Map()).values(),
                ].reduce((s, v) => s + v, 0);
                return sum + qty * (curPrice.get(cl.id) ?? 0) + fees;
              }, 0);
              const baseTotal = (ctx.lines ?? []).reduce(
                (sum, cl) =>
                  sum +
                  (basePrice.get(cl.id) ?? 0) * (Number(cl.quantity) || 0),
                0,
              );
              decision =
                finalTotal <= baseTotal * 1.05 ? "accepted" : "rejected";
            } else {
              decision =
                params.finalDecision === "accept" ? "accepted" : "rejected";
            }
            await buyerDecisionQuotation({ quotationId, eventId, decision });
          }
          updateRow(rowKey, { status: "done", detail: undefined });
          done += 1;
        } catch (err) {
          updateRow(rowKey, {
            status: "failed",
            detail: err instanceof Error ? err.message : String(err),
          });
        }
      }
      message.success(`${t("devDump.summaryDone")}: ${done}/${targets.length}`);
      onDone?.();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Dump failed");
    } finally {
      setRunning(false);
    }
  }

  const statusTag = (status: RowStatus) => {
    switch (status) {
      case "done":
        return <Tag color="success">{t("devDump.statusDone")}</Tag>;
      case "failed":
        return <Tag color="error">{t("devDump.statusFailed")}</Tag>;
      case "skipped":
        return <Tag>{t("devDump.statusSkipped")}</Tag>;
      case "running":
        return <Tag color="processing">{t("devDump.statusRunning")}</Tag>;
      default:
        return <Tag>{t("devDump.statusPending")}</Tag>;
    }
  };

  const numField = (
    label: string,
    value: number,
    onChange: (v: number | undefined) => void,
    min: number,
    max: number,
    step = 1,
  ) => (
    <div className="price-info-field">
      <Typography.Text type="secondary">{label}</Typography.Text>
      <InputNumber
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={running}
        onChange={(v) => onChange(v ?? undefined)}
        style={{ width: "100%" }}
      />
    </div>
  );

  return (
    <Modal
      title={t("devDump.title")}
      open={open}
      onCancel={running ? undefined : onClose}
      width={760}
      destroyOnHidden
      footer={
        <Space style={{ float: "right" }}>
          {running ? (
            <Button
              danger
              onClick={() => {
                cancelledRef.current = true;
              }}
            >
              {t("devDump.cancelRun")}
            </Button>
          ) : (
            <Button onClick={onClose}>{t("common.cancel")}</Button>
          )}
          <Button
            type="primary"
            icon={<ThunderboltOutlined aria-hidden="true" />}
            loading={running}
            disabled={running || !quotationsOpened}
            onClick={() => void runDump()}
          >
            {t("devDump.run")}
          </Button>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">
        {t("devDump.desc")}
      </Typography.Paragraph>
      {!quotationsOpened ? (
        <Alert
          type="warning"
          showIcon
          message={t("devDump.notOpened")}
          style={{ marginBottom: 12 }}
        />
      ) : null}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          alignItems: "flex-end",
        }}
      >
        <div className="price-info-field">
          <Typography.Text type="secondary">
            {t("devDump.scope")}
          </Typography.Text>
          <Segmented
            value={params.scope}
            disabled={running}
            onChange={(v) => patch({ scope: v as Scope })}
            options={[
              { label: t("devDump.scopeAll"), value: "all" },
              { label: t("devDump.scopePending"), value: "pending" },
              { label: t("devDump.scopeAccepted"), value: "accepted" },
            ]}
          />
        </div>
        <div className="price-info-field">
          <Typography.Text type="secondary">
            {t("devDump.aiSuggest")}
          </Typography.Text>
          <Button
            icon={<RobotOutlined aria-hidden="true" />}
            loading={aiBusy}
            disabled={running}
            onClick={() => void suggestByAi()}
          >
            {t("devDump.aiSuggest")}
          </Button>
        </div>
      </div>
      <div className="price-info-grid" style={{ marginTop: 12 }}>
        {numField(
          t("devDump.rounds"),
          params.rounds,
          (v) => patch({ rounds: Math.round(v ?? 0) }),
          0,
          30,
        )}
        {numField(
          t("devDump.initialPremium"),
          params.initialPremiumPct,
          (v) => patch({ initialPremiumPct: v ?? 0 }),
          0,
          50,
          1,
        )}
        {numField(
          t("devDump.stepDown"),
          params.stepDownPct,
          (v) => patch({ stepDownPct: v ?? 0 }),
          0,
          20,
          0.5,
        )}
        {numField(
          t("devDump.floorPct"),
          params.floorPct,
          (v) => patch({ floorPct: v ?? 0 }),
          50,
          100,
          1,
        )}
        {numField(
          t("devDump.feeStep"),
          params.feeStepPct,
          (v) => patch({ feeStepPct: v ?? 0 }),
          0,
          30,
          0.5,
        )}
        {numField(
          t("devDump.volatility"),
          params.volatilityPct,
          (v) => patch({ volatilityPct: v ?? 0 }),
          0,
          25,
          0.5,
        )}
        {numField(
          t("devDump.expectedOffset"),
          params.expectedOffsetDays,
          (v) => patch({ expectedOffsetDays: Math.round(v ?? 0) }),
          0,
          60,
        )}
        {numField(
          t("devDump.seed"),
          params.seed,
          (v) => patch({ seed: Math.round(v ?? 0) }),
          0,
          9999,
        )}
      </div>
      <div className="price-info-field" style={{ marginTop: 14 }}>
        <Typography.Text type="secondary">
          {t("devDump.finalDecision")}
        </Typography.Text>
        <Segmented
          block
          value={params.finalDecision}
          disabled={running}
          onChange={(v) =>
            patch({ finalDecision: v as DumpParams["finalDecision"] })
          }
          options={[
            { label: t("devDump.finalNone"), value: "none" },
            { label: t("devDump.finalAuto"), value: "auto" },
            { label: t("devDump.finalAccept"), value: "accept" },
            { label: t("devDump.finalReject"), value: "reject" },
          ]}
        />
      </div>
      <div style={{ marginTop: 10 }}>
        <Checkbox
          checked={params.skipSubmitted}
          disabled={running}
          onChange={(e) => patch({ skipSubmitted: e.target.checked })}
        >
          {t("devDump.skipSubmitted")}
        </Checkbox>
      </div>
      {rows.length > 0 ? (
        <div style={{ marginTop: 16 }}>
          <Progress
            percent={stepsTotal ? Math.round((progress / stepsTotal) * 100) : 0}
            size="small"
          />
          <Space
            direction="vertical"
            size={4}
            style={{ width: "100%", marginTop: 8 }}
          >
            {rows.map((row) => (
              <Space key={row.key} size="small" wrap>
                {statusTag(row.status)}
                <Typography.Text>{row.supplierName}</Typography.Text>
                {row.detail ? (
                  <Typography.Text type="secondary">
                    {row.detail}
                  </Typography.Text>
                ) : null}
              </Space>
            ))}
          </Space>
        </div>
      ) : null}
    </Modal>
  );
}
