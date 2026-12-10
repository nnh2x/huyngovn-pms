import { BadRequestException, Injectable } from '@nestjs/common';
import type { AgentToolDefinition } from './agent.types';
import type { ToolOutcome } from './agent.types';

/**
 * Registry of agent tools. Only tools registered here can be called
 * by the model; every execution is permission-checked (buyer scope
 * is enforced by the underlying business services with the caller's
 * JWT-scoped user), time-boxed, and classified read-only.
 */
@Injectable()
export class ToolRegistryService {
  private readonly tools = new Map<string, AgentToolDefinition>();

  register(def: AgentToolDefinition): void {
    if (this.tools.has(def.name)) {
      throw new Error(`Duplicate agent tool: ${def.name}`);
    }
    this.tools.set(def.name, def);
  }

  get(name: string): AgentToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): AgentToolDefinition[] {
    return [...this.tools.values()];
  }

  modelTools() {
    return this.list().map((t) => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    }));
  }

  async execute(
    name: string,
    args: Record<string, unknown>,
    exec: (def: AgentToolDefinition) => Promise<ToolOutcome>,
  ): Promise<ToolOutcome> {
    const def = this.tools.get(name);
    if (!def) {
      throw new BadRequestException(`Unknown tool: ${name}`);
    }
    return exec(def);
  }
}

export function argString(
  args: Record<string, unknown>,
  key: string,
): string | undefined {
  const v = args[key];
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

export function argUuid(
  args: Record<string, unknown>,
  key: string,
  fallback?: string | null,
): string {
  const v = argString(args, key) ?? fallback ?? undefined;
  if (
    !v ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
  ) {
    throw new BadRequestException(
      `${key} must be a UUID (or open the assistant from an RFQ so context provides it)`,
    );
  }
  return v;
}

export function argInt(
  args: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const v = args[key];
  const n = typeof v === 'number' ? v : fallback;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function argEnum<T extends string>(
  args: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const v = argString(args, key);
  return v && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}
