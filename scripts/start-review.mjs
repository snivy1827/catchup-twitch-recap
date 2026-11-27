import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.env.PORT='3017';
process.env.CATCHUP_DATA_DIR=path.join(root,'review/global-ai-2026/session');
process.env.CATCHUP_REVIEW_DIR=path.join(root,'evaluation/scenes');
process.env.PUBLISH_DELAY_SECONDS='0';
// A separate, small application budget; never change the existing .env.
process.env.SESSION_BUDGET_USD='0.20';
await import('../src/server.mjs');
