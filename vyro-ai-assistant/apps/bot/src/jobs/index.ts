/**
 * Scheduled jobs on pg-boss (spec section 10). The schedule lives in Postgres, so a restart loses nothing
 * and two bot instances never run the same job twice. If pg-boss cannot start, plain timers take over.
 */
import PgBoss from "pg-boss";
import { DateTime } from "luxon";
import type { App } from "../context.js";
import { saveDailyStats } from "../services/analytics.js";
import { runAbandonedCartJob, runBirthdayJob } from "../services/automations.js";
import { syncCatalog } from "../services/catalog.js";
import { invalidateOffers } from "../services/offers.js";
import { checkOrderPayments } from "../services/payments.js";
import { getAutomationConfig, getSetting, setSetting } from "../services/settings.js";

interface JobDef {
  name: string;
  cron: string;
  everyMs: number;
  run: (app: App) => Promise<unknown>;
}

const BIRTHDAY_LAST_RUN = "automation.birthday.lastRunDate";

/** The birthday job fires once a day, at or after the send time staff set in the dashboard. */
async function birthdayTick(app: App): Promise<void> {
  const cfg = await getAutomationConfig(app, "birthday");
  if (!cfg.enabled) return;
  const now = DateTime.now().setZone(app.cfg.TIMEZONE);
  const today = now.toISODate()!;
  if (now.toFormat("HH:mm") < cfg.sendTime) return;
  if ((await getSetting<string>(app, BIRTHDAY_LAST_RUN, "")) === today) return;
  await setSetting(app, BIRTHDAY_LAST_RUN, today);
  const results = await runBirthdayJob(app);
  app.log.info({ sent: results.filter((r) => r.status === "sent").length, total: results.length }, "Birthday job finished");
}

export const JOBS: JobDef[] = [
  {
    name: "catalog-sync",
    cron: "*/10 * * * *",
    everyMs: 10 * 60_000,
    run: async (app) => {
      const res = await syncCatalog(app);
      invalidateOffers();
      app.log.debug(res, "Catalog synced");
    },
  },
  { name: "birthday", cron: "*/10 * * * *", everyMs: 10 * 60_000, run: birthdayTick },
  { name: "abandoned-cart", cron: "*/15 * * * *", everyMs: 15 * 60_000, run: (app) => runAbandonedCartJob(app) },
  { name: "order-payments", cron: "* * * * *", everyMs: 60_000, run: (app) => checkOrderPayments(app) },
  { name: "daily-stats", cron: "*/30 * * * *", everyMs: 30 * 60_000, run: (app) => saveDailyStats(app) },
];

export interface JobRunner {
  stop(): Promise<void>;
}

async function safely(app: App, job: JobDef): Promise<void> {
  try {
    await job.run(app);
  } catch (err) {
    app.log.error({ job: job.name, err: (err as Error).message }, "Job failed");
  }
}

export async function startJobs(app: App): Promise<JobRunner> {
  try {
    const boss = new PgBoss({ connectionString: app.cfg.DATABASE_URL, schema: "pgboss", max: 3 });
    boss.on("error", (err) => app.log.error({ err: err.message }, "pg-boss error"));
    await boss.start();
    for (const job of JOBS) {
      const queue = `vyro-${job.name}`;
      await boss.createQueue(queue);
      await boss.schedule(queue, job.cron, {}, { tz: app.cfg.TIMEZONE });
      await boss.work(queue, async () => safely(app, job));
    }
    app.log.info({ jobs: JOBS.map((j) => j.name) }, "Jobs scheduled with pg-boss");
    return { stop: () => boss.stop({ graceful: false }) };
  } catch (err) {
    app.log.warn({ err: (err as Error).message }, "pg-boss could not start, using in-process timers");
    const timers = JOBS.map((job) => setInterval(() => void safely(app, job), job.everyMs));
    return {
      async stop() {
        timers.forEach(clearInterval);
      },
    };
  }
}
