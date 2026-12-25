import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

export const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

// Yerel Supabase'in adresleri ve anahtarları çalışma anında alınır, repoya yazılmaz.
const status = JSON.parse(
  execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL('node_modules/supabase/dist/supabase.js', import.meta.url)),
      'status', '-o', 'json', '--workdir', repoRoot,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  ),
);

// Yönetici bağlantısı: yalnızca hazırlık yapmak ve gerçek sonucu denetlemek için.
export const db = new pg.Pool({ connectionString: status.DB_URL, max: 8 });

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const anonClient = () => createClient(status.API_URL, status.ANON_KEY, options);

/** Gerçek Auth üzerinden kayıt olmuş bir kullanıcı ve onun istemcisi. */
export async function newUser() {
  const client = anonClient();
  const email = `${randomUUID()}@example.test`;
  const password = randomUUID();
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  return { id: data.user.id, email, password, client };
}

export const futureDate = () => new Date(Date.now() + 7 * 86_400_000).toISOString();
