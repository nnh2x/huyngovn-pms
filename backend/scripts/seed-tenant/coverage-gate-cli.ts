/**
 * Fail CI when coverage-report.json does not meet scenario table policy.
 * Usage: npm run seed:coverage-gate -- seed-artifacts/coverage-report.json
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { evaluateCoverageGate } from './coverage-gate';
import type { SchemaInventoryRow } from './schema-inventory';

type CoverageReportFile = {
  scenario: string;
  row_counts?: Array<{ table: string; rowCount: number }>;
  coverage_gate?: ReturnType<typeof evaluateCoverageGate>;
};

async function main(): Promise<void> {
  const reportPath = path.resolve(
    process.cwd(),
    process.argv[2] ?? 'seed-artifacts/coverage-report.json',
  );
  const inventoryPath = path.resolve(
    process.cwd(),
    process.argv[3] ??
      path.join(path.dirname(reportPath), 'schema-inventory.json'),
  );

  const report = JSON.parse(
    await readFile(reportPath, 'utf8'),
  ) as CoverageReportFile;
  const inventory = JSON.parse(await readFile(inventoryPath, 'utf8')) as {
    tables: SchemaInventoryRow[];
  };
  const rowCounts = report.row_counts ?? [];
  const gate =
    report.coverage_gate ??
    evaluateCoverageGate(inventory.tables, rowCounts, report.scenario);

  const summary = {
    ok: gate.ok,
    scenario: gate.scenario,
    mode: gate.mode,
    coverage_percent:
      gate.required_total > 0
        ? Math.round((gate.populated / gate.required_total) * 10000) / 100
        : 100,
    missing: gate.missing,
    required_total: gate.required_total,
    populated: gate.populated,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (!gate.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
