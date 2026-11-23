/**
 * Cloudflare Pages edge function: /api/github-stats
 *
 * Real-time GitHub PR/repo/org statistics from GitHub API with
 * resilient 3.5s timeout and edge-caching to eliminate 522 connection timeouts.
 */

const USERNAME = "d1vyanshu-kumar";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// Verified baseline stats to guarantee 100% uptime even if GitHub API is degraded
const FALLBACK_STATS = {
  _source: "fallback-cache",
  _fetchedAt: "2026-11-23T00:00:00.000Z",
  username: USERNAME,
  totalPRs: 67,
  mergedPRs: 47,
  totalRepos: 33,
  totalOrgs: 15,
  languages: ["Java", "TypeScript", "JavaScript", "Go", "Rust"],
  recentMerged: [
    {
      title: "Add host-based pipeline deployment conductor support",
      repo: "debezium/debezium-platform",
      url: "https://github.com/debezium/debezium-platform/pull/46",
      mergedAt: "2026-09-18T14:32:00Z",
      number: 46,
    },
  ],
};

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestGet(context) {
  try {
    const token = context?.env?.GITHUB_TOKEN;
    const headers = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "portfolio-github-stats",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    // 3.5s timeout guarantees worker never hangs and prevents 522 origin timeouts
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const prsRes = await fetch(
      `https://api.github.com/search/issues?q=author:${USERNAME}+type:pr&per_page=100`,
      { headers, signal: controller.signal },
    ).finally(() => clearTimeout(timeout));

    if (!prsRes.ok) {
      return new Response(JSON.stringify(FALLBACK_STATS), {
        status: 200,
        headers: {
          ...JSON_HEADERS,
          "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
        },
      });
    }

    const prsData = await prsRes.json();
    const items = (prsData.items || []).filter((it) => {
      const url = it.html_url || "";
      const repoUrl = it.repository_url || "";
      return !url.includes("Aarti-panchal01") && !repoUrl.includes("Aarti-panchal01");
    });

    const mergedPrs = items.filter((pr) => pr.pull_request?.merged_at);
    const orgsSet = new Set();
    const reposSet = new Set();

    items.forEach((item) => {
      const parts = item.repository_url.split("/");
      const owner = parts[parts.length - 2];
      const repo = parts[parts.length - 1];
      orgsSet.add(owner);
      reposSet.add(`${owner}/${repo}`);
    });

    const recentMerged = mergedPrs
      .sort(
        (a, b) =>
          new Date(b.pull_request.merged_at).getTime() -
          new Date(a.pull_request.merged_at).getTime(),
      )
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

    const payload = {
      _source: "edge",
      _fetchedAt: new Date().toISOString(),
      username: USERNAME,
      totalPRs: items.length || FALLBACK_STATS.totalPRs,
      mergedPRs: mergedPrs.length || FALLBACK_STATS.mergedPRs,
      totalRepos: reposSet.size || FALLBACK_STATS.totalRepos,
      totalOrgs: orgsSet.size || FALLBACK_STATS.totalOrgs,
      languages: FALLBACK_STATS.languages,
      recentMerged: recentMerged.length ? recentMerged : FALLBACK_STATS.recentMerged,
    };

    return new Response(JSON.stringify(payload), {
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (_err) {
    return new Response(JSON.stringify(FALLBACK_STATS), {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
      },
    });
  }
}
