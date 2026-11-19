import {
  loadAgentEnv,
  resolveLlmApiKey,
  type AgentEnv,
} from "./config/env.js";

export type AgentConfig = {
  apiKey: string;
  model: string;
  baseUrl: string;
  maxDiffChars: number;
  issueKeyPattern: string;
};

export function loadAgentConfig(): AgentConfig {
  const env = loadAgentEnv();
  return {
    apiKey: resolveLlmApiKey(env),
    model: env.AGENT_REVIEW_MODEL,
    baseUrl: env.AGENT_REVIEW_BASE_URL,
    maxDiffChars: env.AGENT_REVIEW_MAX_DIFF_CHARS,
    issueKeyPattern: env.AGENT_ISSUE_KEY_PATTERN,
  };
}

export function assertAgentApiKey(config: AgentConfig): void {
  if (!config.apiKey) {
    throw new Error(
      "Missing API key — set XAI_API_KEY (hoặc AGENT_REVIEW_API_KEY) in repo .env or GitHub Actions secrets",
    );
  }
}

export type { AgentEnv };