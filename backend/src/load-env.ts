import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';

// Must run before AppModule is imported. registerQueue() reads REDIS_URL
// while the module graph is loading, which is before ConfigModule.forRoot().
loadEnv({ path: resolve(__dirname, '../.env') });
