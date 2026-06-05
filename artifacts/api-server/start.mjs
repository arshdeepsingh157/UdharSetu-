import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

console.log('start.mjs loaded .env, DATABASE_URL=', process.env.DATABASE_URL);

// Load the built server after dotenv is applied
await import('./dist/index.mjs');
