import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function createJournal(dir: string) {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 'journal.jsonl');
  writeFileSync(path, '');
  return {
    log(event: Record<string, unknown>) {
      appendFileSync(path, `${JSON.stringify({ t: Date.now(), ...event })}\n`);
    },
    dir,
    path,
  };
}