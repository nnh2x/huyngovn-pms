import { Injectable } from '@nestjs/common';
import {
  assertBlueprint,
  normalizeRequest,
  type BlueprintRequest,
  type DemoBlueprint,
} from './demo-blueprint';
import { buildBlueprint } from './demo-blueprint.builder';

/**
 * Trial provisioning uses a seeded mock catalog. AI is intentionally not
 * called here — a model round-trip made demo setup too slow.
 */
@Injectable()
export class DemoBlueprintGenerator {
  generate(input: BlueprintRequest): Promise<{
    blueprint: DemoBlueprint;
    model: string;
    usage: { promptTokens: number; completionTokens: number };
  }> {
    const blueprint = buildBlueprint(normalizeRequest(input), null, 'fallback');
    assertBlueprint(blueprint);
    return Promise.resolve({
      blueprint,
      model: 'mock',
      usage: { promptTokens: 0, completionTokens: 0 },
    });
  }
}
