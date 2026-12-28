import postgres from 'postgres';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const globals = globalThis as unknown as { sql?: postgres.Sql };

export const sql = (globals.sql ??= postgres(
  process.env.DATABASE_URL ?? 'postgres://letsgather:letsgather@localhost:5432/letsgather',
  { max: 10, onnotice: () => {} },
));

/** Runs any new db/*.sql file once, in name order. Safe if two copies of the app start together. */
export async function migrate() {
  const dir = path.join(process.cwd(), 'db');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(72419)`;
    await tx`create table if not exists migrations (name text primary key, run_at timestamptz not null default now())`;
    const done = new Set((await tx`select name from migrations`).map((r) => r.name));
    for (const file of files) {
      if (done.has(file)) continue;
      await tx.unsafe(await readFile(path.join(dir, file), 'utf8'));
      await tx`insert into migrations (name) values (${file})`;
      console.log(`[db] ran ${file}`);
    }
  });
}
