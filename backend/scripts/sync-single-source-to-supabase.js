#!/usr/bin/env node
// Runs one permit source (default: Indonesia Amdalnet) into Supabase.
// Needs minutes, so it runs from GitHub Actions, not from a Vercel function.
// Usage: SUPABASE_URL=.. SUPABASE_KEY=.. node scripts/sync-single-source-to-supabase.js [--source KEY]
const path = require('path');
const fs = require('fs');

const DEFAULT_SOURCE = 'id_amdalnet_announcements';

async function main() {
  const idx = process.argv.indexOf('--source');
  const sourceKey = idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : DEFAULT_SOURCE;
  const sources = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'permit-sources.json'), 'utf8'));
  const sourceConfig = sources.find((s) => s.key === sourceKey);
  if (!sourceConfig) throw new Error(`Source not found: ${sourceKey}`);

  const supabase = require('../supabaseClient');
  const { runSingleSourceSync } = require('../permitScheduler');
  const stats = await runSingleSourceSync(supabase, sourceConfig, {
    trigger: 'github-actions-slow',
    fetchTimeoutMs: Number(process.env.SOURCE_TIMEOUT_MS) || 240000,
  });

  console.log(JSON.stringify({
    source: sourceKey,
    fetched: stats.fetched,
    inserted: stats.inserted,
    updated: stats.updated,
    skipped: stats.skipped,
    errors: stats.errors,
    durationMs: stats.durationMs,
    errorMessages: stats.errorMessages.slice(0, 3),
  }));
  if (stats.errors > 0 && stats.inserted + stats.updated === 0) process.exit(1);
}

main().then(() => process.exit(0), (e) => {
  console.error(String(e.message || e));
  process.exit(1);
});
