// Runs before any source module is imported. dotenv never overrides variables that
// are already set, so these keep tests away from real services listed in .env.
process.env.NODE_ENV = 'test';
process.env.ENABLE_REDIS = 'false';
for (const key of ['SMTP_HOST', 'SMTP_SERVER', 'SMTP_USER', 'SMTP_PASS', 'BREVO_API_KEY']) {
  process.env[key] = '';
}
process.env.DATABASE_URL = '';
