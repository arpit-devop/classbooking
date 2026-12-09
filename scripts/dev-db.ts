/**
 * Local Postgres for development and tests, without Docker or an install.
 * Runs a real Postgres 17 (same major as the hosted database) on port 54329,
 * keeping its data in ./.pgdata between runs. Stop it with Ctrl+C.
 */
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";

const PORT = 54329;
const pg = new EmbeddedPostgres({
  databaseDir: "./.pgdata",
  user: "postgres",
  password: "postgres",
  port: PORT,
  persistent: true,
  autoRehydrateSymlinks: true,
});

async function main() {
  const fresh = !existsSync("./.pgdata/PG_VERSION");
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) {
    await pg.createDatabase("classbooking");
    await pg.createDatabase("classbooking_test");
  }
  console.log(`Postgres ready: postgres://postgres:postgres@localhost:${PORT}/classbooking`);
  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
