if (process.env.PMS_SEED_USE_POSTGRES !== '1') {
  process.env.NODE_ENV = 'test';
}
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-min-32-chars-long!!';
// E2e runs locally; trust X-Forwarded-For so login-IP tests can spoof client IPs.
process.env.TRUST_PROXY ??= 'true';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-min-32-chars-long!';
