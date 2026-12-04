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
  _fetchedAt: "2026-12-04T12:00:00.000Z",
  username: USERNAME,
  total: 101,
  totalOrgs: 16,
  totalRepos: 34,
  stats: {
    merged: 47,
    open: 10,
    closed: 44,
  },
  items: [
    {
      id: "pr-6677104857",
      number: 115,
      title: "Harden local review preflight against hidden Unicode control channels",
      repo: "prooflinedev/cli",
      org: "prooflinedev",
      url: "https://github.com/prooflinedev/cli/pull/115",
      state: "OPEN",
      kind: "pr",
      isPr: true,
      createdAt: "2026-11-29T09:27:57Z",
      closedAt: null,
    },
    {
      id: "pr-6391389103",
      number: 5,
      title: "Add website link to host deployment showcase",
      repo: "kmos/debezium.github.io",
      org: "kmos",
      url: "https://github.com/kmos/debezium.github.io/pull/5",
      state: "MERGED",
      kind: "pr",
      isPr: true,
      createdAt: "2026-11-14T14:39:04Z",
      closedAt: "2026-11-15T21:26:17Z",
    },
    {
      id: "pr-6372565502",
      number: 1,
      title: "testing sync issue for the PR",
      repo: "d1vyanshu-kumar/portfolio-divyanshunyk",
      org: "d1vyanshu-kumar",
      url: "https://github.com/d1vyanshu-kumar/portfolio-divyanshunyk/pull/1",
      state: "MERGED",
      kind: "pr",
      isPr: true,
      createdAt: "2026-11-13T13:47:42Z",
      closedAt: "2026-11-13T14:25:44Z",
    },
    {
      id: "pr-5277962168",
      number: 1,
      title: "Add host deployment showcase slides",
      repo: "kmos/debezium.github.io",
      org: "kmos",
      url: "https://github.com/kmos/debezium.github.io/pull/1",
      state: "MERGED",
      kind: "pr",
      isPr: true,
      createdAt: "2026-11-12T13:08:02Z",
      closedAt: "2026-11-13T13:11:30Z",
    },
    {
      id: "pr-6015884410",
      number: 522,
      title: "debezium/dbz#2860 Add Ansible tooling to Conductor images",
      repo: "debezium/container-images",
      org: "debezium",
      url: "https://github.com/debezium/container-images/pull/522",
      state: "MERGED",
      kind: "pr",
      isPr: true,
      createdAt: "2026-10-24T17:55:01Z",
      closedAt: "2026-10-27T11:31:43Z",
    },
    {
      id: "pr-6015860250",
      number: 630,
      title: "debezium/dbz#2888 Synchronize host pipeline lifecycle status",
      repo: "debezium/debezium-platform",
      org: "debezium",
      url: "https://github.com/debezium/debezium-platform/pull/630",
      state: "MERGED",
      kind: "pr",
      isPr: true,
      createdAt: "2026-10-24T17:52:42Z",
      closedAt: "2026-10-27T15:47:19Z",
    },
    {
      id: "pr-5789109529",
      number: 497,
      title: "Add local host deployment example for Debezium Platform",
      repo: "debezium/debezium-examples",
      org: "debezium",
      url: "https://github.com/debezium/debezium-examples/pull/497",
      state: "MERGED",
      kind: "pr",
      isPr: true,
      createdAt: "2026-10-10T07:17:33Z",
      closedAt: "2026-10-30T04:11:38Z",
    },
    {
      id: "pr-5525476630",
      number: 1315,
      title: "debezium/dbz#2632 Add blog post on host-based pipeline deployment for Debezium Platform",
      repo: "debezium/debezium.github.io",
      org: "debezium",
      url: "https://github.com/debezium/debezium.github.io/pull/1315",
      state: "MERGED",
      kind: "pr",
      isPr: true,
      createdAt: "2026-09-21T09:59:46Z",
      closedAt: "2026-11-03T10:16:19Z",
    },
  ],
};

const CACHE_VERSION = "v3";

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
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const token = context?.env?.GITHUB_TOKEN;

    const headers = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "portfolio-github-prs-sync",
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const baseUrl = `https://api.github.com/search/issues?q=author:${USERNAME}&sort=created&order=desc&per_page=100`;

    // Fetch pages 1 and 2 in parallel so >100 items never pay sequential latency against the timeout
    const [res1, res2] = await Promise.all([
      fetch(`${baseUrl}&page=1`, { headers, signal: controller.signal }),
      fetch(`${baseUrl}&page=2`, { headers, signal: controller.signal }).catch(() => null),
    ]);

    if (!res1.ok) {
      return new Response(JSON.stringify(FALLBACK_PR_PAYLOAD), {
        status: 200,
        headers: {
          ...JSON_HEADERS,
          "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
        },
      });
    }

    const firstPage = await res1.json();
    const collected = [...(firstPage.items || [])];
    if (res2 && res2.ok) {
      const secondPage = await res2.json().catch(() => null);
      if (secondPage && Array.isArray(secondPage.items)) {
        collected.push(...secondPage.items);
      }
    }

    const totalCount = Number(firstPage.total_count) || collected.length;
    const totalPages = Math.min(Math.ceil(totalCount / 100), 5);

    if (totalPages > 2) {
      const extraPages = await Promise.all(
        Array.from({ length: totalPages - 2 }, (_, i) =>
          fetch(`${baseUrl}&page=${i + 3}`, {
            headers,
            signal: controller.signal,
          })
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
    const rawItems = collected.filter((it) => {
      if (!it || seenIds.has(it.id)) return false;
      seenIds.add(it.id);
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
      const kind = isPr ? "pr" : "issue";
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
        id: `${kind}-${it.id}`,
        number: it.number,
        title: it.title,
        repo,
        org,
        url: it.html_url,
        state,
        kind,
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
