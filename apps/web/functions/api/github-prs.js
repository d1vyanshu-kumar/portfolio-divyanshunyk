/**
 * apps/web/functions/api/github-prs.js
 *
 * Cloudflare Pages edge function: /api/github-prs
 *
 * Real-time GitHub PR & Issue sync for the portfolio archive.
 * Queries GitHub Search API for all pull requests and issues authored
 * by d1vyanshu-kumar, returning a unified, sorted list with live statuses.
 *
 * Uses GITHUB_TOKEN (from Cloudflare Pages environment variables) when available
 * for higher rate limits (30 req/min vs 10 req/min) and private repo access.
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

export async function onRequestGet(context) {
  try {
    const token = context?.env?.GITHUB_TOKEN;

    const headers = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "portfolio-github-prs-sync",
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    // Search for all PRs and Issues authored by the user, newest first
    const searchUrl = `https://api.github.com/search/issues?q=author:${USERNAME}&sort=created&order=desc&per_page=100`;

    const res = await fetch(searchUrl, { headers });

    if (!res.ok) {
      const remaining = res.headers.get("X-RateLimit-Remaining");
      const resetAt = res.headers.get("X-RateLimit-Reset");
      return new Response(
        JSON.stringify({
          error: `GitHub API ${res.status}: ${res.statusText}`,
          rateLimit: { remaining, resetAt },
        }),
        {
          status: res.status === 403 ? 429 : 502,
          headers: {
            ...JSON_HEADERS,
            "Cache-Control": "public, max-age=60, s-maxage=60",
          },
        },
      );
    }

    const data = await res.json();
    // Exclude specified personal/private repositories from portfolio showcase
    const rawItems = (data.items || []).filter((it) => {
      const url = it.html_url || "";
      const repoUrl = it.repository_url || "";
      return !url.includes("Aarti-panchal01") && !repoUrl.includes("Aarti-panchal01");
    });

    const orgsSet = new Set();
    const reposSet = new Set();
    let mergedCount = 0;
    let openCount = 0;
    let closedCount = 0;

    const items = rawItems.map((it) => {
      const isPr = "pull_request" in it;
      const isMerged = Boolean(it.pull_request?.merged_at);

      let state = "CLOSED";
      if (isPr && isMerged) {
        state = "MERGED";
        mergedCount++;
      } else if (it.state === "open") {
        state = "OPEN";
        openCount++;
      } else {
        state = "CLOSED";
        closedCount++;
      }

      const parts = it.repository_url.split("/");
      const org = parts[parts.length - 2];
      const repoName = parts[parts.length - 1];
      const repo = `${org}/${repoName}`;

      orgsSet.add(org);
      reposSet.add(repo);

      return {
        id: `${isPr ? "pr" : "issue"}-${it.id}`,
        kind: isPr ? "pr" : "issue",
        title: it.title,
        repo,
        url: it.html_url,
        state,
        org,
        number: it.number,
        createdAt: it.created_at,
        closedAt: it.closed_at || null,
      };
    });

    const payload = {
      _source: token ? "github-api-authenticated" : "github-api-public",
      _fetchedAt: new Date().toISOString(),
      username: USERNAME,
      total: items.length,
      totalOrgs: orgsSet.size,
      totalRepos: reposSet.size,
      stats: {
        merged: mergedCount,
        open: openCount,
        closed: closedCount,
      },
      items,
    };

    return new Response(JSON.stringify(payload), {
      headers: {
        ...JSON_HEADERS,
        // Cache at edge for 5 minutes, serve stale up to 15 minutes while revalidating
        "Cache-Control":
          "public, max-age=300, s-maxage=300, stale-while-revalidate=900",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=60, s-maxage=60",
      },
    });
  }
}

