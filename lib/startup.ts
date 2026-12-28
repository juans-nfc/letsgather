import { runChores } from './chores';
import { migrate } from './db';

export async function startup() {
  // Postgres may still be starting when the app does.
  for (let attempt = 1; ; attempt++) {
    try {
      await migrate();
      break;
    } catch (error) {
      if (attempt === 15) {
        // Stop fully, so Docker starts the app again instead of leaving it up but broken.
        console.error('[db] giving up', error);
        process.exit(1);
      }
      console.log(`[db] not ready, trying again (${(error as Error).message})`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  const tick = () => runChores().catch((e) => console.error('[chores]', e));
  setInterval(tick, 5 * 60_000).unref();
  void tick();
}
