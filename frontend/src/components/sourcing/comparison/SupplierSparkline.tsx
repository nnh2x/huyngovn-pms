import { useMemo } from "react";
import type { PriceTrendPoint } from "../../../types/sourcing";
import {
  pointMetricValue,
  type PriceMetric,
  type SupplierTrendModel,
} from "../../../utils/negotiationTrend";

type Props = {
  model: SupplierTrendModel;
  metric: Exclude<PriceMetric, "split">;
  qty: number | null;
  color: string;
  /** Shared round axis (union across suppliers). */
  rounds: number[];
  /** Shared Y domain across all suppliers for this metric. */
  domain: [number, number] | null;
  formatValue: (v: number) => string;
};

const W = 260;
const H = 68;
const PAD_X = 8;
const PAD_T = 8;
const PAD_B = 12;
const BUYER_COLOR = "#fa8c16";

/**
 * Lightweight SVG sparkline for one supplier — no chart instance, so
 * a page of mini charts stays cheap. X uses the shared backend round
 * axis and Y the shared domain, so minis are directly comparable.
 * Lines break on missing rounds instead of connecting over gaps.
 */
export function SupplierSparkline({
  model,
  metric,
  qty,
  color,
  rounds,
  domain,
  formatValue,
}: Props) {
  const { actualSegs, buyerSegs, actualDots, buyerDots } = useMemo(() => {
    const xFor = (i: number) =>
      PAD_X +
      (rounds.length <= 1
        ? (W - PAD_X * 2) / 2
        : (i * (W - PAD_X * 2)) / (rounds.length - 1));
    const yFor = (v: number) =>
      domain
        ? PAD_T +
          (1 - (v - domain[0]) / (domain[1] - domain[0])) * (H - PAD_T - PAD_B)
        : PAD_T;
    const build = (pick: (round: number) => PriceTrendPoint | undefined) => {
      const values = rounds.map((r) => {
        const p = pick(r);
        return p ? pointMetricValue(p, qty, metric) : null;
      });
      const segs: string[] = [];
      values.forEach((v, i) => {
        const next = values[i + 1];
        if (v != null && next != null && domain) {
          segs.push(
            `M${xFor(i).toFixed(1)},${yFor(v).toFixed(1)} L${xFor(i + 1).toFixed(1)},${yFor(next).toFixed(1)}`,
          );
        }
      });
      const dots = rounds
        .map((r, i) => {
          const p = pick(r);
          const v = values[i];
          return p && v != null && domain
            ? { x: xFor(i), y: yFor(v), v, kind: p.kind, round: r }
            : null;
        })
        .filter((d): d is NonNullable<typeof d> => d != null);
      return { segs, dots };
    };
    const actual = build((r) => model.byRound.get(r)?.supplierPrice);
    const buyer = build((r) => model.byRound.get(r)?.buyerOffer);
    return {
      actualSegs: actual.segs,
      buyerSegs: buyer.segs,
      actualDots: actual.dots,
      buyerDots: buyer.dots,
    };
  }, [model, metric, qty, rounds, domain]);

  if (!domain || (!actualDots.length && !buyerDots.length)) {
    return (
      <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <text
          x={W / 2}
          y={H / 2 + 4}
          textAnchor="middle"
          fontSize="11"
          fill="currentColor"
        >
          —
        </text>
      </svg>
    );
  }

  return (
    <svg
      width="100%"
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={model.series.documentNumber}
    >
      {buyerSegs.map((d, i) => (
        <path
          key={`b${i}`}
          d={d}
          fill="none"
          stroke={BUYER_COLOR}
          strokeWidth="1.2"
          strokeDasharray="3 2"
        />
      ))}
      {actualSegs.map((d, i) => (
        <path
          key={`a${i}`}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth="1.8"
        />
      ))}
      {buyerDots.map((d, i) => (
        <circle
          key={`bd${i}`}
          cx={d.x}
          cy={d.y}
          r="2.4"
          fill="#fff"
          stroke={BUYER_COLOR}
          strokeWidth="1.4"
        >
          <title>{`R${d.round}: ${formatValue(d.v)}`}</title>
        </circle>
      ))}
      {actualDots.map((d, i) =>
        d.kind === "counter" ? (
          <polygon
            key={`ad${i}`}
            points={`${d.x},${d.y - 3.4} ${d.x + 3.4},${d.y} ${d.x},${d.y + 3.4} ${d.x - 3.4},${d.y}`}
            fill={color}
          >
            <title>{`R${d.round}: ${formatValue(d.v)}`}</title>
          </polygon>
        ) : (
          <circle
            key={`ad${i}`}
            cx={d.x}
            cy={d.y}
            r={d.kind === "accepted" ? 3.6 : 2.6}
            fill={color}
            stroke={d.kind === "accepted" ? "#fff" : color}
            strokeWidth={d.kind === "accepted" ? 1.4 : 0}
          >
            <title>{`R${d.round}: ${formatValue(d.v)}`}</title>
          </circle>
        ),
      )}
    </svg>
  );
}
