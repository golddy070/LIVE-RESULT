# LIVE RESULT Emergency Backup System — deployment notes

This feature is staged on the `emergency-backup-system` branch. It is not active on the public website until the database migration, Edge Function, secrets, and cron job are installed.

## Safety behavior

- Uses each market's existing `active` and `daysPerWeek` fields from `live_result_data`.
- 5-day markets run Monday–Friday; 6-day markets Monday–Saturday; 7-day markets Monday–Sunday.
- Paused markets and weekly off-days are skipped before a backup is selected. Off-days do not consume a weekly result.
- The market-day date follows the existing 02:00 IST boundary: before 02:00 belongs to the previous date.
- Each market gets one randomly selected weekly result without replacement.
- Opening and closing fallback stages use their independent configured delays.
- A manual publish through the admin Market Details, Admin Quick Result Update, or floating Quick Update calls the atomic manual-result RPC. That locks the whole market-day and prevents both emergency stages from publishing afterward.
- Database row locking serializes the emergency scheduler with manual publishing.

## Install order

1. In Supabase SQL Editor, run `migrations/202612070001_emergency_scheduler.sql` after the existing `emergency_weekly_results` and `emergency_publish_log` tables have been created.
2. Deploy the function in `functions/emergency-scheduler/index.ts`. The included `config.toml` disables JWT gateway verification because the function checks its own high-entropy `x-emergency-cron-secret` header.
3. In Supabase Edge Function secrets, set `EMERGENCY_CRON_SECRET` to a long random value. Do not put the value in browser code, GitHub, or a chat message. Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions; never expose the service-role key.
4. Ensure the Supabase Vault extension is enabled. Store the function URL and the same cron secret in Vault (replace the placeholder with the exact secret configured in Edge Function secrets):

```sql
select vault.create_secret(
  'https://mazmpqbenduljkklkstm.supabase.co/functions/v1/emergency-scheduler',
  'emergency_function_url'
);

select vault.create_secret(
  'REPLACE_WITH_THE_SAME_LONG_RANDOM_SECRET',
  'emergency_cron_secret'
);
```

5. Schedule the function once per minute:

```sql
select cron.schedule(
  'live-result-emergency-every-minute',
  '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'emergency_function_url' limit 1),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-emergency-cron-secret',
        (select decrypted_secret from vault.decrypted_secrets where name = 'emergency_cron_secret' limit 1)
      ),
      body := '{}'::jsonb
    );
  $job$
);
```

## Before enabling a market

- Save exactly seven unique backup values in `000-00-000` format in the new Emergency Backup admin panel.
- Confirm the market's normal opening/closing times, active state, and working-day setting in Market Settings.
- Keep Emergency Enabled off until the migration, function, secrets, and cron schedule have all been verified.
- Because this scheduler is intentionally restricted to BAGHYASHREE, SOLAPUR DAY and SOLAPUR NIGHT, do not use or add a separate test market. Keep all three emergency switches OFF while validating deployment, authentication, scheduler responses, logs, and manual-result locks. For a live publishing test, use one of these three markets only after explicit approval, with a controlled test window and a known-safe result pool. Confirm the opening and closing stages, log records, public result/chart output, and manual-lock behavior before enabling normal emergency operation.

## Operational checks

- Cron jobs: inspect `cron.job` for `live-result-emergency-every-minute`.
- HTTP requests: inspect `net._http_response` for recent function responses.
- Per-market execution: inspect `emergency_publish_log`.
- Manual locks: inspect `emergency_market_day_locks`.

To remove the schedule, run:

```sql
select cron.unschedule('live-result-emergency-every-minute');
```

Do not enable live emergency publishing until the manual-result paths have been verified end to end and an explicitly approved controlled live test on one of the three configured markets has passed.
