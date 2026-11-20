import { BadRequestException } from '@nestjs/common';
import { parseMoney } from '../../common/money';

export type CriterionWeight = {
  criterionKey: string;
  weightPercent: string;
};

export type CriterionScore = {
  criterionKey: string;
  score: string;
  isCompliant?: boolean | null;
};

export function assertWeightsSumTo100(weights: string[]): void {
  const total = weights.reduce(
    (acc, w) => acc + Number(parseMoney(w, 'weightPercent')),
    0,
  );
  if (Math.abs(total - 100) > 0.009) {
    throw new BadRequestException('Criterion weights must sum to 100.00');
  }
}

export function effectiveScore(
  score: string,
  isCompliant?: boolean | null,
): number {
  const value = Number(parseMoney(score, 'score'));
  if (value < 0 || value > 100) {
    throw new BadRequestException('Score must be between 0 and 100');
  }
  if (isCompliant === false) return 0;
  return value;
}

export function computeWeightedTotal(
  criteria: CriterionWeight[],
  scores: CriterionScore[],
): string {
  const scoreByKey = new Map(
    scores.map((row) => [row.criterionKey, row] as const),
  );
  let total = 0;
  for (const criterion of criteria) {
    const row = scoreByKey.get(criterion.criterionKey);
    if (!row) {
      throw new BadRequestException(
        `Missing score for criterion ${criterion.criterionKey}`,
      );
    }
    const weight = Number(parseMoney(criterion.weightPercent, 'weightPercent'));
    const effective = effectiveScore(row.score, row.isCompliant);
    total += (effective * weight) / 100;
  }
  return total.toFixed(2);
}
