#!/usr/bin/env node
/**
 * scripts/sync-github-contributions.mjs
 *
 * Scrapes real-time contribution calendar data directly from GitHub public profile.
 * Does not require GITHUB_TOKEN and does not depend on cached third-party APIs.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.resolve(__dirname, "../apps/web/src/data/github-contributions.json");

const username = "d1vyanshu-kumar";

export async function fetchLiveContributions(user = username) {
  const url = `https://github.com/users/${user}/contributions`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)",
      Accept: "text/html,application/xhtml+xml",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`GitHub responded with ${res.status}: ${res.statusText}`);
  }

  const html = await res.text();

  // 1. Total contribution count
  const countMatch = html.match(/id="js-contribution-activity-description"[^>]*>\s*([0-9,]+)\s*contributions/i);
  const total = countMatch ? parseInt(countMatch[1].replace(/,/g, ""), 10) : 0;

  // 2. Map tooltips (id -> count)
  const tooltips = new Map();
  const tipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  let tm;
  while ((tm = tipRegex.exec(html)) !== null) {
    const tipText = tm[2].trim();
    const countM = tipText.match(/^([0-9]+)\s+contribution/);
    const count = countM ? parseInt(countM[1], 10) : 0;
    tooltips.set(tm[1], count);
  }

  // 3. Parse day cells
  const cellRegex = /<td[^>]*class="[^"]*ContributionCalendar-day[^"]*"[^>]*>/g;
  let cm;
  const days = [];
  while ((cm = cellRegex.exec(html)) !== null) {
    const tag = cm[0];
    const dateM = tag.match(/data-date="([^"]+)"/);
    const levelM = tag.match(/data-level="([^"]+)"/);
    const idM = tag.match(/id="([^"]+)"/);
    if (!dateM || !levelM) continue;

    const date = dateM[1];
    const level = parseInt(levelM[1], 10);
    const id = idM ? idM[1] : null;
    const count = id && tooltips.has(id) ? tooltips.get(id) : (level > 0 ? 1 : 0);

    days.push({ date, count, level });
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  return {
    total: {
      lastYear: total,
    },
    contributions: days,
  };
}

async function run() {
  try {
    console.log(`[sync-github-contributions] Fetching live contributions for ${username}...`);
    const data = await fetchLiveContributions();
    console.log(`[sync-github-contributions] Fetched ${data.total.lastYear} contributions across ${data.contributions.length} days.`);

    fs.writeFileSync(outputPath, JSON.stringify(data, null, 2) + "\n");
    console.log(`[sync-github-contributions] Wrote updated data to ${outputPath}`);
  } catch (err) {
    console.error(`[sync-github-contributions] Error:`, err);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run();
}
