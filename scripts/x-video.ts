#!/usr/bin/env tsx
// X video workflows CLI for teklrn.com/social.
//
//   scrape  Download highest-bitrate MP4s from X post URLs / accounts,
//           save locally, record metadata in Supabase (duplicates skipped).
//   post    Upload unposted downloads to X (chunked + processing wait),
//           publish with captions, record new post IDs, mirror to /social.
//   delete  Delete X posts (state IDs or raw X post IDs) and clean up the
//           mirrored /social post + local video file. Requires
//           --confirm-delete for live deletes.
//
// Flags: --dry-run (all commands), --confirm-delete (delete),
//        --url <url> (repeatable), --urls <csv>, --id <id> (repeatable),
//        --ids <csv>, --download-dir <path>, --limit <n>, --max-results <n>
//
// Env (from .env.local / .env / shell; never hardcode secrets):
//   X_VIDEO_BEARER_TOKEN                      read-only scraping
//   X_VIDEO_API_KEY/SECRET + ACCESS_TOKEN/SECRET   OAuth1 (post/delete)
//   NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY  state storage
//   SUPABASE_SERVICE_ROLE_KEY                 optional, bypasses RLS on writes
//   X_VIDEO_DOWNLOAD_DIR                      default ./data/x-videos
//   YT_DLP_PATH                               optional yt-dlp fallback binary

import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

// Load .env.local then .env BEFORE importing app modules (supabase.ts reads
// env at module init). Existing shell env wins.
function loadEnvFile(file: string): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?\s*$/);
    if (!m) continue;
    const key = m[1]!;
    let value = (m[2] ?? "").trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnvFile(resolve(process.cwd(), ".env.local"));
loadEnvFile(resolve(process.cwd(), ".env"));

const HELP = `Usage: npm run x-video -- <scrape|post|delete> [options]

 scrape   Download highest-bitrate MP4s from X post URLs/accounts to
          --download-dir (default: $X_VIDEO_DOWNLOAD_DIR or ./data/x-videos)
          and record metadata in Supabase x_video_downloads (dupes skipped).
          npm run x-video -- scrape --url https://x.com/NASA/status/1234567890123456789
          npm run x-video -- scrape --url https://x.com/SpaceX --max-results 20
          npm run x-video -- scrape --interests --max-results 5   (all feed topics)
          npm run x-video -- scrape --dry-run --url https://x.com/i/status/1234567890123456789

 post     Upload unposted downloads to X (chunked; waits for processing),
          publish with caption, record the new X post ID, mirror to /social.
          npm run x-video -- post [--limit 5] [--dry-run]
          npm run x-video -- post --mirror-only   (publish to /social only, no X post)

 delete   Delete X posts by state ID or raw X post ID; removes the mirrored
          /social post and the local video file. LIVE deletes need
          --confirm-delete. Preview with --dry-run first.
          npm run x-video -- delete --dry-run --id 1234567890123456789
          npm run x-video -- delete --confirm-delete --id 1234567890123456789

Common flags: --dry-run  --download-dir <path>
Scrape flags: --url <url> (repeatable)  --urls <csv>  --interests  --max-results <n>
Delete flags: --id <id> (repeatable)  --ids <csv>  --confirm-delete
Post flags:   --limit <n>  --mirror-only
Extras: positional URLs/IDs after the subcommand are accepted too.`;

type Flags = {
  dryRun: boolean;
  confirmDelete: boolean;
  interests: boolean;
  mirrorOnly: boolean;
  urls: string[];
  ids: string[];
  downloadDir?: string;
  limit?: number;
  maxResults?: number;
  positional: string[];
};

function parseArgs(argv: string[]): Flags {
  const flags: Flags = { dryRun: false, confirmDelete: false, interests: false, mirrorOnly: false, urls: [], ids: [], positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const takeValue = () => {
      const inline = arg.match(/^--[^=]+=(.+)$/)?.[1];
      if (inline !== undefined) return inline;
      const next = argv[++i];
      if (next === undefined) throw new Error(`Missing value for ${arg}`);
      return next;
    };
    if (arg === "--dry-run") flags.dryRun = true;
    else if (arg === "--confirm-delete") flags.confirmDelete = true;
    else if (arg === "--interests") flags.interests = true;
    else if (arg === "--mirror-only") flags.mirrorOnly = true;
    else if (arg === "--url") flags.urls.push(takeValue());
    else if (arg === "--urls") flags.urls.push(...takeValue().split(",").map((s) => s.trim()).filter(Boolean));
    else if (arg === "--id") flags.ids.push(takeValue());
    else if (arg === "--ids") flags.ids.push(...takeValue().split(",").map((s) => s.trim()).filter(Boolean));
    else if (arg === "--download-dir") flags.downloadDir = resolve(takeValue());
    else if (arg === "--limit") flags.limit = Number.parseInt(takeValue(), 10);
    else if (arg === "--max-results") flags.maxResults = Number.parseInt(takeValue(), 10);
    else if (arg.startsWith("--")) throw new Error(`Unknown flag: ${arg}\n\n${HELP}`);
    else flags.positional.push(arg);
  }
  if (!flags.downloadDir) {
    flags.downloadDir = resolve(process.env.X_VIDEO_DOWNLOAD_DIR || "data/x-videos");
  }
  return flags;
}

