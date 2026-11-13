/**
 * functions/api/github-stats.js
 *
 * Cloudflare Pages edge function that fetches live GitHub PR/repo/org
 * statistics from the GitHub Search API.
 *
 * Public GitHub Search API — no token needed. Rate limit: 10 searches/min
 * for unauthenticated requests, which is plenty for an edge-cached endpoint.
 *
 * Cache: 1 hour at the edge, stale-while-revalidate for 2 hours.
 * This means visitors always see data ≤ 1 hour old, and the GitHub API
 * gets hit at most ~24 times/day.
 */

const USERNAME = "d1vyanshu-kumar";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestGet() {
  try {
    const headers = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "portfolio-github-stats",
    };

    // Search for all PRs authored by user (public, no token needed)
    const prsRes = await fetch(
      `https://api.github.com/search/issues?q=author:${USERNAME}+type:pr&per_page=100`,
      { headers },
    );

    if (!prsRes.ok) {
      // Return a meaningful error with rate-limit info
      const remaining = prsRes.headers.get("X-RateLimit-Remaining");
      const resetAt = prsRes.headers.get("X-RateLimit-Reset");
      return new Response(
        JSON.stringify({
          error: `GitHub API ${prsRes.status}: ${prsRes.statusText}`,
          rateLimit: { remaining, resetAt },
        }),
        {
          status: 502,
          headers: {
            ...JSON_HEADERS,
            // Even on error, cache briefly to avoid hammering a rate-limited API
            "Cache-Control": "public, max-age=300, s-maxage=300",
          },
        },
      );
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

    // Build recent merged PRs for the activity feed (last 8)
    const recentMerged = mergedPrs
      .sort(
        (a, b) =>
          new Date(b.pull_request.merged_at) -
          new Date(a.pull_request.merged_at),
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
      totalPRs: items.length,
      mergedPRs: mergedPrs.length,
      totalRepos: reposSet.size,
      totalOrgs: orgsSet.size,
      languages: ["Java", "TypeScript", "JavaScript", "Go", "Rust"],
      repos: Array.from(reposSet),
      orgs: Array.from(orgsSet).map((name) => ({ name })),
      recentMerged,
    };

    return new Response(JSON.stringify(payload), {
      headers: {
        ...JSON_HEADERS,
        // Cache for 1 hour at the edge. Stale responses served for up to 2 more hours
        // while the edge re-fetches in the background.
        "Cache-Control":
          "public, max-age=3600, s-maxage=3600, stale-while-revalidate=7200",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    });
  }
}

