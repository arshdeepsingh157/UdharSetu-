import fs from 'fs';
import { Client } from 'pg';

function loadEnv(path = '.env') {
  const content = fs.readFileSync(path, 'utf8');
  const lines = content.split(/\r?\n/);
  const env = {};
  for (const line of lines) {
    const m = line.match(/^\s*([^#=\s]+)=(.*)$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

(async () => {
  const env = loadEnv('../../.env');
  const client = new Client({ connectionString: env.DATABASE_URL });
  try {
    await client.connect();
    const res = await client.query('SELECT id,email,first_name,last_name,profile_image_url,created_at,updated_at FROM users LIMIT 5');
    console.log('rows:', res.rows);
  } catch (err) {
    console.error('err:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
})();
