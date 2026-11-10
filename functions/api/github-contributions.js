export async function onRequestGet() {
  try {
    const url = "https://github.com/users/d1vyanshu-kumar/contributions";
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!res.ok) {
      return new Response(JSON.stringify({ error: "Failed to fetch from GitHub" }), {
        status: 502,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    const html = await res.text();

    const countMatch = html.match(/id="js-contribution-activity-description"[^>]*>\s*([0-9,]+)\s*contributions/i);
    const total = countMatch ? parseInt(countMatch[1].replace(/,/g, ""), 10) : 0;

    const tooltips = new Map();
    const tipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
    let tm;
    while ((tm = tipRegex.exec(html)) !== null) {
      const tipText = tm[2].trim();
      const countM = tipText.match(/^([0-9]+)\s+contribution/);
      tooltips.set(tm[1], countM ? parseInt(countM[1], 10) : 0);
    }

    const cellRegex = /<td[^>]*class="[^"]*ContributionCalendar-day[^"]*"[^>]*>/g;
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
      const count = id && tooltips.has(id) ? tooltips.get(id) : (level > 0 ? 1 : 0);

      days.push({ date, count, level });
    }

    days.sort((a, b) => a.date.localeCompare(b.date));

    const payload = {
      total: {
        lastYear: total,
      },
      contributions: days,
    };

    return new Response(JSON.stringify(payload), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=120",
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
