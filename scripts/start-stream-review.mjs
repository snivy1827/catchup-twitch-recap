import path from 'node:path';
process.env.PORT='3018';
process.env.CATCHUP_DATA_DIR=path.resolve('review/global-ai-2026/stream-session');
process.env.PUBLISH_DELAY_SECONDS='0';
process.env.SESSION_BUDGET_USD='0.25';
await import('../src/server.mjs');
