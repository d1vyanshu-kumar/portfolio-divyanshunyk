/**
 * Cloudflare Pages edge function: /api/github-contributions
 *
 * Returns live GitHub contribution calendar data.
 *
 * Strategy (in priority order):
 *   1. GitHub GraphQL API (requires GITHUB_TOKEN env var) — real-time, accurate
 *   2. HTML scrape of github.com/users/{user}/contributions — no token, but server-cached
 *   3. Third-party jogruber API — no token, community-maintained
 */

const USERNAME = "d1vyanshu-kumar";

// 1. GraphQL API — real-time contribution calendar (includes private contributions)
async function fetchViaGraphQL(token) {
  // No from/to → GitHub uses its own "last year" window, matching the profile page exactly
  // With explicit dates we get a slightly different range than what GitHub shows (553 vs 532)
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
  });

  if (!res.ok) return null;

  const json = await res.json();
  const collection = json?.data?.user?.contributionsCollection;
  if (!collection) return null;

  const calendar = collection.contributionCalendar;
  if (!calendar) return null;

  // restrictedContributionsCount = private contributions not visible publicly
  // Adding it gives the real total the user sees when logged in on their profile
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

// 2. HTML scrape — no token needed, but GitHub caches aggressively
async function fetchViaHTML() {
  const url = `https://github.com/users/${USERNAME}/contributions`;
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!res.ok) return null;

  const html = await res.text();

  const countMatch = html.match(
    /id="js-contribution-activity-description"[^>]*>\s*([0-9,]+)\s*contributions/i,
  );
  const total = countMatch ? parseInt(countMatch[1].replace(/,/g, ""), 10) : 0;

  const tooltips = new Map();
  const tipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  let tm;
  while ((tm = tipRegex.exec(html)) !== null) {
    const tipText = tm[2].trim();
    const countM = tipText.match(/^([0-9]+)\s+contribution/);
    tooltips.set(tm[1], countM ? parseInt(countM[1], 10) : 0);
  }

  const cellRegex =
    /<td[^>]*class="[^"]*ContributionCalendar-day[^"]*"[^>]*>/g;
  let cm;
  const days = [];
  while ((cm = cellRegex.exec(html)) !== null) {
    const tag = cm[0];
    const dateM = tag.match(/data-date="([^"]+)"/);
    const levelM = tag.match(/data-level="([^"]+)"/);
    const idM = tag.match(/id="([^"]+)"/);
    if (!dateM || !levelM) continue;

    const date = dateM[1];
    const level = parseInt(levelM[1], 10);
    const id = idM ? idM[1] : null;
    const count =
      id && tooltips.has(id) ? tooltips.get(id) : level > 0 ? 1 : 0;

    days.push({ date, count, level });
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  return {
    total: { lastYear: total },
    contributions: days,
    _source: "html",
  };
}

// 3. Third-party API fallback
async function fetchViaThirdParty() {
  const res = await fetch(
    `https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`,
    {
      headers: { "User-Agent": "portfolio-edge-function" },
    },
  );

  if (!res.ok) return null;

  const data = await res.json();
  if (!data?.contributions?.length) return null;

  return {
    total: data.total || { lastYear: 0 },
    contributions: data.contributions,
    _source: "third-party",
  };
}

export async function onRequestGet(context) {
  try {
    const token = context?.env?.GITHUB_TOKEN;

    let payload = null;

    // Try GraphQL first (most accurate)
    if (token) {
      try {
        payload = await fetchViaGraphQL(token);
      } catch (_) {}
    }

    // Fallback to HTML scrape
    if (!payload) {
      try {
        payload = await fetchViaHTML();
      } catch (_) {}
    }

    // Fallback to third-party API
    if (!payload) {
      try {
        payload = await fetchViaThirdParty();
      } catch (_) {}
    }

    if (!payload) {
      return new Response(
        JSON.stringify({ error: "All contribution sources failed" }),
        {
          status: 502,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        },
      );
    }

    return new Response(JSON.stringify(payload), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control":
          "public, max-age=60, s-maxage=60, stale-while-revalidate=120",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
}
