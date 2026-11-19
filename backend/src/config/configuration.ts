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
  };
  logLevel: string;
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
};

const testDefaults = process.env.NODE_ENV === 'test';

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
  },
  logLevel: process.env.LOG_LEVEL ?? 'info',
  auth: {
    accessSecret:
      process.env.JWT_ACCESS_SECRET ??
      (testDefaults
        ? 'test-access-secret-min-32-chars-long!!'
        : 'change-me-access-secret-min-32-chars'),
    refreshSecret:
      process.env.JWT_REFRESH_SECRET ??
      (testDefaults
        ? 'test-refresh-secret-min-32-chars-long!'
        : 'change-me-refresh-secret-min-32-chars'),
    accessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
    refreshTtlSeconds: Number(process.env.JWT_REFRESH_TTL_SECONDS ?? 604_800),
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 12),
  },
  storage: {
    uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  },
});
