export type AppConfiguration = {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
  apiVersion: string;
  corsOrigins: string[];
  db: {
    host: string;
    port: number;
    username: string;
    password: string;
    name: string;
    ssl: boolean;
    url: string;
  };
  logLevel: string;
  /** Trust X-Forwarded-For (only behind a reverse proxy / PaaS edge). */
  trustProxy: boolean;
  auth: {
    accessSecret: string;
    refreshSecret: string;
    accessTtlSeconds: number;
    refreshTtlSeconds: number;
    bcryptRounds: number;
  };
  storage: {
    uploadDir: string;
  };
  ai: {
    provider:
      | 'grok'
      | 'openai'
      | 'anthropic'
      | 'gemini'
      | 'openrouter'
      | 'nvidia'
      | 'custom';
    apiKey: string;
    model: string;
    baseUrl: string;
    timeoutMs: number;
    maxTokens: number;
    temperature: number;
    agent: {
      maxSteps: number;
      maxToolCalls: number;
      timeoutMs: number;
      temperature: number;
    };
  };
  /** Portfolio “Request demo access” (POST /api/pms/trial). */
  pmsDemo: {
    turnstileSecretKey: string;
    /** Dev/test only — ignored when nodeEnv=production. */
    turnstileSkip: boolean;
    loginUrl: string;
    adminLoginUrl: string;
    supplierLoginUrl: string;
    ttlDays: number;
    rateLimitSeconds: number;
    maxPerDay: number;
    blockDisposable: boolean;
    supportEmail: string;
    buyerTenantId: string;
    supplierTenantId: string;
    mail: {
      provider: 'console' | 'smtp' | 'resend';
      from: string;
      resendApiKey: string;
      smtp: {
        host: string;
        port: number;
        user: string;
        pass: string;
        secure: boolean;
      };
    };
  };
};

const AI_PROVIDERS = [
  'grok',
  'openai',
  'anthropic',
  'gemini',
  'openrouter',
  'nvidia',
  'custom',
] as const;
const aiProvider = process.env.AI_PROVIDER ?? 'grok';
if (!(AI_PROVIDERS as readonly string[]).includes(aiProvider)) {
  throw new Error(`AI_PROVIDER must be one of: ${AI_PROVIDERS.join(', ')}`);
}

const positiveNumber = (
  value: string | undefined,
  fallback: number,
  name: string,
) => {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number`);
  }
  return parsed;
};

export default (): AppConfiguration => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  apiPrefix: process.env.API_PREFIX ?? 'api',
  apiVersion: process.env.API_VERSION ?? '1',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    name: process.env.DB_NAME ?? 'pms',
    ssl: (process.env.DB_SSL ?? 'false') === 'true',
    url: (process.env.DATABASE_URL ?? '').trim(),
  },
  logLevel: process.env.LOG_LEVEL ?? 'info',
  trustProxy: (process.env.TRUST_PROXY ?? 'false') === 'true',
  auth: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? '',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? '',
    accessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
    refreshTtlSeconds: Number(process.env.JWT_REFRESH_TTL_SECONDS ?? 604_800),
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 12),
  },
  storage: {
    uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  },
  ai: {
    provider: aiProvider as (typeof AI_PROVIDERS)[number],
    apiKey: process.env.AI_API_KEY ?? '',
    model: process.env.AI_MODEL ?? 'grok-3',
    baseUrl: process.env.AI_BASE_URL ?? 'https://api.x.ai/v1',
    timeoutMs: positiveNumber(
      process.env.AI_TIMEOUT_MS,
      30_000,
      'AI_TIMEOUT_MS',
    ),
    maxTokens: positiveNumber(process.env.AI_MAX_TOKENS, 4096, 'AI_MAX_TOKENS'),
    temperature: Number(process.env.AI_TEMPERATURE ?? 0.7),
    agent: {
      maxSteps: positiveNumber(
        process.env.AI_AGENT_MAX_STEPS,
        6,
        'AI_AGENT_MAX_STEPS',
      ),
      maxToolCalls: positiveNumber(
        process.env.AI_AGENT_MAX_TOOL_CALLS,
        12,
        'AI_AGENT_MAX_TOOL_CALLS',
      ),
      timeoutMs: positiveNumber(
        process.env.AI_AGENT_TIMEOUT_MS,
        180_000,
        'AI_AGENT_TIMEOUT_MS',
      ),
      temperature: Number(process.env.AI_AGENT_TEMPERATURE ?? 0.2),
    },
  },
  pmsDemo: {
    turnstileSecretKey: (process.env.TURNSTILE_SECRET_KEY ?? '').trim(),
    turnstileSkip: (process.env.TURNSTILE_SKIP ?? 'false') === 'true',
    loginUrl: (
      process.env.PMS_DEMO_LOGIN_URL ?? 'http://localhost:5173'
    ).trim(),
    adminLoginUrl: (process.env.PMS_DEMO_ADMIN_URL ?? '').trim(),
    supplierLoginUrl: (process.env.PMS_DEMO_SUPPLIER_URL ?? '').trim(),
    ttlDays: positiveNumber(
      process.env.PMS_DEMO_TTL_DAYS,
      7,
      'PMS_DEMO_TTL_DAYS',
    ),
    rateLimitSeconds: positiveNumber(
      process.env.PMS_DEMO_RATE_LIMIT_SECONDS,
      120,
      'PMS_DEMO_RATE_LIMIT_SECONDS',
    ),
    maxPerDay: positiveNumber(
      process.env.PMS_DEMO_MAX_PER_DAY,
      5,
      'PMS_DEMO_MAX_PER_DAY',
    ),
    blockDisposable:
      (process.env.PMS_DEMO_BLOCK_DISPOSABLE ?? 'true') === 'true',
    supportEmail: (process.env.PMS_DEMO_SUPPORT_EMAIL ?? '').trim(),
    buyerTenantId: (process.env.PMS_DEMO_BUYER_TENANT_ID ?? '').trim(),
    supplierTenantId: (process.env.PMS_DEMO_SUPPLIER_TENANT_ID ?? '').trim(),
    mail: {
      provider: (() => {
        const raw = (process.env.MAIL_PROVIDER ?? 'console').toLowerCase();
        if (raw === 'smtp' || raw === 'resend' || raw === 'console') return raw;
        throw new Error('MAIL_PROVIDER must be console | smtp | resend');
      })(),
      from: (process.env.MAIL_FROM ?? 'PMS Demo <noreply@localhost>').trim(),
      resendApiKey: (process.env.RESEND_API_KEY ?? '').trim(),
      smtp: {
        host: (process.env.MAIL_SMTP_HOST ?? '').trim(),
        port: Number(process.env.MAIL_SMTP_PORT ?? 587),
        user: (process.env.MAIL_SMTP_USER ?? '').trim(),
        pass: (process.env.MAIL_SMTP_PASS ?? '').trim(),
        secure: (process.env.MAIL_SMTP_SECURE ?? 'false') === 'true',
      },
    },
  },
});
