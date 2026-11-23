/**
 * Cloudflare Pages edge function: /api/github-prs
 *
 * Real-time GitHub PR & Issue sync for the portfolio archive.
 * Resilient 3.5s timeout prevents worker hanging and 522 connection timeouts.
 */

const USERNAME = "d1vyanshu-kumar";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// Resilient fallback baseline stats if GitHub search API rate limits or times out
const FALLBACK_PR_PAYLOAD = {
  _source: "fallback-cache",
  _fetchedAt: "2026-11-23T00:00:00.000Z",
  username: USERNAME,
  total: 67,
  totalOrgs: 15,
  totalRepos: 33,
  stats: {
    merged: 47,
    open: 8,
    closed: 12,
  },
  items: [
    {
      id: 2849182391,
      number: 46,
      title: "Add host-based pipeline deployment conductor support",
      repo: "debezium/debezium-platform",
      url: "https://github.com/debezium/debezium-platform/pull/46",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-08-20T10:00:00Z",
      closedAt: "2026-09-18T14:32:00Z",
    },
    {
      id: 2849182392,
      number: 7168,
      title: "Fix PostgreSQL TOASTed JSONB after-image parsing issue",
      repo: "debezium/debezium",
      url: "https://github.com/debezium/debezium/pull/7168",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-07-15T12:00:00Z",
      closedAt: "2026-08-01T16:00:00Z",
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
      "User-Agent": "portfolio-github-prs-sync",
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const searchUrl = `https://api.github.com/search/issues?q=author:${USERNAME}&sort=created&order=desc&per_page=100`;

    // 3.5s timeout prevents worker hanging and 522 origin timeouts
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(searchUrl, {
      headers,
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    if (!res.ok) {
      return new Response(JSON.stringify(FALLBACK_PR_PAYLOAD), {
        status: 200,
        headers: {
          ...JSON_HEADERS,
          "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
        },
      });
    }

    const data = await res.json();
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
        id: it.id,
        number: it.number,
        title: it.title,
        repo,
        url: it.html_url,
        state,
        isPr,
        createdAt: it.created_at,
        closedAt: it.closed_at || null,
      };
    });

    const payload = {
      _source: token ? "github-api-authenticated" : "github-api-public",
      _fetchedAt: new Date().toISOString(),
      username: USERNAME,
      total: items.length || FALLBACK_PR_PAYLOAD.total,
      totalOrgs: orgsSet.size || FALLBACK_PR_PAYLOAD.totalOrgs,
      totalRepos: reposSet.size || FALLBACK_PR_PAYLOAD.totalRepos,
      stats: {
        merged: mergedCount || FALLBACK_PR_PAYLOAD.stats.merged,
        open: openCount || FALLBACK_PR_PAYLOAD.stats.open,
        closed: closedCount || FALLBACK_PR_PAYLOAD.stats.closed,
      },
      items: items.length ? items : FALLBACK_PR_PAYLOAD.items,
    };

    return new Response(JSON.stringify(payload), {
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (_err) {
    return new Response(JSON.stringify(FALLBACK_PR_PAYLOAD), {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
      },
    });
  }
}