async function main(): Promise<number> {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "--help" || command === "-h" || command === "help") {
    console.log(HELP);
    return command ? 0 : 2;
  }
  const flags = parseArgs(rest);
  const mode = flags.dryRun ? "DRY-RUN" : "LIVE";

  if (command === "scrape") {
    const { interestAccountUrls } = await import("../src/lib/x-video-scraper");
    const urls = [...flags.urls, ...flags.positional, ...(flags.interests ? interestAccountUrls() : [])];
    if (!urls.length) {
      console.error(`scrape needs at least one --url, --interests, or positional URL.\n\n${HELP}`);
      return 2;
    }
    const { scrapeXVideos } = await import("../src/lib/x-video-scraper");
    const results = await scrapeXVideos(urls, {
      dryRun: flags.dryRun,
      downloadDir: flags.downloadDir,
      maxResults: flags.maxResults,
    });
    for (const r of results) {
      const bits = [
        `[${r.status}]`,
        r.sourcePostId ? `post=${r.sourcePostId}` : null,
        r.author ? `author=@${r.author}` : null,
        r.resolution ? `res=${r.resolution}` : null,
        r.bitrate ? `bitrate=${r.bitrate}` : null,
        r.filePath ? `file=${r.filePath}` : null,
        r.error ? `error=${r.error}` : null,
        r.warning ? `warning=${r.warning}` : null,
      ].filter(Boolean).join(" ");
      console.log(bits);
    }
    const failed = results.filter((r) => r.status === "failed").length;
    console.log(JSON.stringify({
      command, mode, total: results.length,
      completed: results.filter((r) => r.status === "completed").length,
      skipped: results.filter((r) => r.status === "skipped").length,
      planned: results.filter((r) => r.status === "planned").length,
      failed, downloadDir: flags.downloadDir, results,
    }, null, 2));
    return failed > 0 && !flags.dryRun ? 1 : 0;
  }

  if (command === "post") {
    const { postUnpostedDownloads, XWorkflowConfigError } = await import("../src/lib/x-video-workflows");
    try {
      const outcome = await postUnpostedDownloads({
        dryRun: flags.dryRun,
        mirrorOnly: flags.mirrorOnly,
        limit: flags.limit,
        downloadDir: flags.downloadDir,
      });
      for (const r of outcome.results) {
        console.log(`[${r.status}] download=${r.downloadId} sourcePost=${r.sourcePostId ?? "-"} author=@${r.author ?? "-"}${r.xPostId ? ` xPost=${r.xPostId}` : ""}${r.socialPostId ? ` socialPost=${r.socialPostId}` : ""}${r.error ? ` error=${r.error}` : ""}${r.warning ? ` warning=${r.warning}` : ""}`);
        if (r.caption) console.log(`  caption: ${r.caption.slice(0, 120)}`);
      }
      console.log(JSON.stringify({ command, mode, ...outcome }, null, 2));
      const failed = outcome.results.filter((r) => r.status === "failed").length;
      return failed > 0 ? 1 : 0;
    } catch (err) {
      if (err instanceof XWorkflowConfigError) {
        console.error(`Configuration error: ${err.message}`);
        return 2;
      }
      throw err;
    }
  }

  if (command === "delete") {
    const ids = [...flags.ids, ...flags.positional];
    if (!ids.length) {
      console.error(`delete needs at least one --id (or positional ID).\n\n${HELP}`);
      return 2;
    }
    if (!flags.dryRun && !flags.confirmDelete) {
      console.error("Refusing live delete without --confirm-delete. Preview first with --dry-run.");
      return 2;
    }
    const { deletePosts, XWorkflowConfigError } = await import("../src/lib/x-video-workflows");
    try {
      const outcome = await deletePosts(ids, {
        dryRun: flags.dryRun,
        confirmDelete: flags.confirmDelete,
        downloadDir: flags.downloadDir,
      });
      for (const r of outcome.results) {
        console.log(`[${flags.dryRun ? "planned" : r.deleted ? "deleted" : "failed"}] input=${r.inputId} xPost=${r.xPostId ?? "-"} statePost=${r.statePostId ?? "-"} socialPost=${r.socialPostId ?? "-"} file=${r.filePath ?? "-"}${r.fileRemoved ? " fileRemoved=true" : ""}${r.error ? ` error=${r.error}` : ""}`);
      }
      console.log(JSON.stringify({ command, mode, ...outcome }, null, 2));
      const failed = outcome.results.filter((r) => !r.deleted && !flags.dryRun).length;
      return failed > 0 ? 1 : 0;
    } catch (err) {
      if (err instanceof XWorkflowConfigError) {
        console.error(`Configuration error: ${err.message}`);
        return 2;
      }
      throw err;
    }
  }

  console.error(`Unknown command: ${command}\n\n${HELP}`);
  return 2;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
