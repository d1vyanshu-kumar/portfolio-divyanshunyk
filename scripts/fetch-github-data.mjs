#!/usr/bin/env node
/**
 * scripts/fetch-github-data.mjs
 *
 * Fetches open source contribution data from GitHub API.
 * Reads GITHUB_TOKEN from the environment.
 * If GITHUB_TOKEN is not set, exits cleanly without failing or overwriting seed data.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.resolve(__dirname, "../apps/web/src/data/github.json");
const openSourcePath = path.resolve(__dirname, "../apps/web/src/data/open-source.ts");

const token = process.env.GITHUB_TOKEN;

async function fetchPaginatedSearch(query, headers) {
  const baseUrl = `https://api.github.com/search/issues?q=${encodeURIComponent(query)}&sort=created&order=desc&per_page=100`;
  const firstRes = await fetch(`${baseUrl}&page=1`, { headers });
  if (!firstRes.ok) {
    throw new Error(`GitHub API returned status ${firstRes.status}: ${firstRes.statusText}`);
  }
  const firstData = await firstRes.json();
  const collected = [...(firstData.items || [])];
  const totalCount = Number(firstData.total_count) || collected.length;
  const totalPages = Math.min(Math.ceil(totalCount / 100), 5);

  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        fetch(`${baseUrl}&page=${i + 2}`, { headers }).then((r) => (r.ok ? r.json() : null)),
      ),
    );
    for (const pageData of rest) {
      if (pageData && Array.isArray(pageData.items)) {
        collected.push(...pageData.items);
      }
    }
  }

  const seen = new Set();
  return collected.filter((it) => {
    if (!it || seen.has(it.id)) return false;
    seen.add(it.id);
    const url = it.html_url || "";
    const repoUrl = it.repository_url || "";
    return !url.includes("Aarti-panchal01") && !repoUrl.includes("Aarti-panchal01");
  });
}

async function fetchGitHubData() {
  const username = "d1vyanshu-kumar";
  const headers = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "portfolio-build-script",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else {
    console.log(
      "[fetch-github-data] GITHUB_TOKEN not found; using unauthenticated public search API.",
    );
  }

  try {
    const [prItems, allItems] = await Promise.all([
      fetchPaginatedSearch(`author:${username} type:pr`, headers),
      fetchPaginatedSearch(`author:${username}`, headers),
    ]);

    const mergedPrs = prItems.filter((pr) => pr.pull_request?.merged_at);
    const orgsSet = new Set();
    const reposSet = new Set();

    prItems.forEach((item) => {
      const parts = item.repository_url.split("/");
      const owner = parts[parts.length - 2];
      const repo = parts[parts.length - 1];
      orgsSet.add(owner);
      reposSet.add(`${owner}/${repo}`);
    });

    const recentMerged = mergedPrs
      .sort((a, b) => new Date(b.pull_request.merged_at) - new Date(a.pull_request.merged_at))
      .slice(0, 8)
      .map((pr) => {
        const parts = pr.repository_url.split("/");
        return {
          title: pr.title,
          repo: `${parts[parts.length - 2]}/${parts[parts.length - 1]}`,
          url: pr.html_url,
          mergedAt: pr.pull_request.merged_at,
          number: pr.number,
        };
      });

    const output = {
      _source: "api",
      _fetchedAt: new Date().toISOString(),
      username,
      totalPRs: prItems.length,
      mergedPRs: mergedPrs.length,
      totalRepos: reposSet.size,
      totalOrgs: orgsSet.size,
      languages: ["Java", "TypeScript", "JavaScript", "Go", "Rust"],
      repos: Array.from(reposSet),
      orgs: Array.from(orgsSet).map((name) => ({ name })),
      recentMerged,
    };

    fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + "\n");
    console.log(`[fetch-github-data] Successfully updated ${outputPath}`);

    if (allItems.length > 0) {
      const merged = [];
      const open = [];
      const closed = [];

      for (const it of allItems) {
        const isPr = "pull_request" in it;
        const kind = isPr ? "pr" : "issue";
        const isMerged = Boolean(it.pull_request?.merged_at);
        const state = isPr && isMerged ? "MERGED" : it.state === "open" ? "OPEN" : "CLOSED";
        const parts = it.repository_url.split("/");
        const org = parts[parts.length - 2];
        const repoName = parts[parts.length - 1];
        const entry = {
          id: `${kind}-${it.id}`,
          kind,
          title: it.title,
          repo: `${org}/${repoName}`,
          url: it.html_url,
          state,
          org,
          number: it.number,
          createdAt: it.created_at,
          closedAt: isMerged ? it.pull_request.merged_at : it.closed_at || null,
        };
        if (state === "MERGED") merged.push(entry);
        else if (state === "OPEN") open.push(entry);
        else closed.push(entry);
      }

      const tsContent = `export type ContributionKind = "pr" | "issue";
export type ContributionState = "MERGED" | "OPEN" | "CLOSED";

export interface OpenSourceItem {
  id: string;
  kind: ContributionKind;
  title: string;
  repo: string;
  url: string;
  state: ContributionState;
  org: string;
  number: number;
  createdAt?: string;
  closedAt?: string | null;
}

// Full lists categorized by status
export const mergedContributions: OpenSourceItem[] = ${JSON.stringify(merged, null, 2)};
export const openContributions: OpenSourceItem[] = ${JSON.stringify(open, null, 2)};
export const closedContributions: OpenSourceItem[] = ${JSON.stringify(closed, null, 2)};

// Legacy export for backwards compatibility
export const openSourcePRs = mergedContributions;
`;
      fs.writeFileSync(openSourcePath, tsContent);
      console.log(
        `[fetch-github-data] Successfully updated ${openSourcePath} (${allItems.length} items: ${merged.length} merged, ${open.length} open, ${closed.length} closed)`,
      );
    }
  } catch (err) {
    console.warn(
      `[fetch-github-data] Failed to refresh live data: ${err.message}. Retaining seed.`,
    );
  }
}

fetchGitHubData();
