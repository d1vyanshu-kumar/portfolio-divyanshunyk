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

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestHead(context) {
  const res = await onRequestGet(context);
  return new Response(null, { status: res.status, headers: res.headers });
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

    return new Response(JSON.stringify(payload), {
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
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
