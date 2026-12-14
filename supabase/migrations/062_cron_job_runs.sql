-- Migration 062: Track successful cron job runs (e.g. biweekly tutor reminders)

CREATE TABLE IF NOT EXISTS cron_job_runs (
  job_key TEXT PRIMARY KEY,
  last_success_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE cron_job_runs ENABLE ROW LEVEL SECURITY;

-- No policies for authenticated users — only service role (cron) should access this table.
COMMENT ON TABLE cron_job_runs IS 'Last successful run timestamps for scheduled jobs (service role only)';
