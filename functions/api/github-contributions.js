/**
 * Cloudflare Pages edge function: /api/github-contributions
 *
 * Returns live GitHub contribution calendar data.
 * Resilient 3.5s timeout (covering headers + body) prevents worker hanging and 522 connection timeouts.
 */

const USERNAME = "d1vyanshu-kumar";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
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

// 1. GitHub GraphQL API
async function fetchViaGraphQL(token, signal) {
  const query = `query($username: String!) {
    user(login: $username) {
      contributionsCollection {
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
      "User-Agent": "portfolio-edge-function",
    },
    body: JSON.stringify({
      query,
      variables: { username: USERNAME },
    }),
    signal,
  });

  if (!res.ok) return null;

  const json = await res.json();
  const collection = json?.data?.user?.contributionsCollection;
  if (!collection) return null;

  const calendar = collection.contributionCalendar;
  if (!calendar) return null;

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
    _source: "graphql",
  };
}

// 2. Third-party API fallback
async function fetchViaThirdParty(signal) {
  const res = await fetch(
    `https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`,
    {
      headers: { "User-Agent": "portfolio-edge-function" },
      signal,
    },
  );

  if (!res.ok) return null;

  const data = await res.json();
  if (!data?.contributions?.length) return null;

  return {
    total: data.total || { lastYear: 568 },
    contributions: data.contributions,
    _source: "third-party",
  };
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
    let payload = null;

    if (token) {
      try {
        payload = await fetchViaGraphQL(token, controller.signal);
      } catch (_) {}
    }

    if (!payload) {
      try {
        payload = await fetchViaThirdParty(controller.signal);
      } catch (_) {}
    }

    if (!payload) {
      return new Response(
        JSON.stringify({
          total: { lastYear: 568 },
          contributions: [],
          _source: "fallback",
        }),
        {
          status: 200,
          headers: {
            ...JSON_HEADERS,
            "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
          },
        },
      );
    }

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
    return new Response(
      JSON.stringify({
        total: { lastYear: 568 },
        contributions: [],
        _source: "fallback",
      }),
      {
        status: 200,
        headers: {
          ...JSON_HEADERS,
          "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
        },
      },
    );
  } finally {
    clearTimeout(timeout);
  }
}
