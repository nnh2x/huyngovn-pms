import path from 'node:path';
import { writeFile } from 'node:fs/promises';

export type DocumentChainStep = {
  step: string;
  resourceType: string;
  resourceId?: string;
  status?: string;
};

export async function writeDocumentChain(
  artifactsDir: string,
  scenario: string,
  steps: DocumentChainStep[],
): Promise<string> {
  const filePath = path.join(artifactsDir, 'document-chain.json');
  await writeFile(
    filePath,
    JSON.stringify(
      {
        scenario,
        generated_at: new Date().toISOString(),
        steps,
      },
      null,
      2,
    ),
  );
  return filePath;
}