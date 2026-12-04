/**
 * Cloudflare Pages edge function: /api/github-stats
 *
 * Real-time GitHub PR/repo/org statistics from GitHub API with
 * resilient 3.5s timeout (covering headers + body) and edge-caching.
 */

const USERNAME = "d1vyanshu-kumar";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// Verified baseline stats to guarantee 100% uptime even if GitHub API is degraded
const FALLBACK_STATS = {
  _source: "fallback-cache",
  _fetchedAt: "2026-12-04T12:00:00.000Z",
  username: USERNAME,
  totalPRs: 68,
  mergedPRs: 47,
  totalRepos: 34,
  totalOrgs: 16,
  languages: ["Java", "TypeScript", "JavaScript", "Go", "Rust"],
  recentMerged: [
    {
      title: "Add website link to host deployment showcase",
      repo: "kmos/debezium.github.io",
      url: "https://github.com/kmos/debezium.github.io/pull/5",
      mergedAt: "2026-11-15T21:26:17Z",
      number: 5,
    },
    {
      title: "Add host deployment showcase slides",
      repo: "kmos/debezium.github.io",
      url: "https://github.com/kmos/debezium.github.io/pull/1",
      mergedAt: "2026-11-13T13:11:30Z",
      number: 1,
    },
    {
      title: "debezium/dbz#2632 Add blog post on host-based pipeline deployment for Debezium Platform",
      repo: "debezium/debezium.github.io",
      url: "https://github.com/debezium/debezium.github.io/pull/1315",
      mergedAt: "2026-11-03T10:16:19Z",
      number: 1315,
    },
    {
      title: "Add local host deployment example for Debezium Platform",
      repo: "debezium/debezium-examples",
      url: "https://github.com/debezium/debezium-examples/pull/497",
      mergedAt: "2026-10-30T04:11:38Z",
      number: 497,
    },
    {
      title: "debezium/dbz#2888 Synchronize host pipeline lifecycle status",
      repo: "debezium/debezium-platform",
      url: "https://github.com/debezium/debezium-platform/pull/630",
      mergedAt: "2026-10-27T15:47:19Z",
      number: 630,
    },
    {
      title: "debezium/dbz#2860 Add Ansible tooling to Conductor images",
      repo: "debezium/container-images",
      url: "https://github.com/debezium/container-images/pull/522",
      mergedAt: "2026-10-27T11:31:43Z",
      number: 522,
    },
    {
      title: "feat: Dockerize Angular frontend with Nginx reverse proxy",
      repo: "d1vyanshu-kumar/microservices-shop-frontend-master",
      url: "https://github.com/d1vyanshu-kumar/microservices-shop-frontend-master/pull/3",
      mergedAt: "2026-09-24T16:49:48Z",
      number: 3,
    },
  ],
};

const CACHE_VERSION = "v2";

async function matchCache(request) {
  if (typeof caches === "undefined" || !caches.default) return null;
  try {
    const url = new URL(request.url);
    const cacheKey = new Request(`${url.origin}${url.pathname}?__cv=${CACHE_VERSION}`, { method: "GET" });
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
    const cacheKey = new Request(`${url.origin}${url.pathname}?__cv=${CACHE_VERSION}`, { method: "GET" });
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
      "User-Agent": "portfolio-github-stats",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const baseUrl = `https://api.github.com/search/issues?q=author:${USERNAME}+type:pr&sort=created&order=desc&per_page=100`;
    const prsRes = await fetch(`${baseUrl}&page=1`, { headers, signal: controller.signal });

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
    const collected = [...(prsData.items || [])];
    const totalCount = Number(prsData.total_count) || collected.length;
    const totalPages = Math.min(Math.ceil(totalCount / 100), 5);

    if (totalPages > 1) {
      const extraPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) =>
          fetch(`${baseUrl}&page=${i + 2}`, { headers, signal: controller.signal })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ),
      );
      for (const pageData of extraPages) {
        if (pageData && Array.isArray(pageData.items)) {
          collected.push(...pageData.items);
        }
      }
    }

    const seenIds = new Set();
    const items = collected.filter((it) => {
      if (!it || seenIds.has(it.id)) return false;
      seenIds.add(it.id);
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
    return new Response(JSON.stringify(FALLBACK_STATS), {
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
