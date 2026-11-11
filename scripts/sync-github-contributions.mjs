#!/usr/bin/env node
/**
 * scripts/sync-github-contributions.mjs
 *
 * Fetches contribution calendar data from GitHub.
 * Uses GraphQL API if GITHUB_TOKEN is set, otherwise scrapes the public profile.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.resolve(__dirname, "../apps/web/src/data/github-contributions.json");

const username = "d1vyanshu-kumar";

async function fetchViaGraphQL(token) {
  const now = new Date();
  const to = now.toISOString();
  const from = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000).toISOString();

  // restrictedContributionsCount = private contributions not shown publicly
  // Adding it to totalContributions matches the count the user sees when logged in
  const query = `query($username: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $username) {
      contributionsCollection(from: $from, to: $to) {
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }`;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "portfolio-sync-script",
    },
    body: JSON.stringify({
      query,
      variables: { username, from, to },
    }),
  });

  if (!res.ok) throw new Error(`GraphQL API returned ${res.status}`);

  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0].message);

  const collection = json?.data?.user?.contributionsCollection;
  if (!collection) throw new Error("No calendar data in response");

  const calendar = collection.contributionCalendar;
  if (!calendar) throw new Error("No calendar in collection");

  const privateCount = collection.restrictedContributionsCount ?? 0;

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const days = [];
  for (const week of calendar.weeks) {
    for (const day of week.contributionDays) {
      days.push({
        date: day.date,
        count: day.contributionCount,
        level: levelMap[day.contributionLevel] ?? 0,
      });
    }
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  return {
    total: { lastYear: calendar.totalContributions + privateCount },
    contributions: days,
  };
}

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

  const countMatch = html.match(/id="js-contribution-activity-description"[^>]*>\s*([0-9,]+)\s*contributions/i);
  const total = countMatch ? parseInt(countMatch[1].replace(/,/g, ""), 10) : 0;

  const tooltips = new Map();
  const tipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  let tm;
  while ((tm = tipRegex.exec(html)) !== null) {
    const tipText = tm[2].trim();
    const countM = tipText.match(/^([0-9]+)\s+contribution/);
    const count = countM ? parseInt(countM[1], 10) : 0;
    tooltips.set(tm[1], count);
  }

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
    const token = process.env.GITHUB_TOKEN;
    let data;

    if (token) {
      console.log(`[sync-github-contributions] Using GraphQL API for ${username}...`);
      try {
        data = await fetchViaGraphQL(token);
        console.log(`[sync-github-contributions] GraphQL: ${data.total.lastYear} contributions, ${data.contributions.length} days.`);
      } catch (err) {
        console.warn(`[sync-github-contributions] GraphQL failed: ${err.message}, falling back to HTML scrape`);
        data = null;
      }
    }

    if (!data) {
      console.log(`[sync-github-contributions] Using HTML scrape for ${username}...`);
      data = await fetchLiveContributions();
      console.log(`[sync-github-contributions] Scraped ${data.total.lastYear} contributions across ${data.contributions.length} days.`);
    }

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
