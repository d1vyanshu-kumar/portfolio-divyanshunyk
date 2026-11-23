/**
 * Cloudflare Pages edge function: /api/github-prs
 *
 * Real-time GitHub PR & Issue sync for the portfolio archive.
 * Resilient 3.5s timeout (covering headers + body) prevents worker hanging and 522 connection timeouts.
 */

const USERNAME = "d1vyanshu-kumar";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// Resilient fallback baseline stats if GitHub search API rate limits or times out
const FALLBACK_PR_PAYLOAD = {
  _source: "fallback-cache",
  _fetchedAt: "2026-11-23T06:00:00.000Z",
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
      id: 2849182390,
      number: 5,
      title: "Add website link to host deployment showcase",
      repo: "kmos/debezium.github.io",
      url: "https://github.com/kmos/debezium.github.io/pull/5",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-11-15T21:26:17Z",
      closedAt: "2026-11-15T21:26:17Z",
    },
    {
      id: 2849182391,
      number: 1315,
      title: "debezium/dbz#2632 Add blog post on host-based pipeline deployment for Debezium Platform",
      repo: "debezium/debezium.github.io",
      url: "https://github.com/debezium/debezium.github.io/pull/1315",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-11-03T10:16:19Z",
      closedAt: "2026-11-03T10:16:19Z",
    },
    {
      id: 2849182392,
      number: 497,
      title: "Add local host deployment example for Debezium Platform",
      repo: "debezium/debezium-examples",
      url: "https://github.com/debezium/debezium-examples/pull/497",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-10-30T04:11:38Z",
      closedAt: "2026-10-30T04:11:38Z",
    },
    {
      id: 2849182393,
      number: 630,
      title: "debezium/dbz#2888 Synchronize host pipeline lifecycle status",
      repo: "debezium/debezium-platform",
      url: "https://github.com/debezium/debezium-platform/pull/630",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-10-27T15:47:19Z",
      closedAt: "2026-10-27T15:47:19Z",
    },
    {
      id: 2849182394,
      number: 522,
      title: "debezium/dbz#2860 Add Ansible tooling to Conductor images",
      repo: "debezium/container-images",
      url: "https://github.com/debezium/container-images/pull/522",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-10-27T11:31:43Z",
      closedAt: "2026-10-27T11:31:43Z",
    },
    {
      id: 2849182395,
      number: 4463,
      title: "Responsive breakpoint fix for Headlamp cluster dashboard",
      repo: "kubernetes-sigs/headlamp",
      url: "https://github.com/kubernetes-sigs/headlamp/pull/4463",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-09-12T14:20:00Z",
      closedAt: "2026-09-18T18:00:00Z",
    },
    {
      id: 2849182396,
      number: 3,
      title: "feat: Dockerize Angular frontend with Nginx reverse proxy",
      repo: "d1vyanshu-kumar/microservices-shop-frontend-master",
      url: "https://github.com/d1vyanshu-kumar/microservices-shop-frontend-master/pull/3",
      state: "MERGED",
      isPr: true,
      createdAt: "2026-09-24T16:49:48Z",
      closedAt: "2026-09-24T16:49:48Z",
    },
  ],
};

async function matchCache(request) {
  if (typeof caches === "undefined" || !caches.default) return null;
  try {
    const url = new URL(request.url);
    const cacheKey = new Request(`${url.origin}${url.pathname}`, { method: "GET" });
    const cached = await caches.default.match(cacheKey);
    if (!cached) return null;

    const headers = new Headers(cached.headers);
    headers.set("X-Cache", "HIT");
    return new Response(cached.body, {
      status: cached.status,
      statusText: cached.statusText,
      headers,
    });
  } catch {
    return null;
  }
}

function putCache(context, request, response) {
  if (typeof caches === "undefined" || !caches.default || !context?.waitUntil) return;
  try {
    const url = new URL(request.url);
    const cacheKey = new Request(`${url.origin}${url.pathname}`, { method: "GET" });
    context.waitUntil(caches.default.put(cacheKey, response.clone()));
  } catch {}
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestHead(context) {
  const cached = await matchCache(context.request);
  if (cached) {
    const headers = new Headers(cached.headers);
    headers.set("X-Cache", "HIT");
    return new Response(null, { status: cached.status, headers });
  }
  return new Response(null, {
    status: 200,
    headers: {
      ...JSON_HEADERS,
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      "X-Cache": "MISS",
    },
  });
}

export async function onRequestGet(context) {
  const cached = await matchCache(context.request);
  if (cached) {
    return cached;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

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

    const res = await fetch(searchUrl, {
      headers,
      signal: controller.signal,
    });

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

    const response = new Response(JSON.stringify(payload), {
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        "X-Cache": "MISS",
      },
    });
    putCache(context, context.request, response);
    return response;
  } catch (_err) {
    return new Response(JSON.stringify(FALLBACK_PR_PAYLOAD), {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}
