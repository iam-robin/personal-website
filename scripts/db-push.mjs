/**
 * Brings the tables of the live database in line with db/config.ts.
 *
 *   npm run db:push -- --dry-run   shows the statements, changes nothing
 *   npm run db:push                runs them
 *
 * Astro 7 dropped the `astro db` commands together with @astrojs/db. The
 * package still works and still has the push in it, so this calls it directly.
 * It stops by itself if a change would lose data. Reads ASTRO_DB_REMOTE_URL
 * and ASTRO_DB_APP_TOKEN from .env. Push before deploying code that needs the
 * new schema: the build reads the live tables.
 */
import { cmd as push } from "../node_modules/@astrojs/db/dist/core/cli/commands/push/index.js";
import { resolveDbConfig } from "../node_modules/@astrojs/db/dist/core/load-file.js";

const dryRun = process.argv.includes("--dry-run");
const { dbConfig } = await resolveDbConfig({ root: new URL("../", import.meta.url), integrations: [] });

if (dryRun) console.log("Dry run, nothing will be changed.");
await push({ dbConfig, flags: { dryRun } });
if (dryRun) console.log("That was the dry run. Nothing was changed.");
