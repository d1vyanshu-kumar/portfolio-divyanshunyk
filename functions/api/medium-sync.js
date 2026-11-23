const MEDIUM_USERNAME = "kumardivyanshu118";
const FEED_URL = `https://medium.com/feed/@${MEDIUM_USERNAME}`;

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function decodeEntities(str = "") {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function cleanText(str = "") {
  return decodeEntities(str)
    .replace(/[\u200a\u200b\u202f\u00a0]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function mapMediumCategory(tags = [], title = "") {
  const tagStr = tags.join(" ").toLowerCase();
  const titleStr = title.toLowerCase();
  if (titleStr.includes("progress")) return "lifemode";
  if (
    tagStr.includes("gsoc") ||
    tagStr.includes("preparation") ||
    titleStr.includes("preparation") ||
    tagStr.includes("career")
  ) {
    return "setgoals";
  }
  if (
    tagStr.includes("distributedsystems") ||
    tagStr.includes("quarkus") ||
    tagStr.includes("devops") ||
    tagStr.includes("java")
  ) {
    return "deepwork";
  }
  return "lifemode";
}

function cleanMediumContent(rawHtml = "", title = "") {
  let html = rawHtml
    .replace(/<img[^>]*medium\.com\/_\/stat[^>]*>/gi, "")
    .trim();

  const imgMatch = html.match(/<img[^>]+src="([^"]+)"/i);
  const coverImageUrl = imgMatch ? imgMatch[1] : null;

  html = html.replace(
    /<p>\s*(#{1,4})\s+([^<]+)<\/p>/gi,
    (_, hashes, headingText) => {
      const level = Math.min(4, Math.max(2, hashes.length));
      return `<h${level}>${headingText.trim()}</h${level}>`;
    },
  );

  const normTitle = cleanText(title).toLowerCase().replace(/[^a-z0-9]+/g, "");
  html = html.replace(/^\s*<h[1-4]>[^<]+<\/h[1-4]>\s*/i, "");
  html = html.replace(/^\s*<p>([^<]{1,95})<\/p>\s*(?=<figure>)/i, (full, innerText) => {
    const normInner = cleanText(innerText).toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (normInner && normTitle && (normInner === normTitle || normInner.includes("day") || normInner.includes("gsoc"))) {
      return "";
    }
    return full;
  });

  if (coverImageUrl) {
    html = html.replace(/^\s*<figure>\s*<img[^>]*>\s*(?:<figcaption>[\s\S]*?<\/figcaption>)?\s*<\/figure>\s*/i, "");
  }

  const plainBody = cleanText(html.replace(/<[^>]+>/g, " "));
  const excerpt =
    plainBody.length > 165 ? `${plainBody.slice(0, 162).trim()}...` : plainBody;
  const words = plainBody ? plainBody.split(/\s+/).filter(Boolean).length : 120;

  return {
    html: html.trim(),
    coverImageUrl,
    excerpt,
    readTimeMinutes: Math.max(1, Math.ceil(words / 200)),
  };
}

function extractTagValue(block, tagName) {
  const re = new RegExp(
    `<${tagName}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tagName}>`,
    "i",
  );
  const m = block.match(re);
  return m ? m[1].trim() : "";
}

function parseRssItems(xml, includeContent = false) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  return items.map((match) => {
    const block = match[1];
    const title = cleanText(extractTagValue(block, "title"));
    const externalUrl = extractTagValue(block, "link").split("?")[0];
    const guidId = extractTagValue(block, "guid").split("/").pop() || "";
    const pubRaw = extractTagValue(block, "pubDate");
    const updatedRaw = extractTagValue(block, "atom:updated") || pubRaw;
    const rawHtml = extractTagValue(block, "content:encoded");
    const tags = [
      ...block.matchAll(/<category>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/category>/gi),
    ].map((c) => cleanText(c[1]).toLowerCase());

    const publishedIso = pubRaw ? new Date(pubRaw).toISOString() : new Date().toISOString();
    const updatedIso = updatedRaw ? new Date(updatedRaw).toISOString() : publishedIso;
    const cleaned = cleanMediumContent(rawHtml, title);
    const slugSegment = externalUrl.replace(/\/$/, "").split("/").pop() || `medium-${guidId}`;

    return {
      id: `medium-${guidId}`,
      title,
      slug: slugSegment,
      category: mapMediumCategory(tags, title),
      excerpt: cleaned.excerpt,
      content: includeContent ? { html: cleaned.html } : {},
      cover_image_url: cleaned.coverImageUrl,
      published_at: publishedIso,
      is_published: true,
      read_time_minutes: cleaned.readTimeMinutes,
      created_at: publishedIso,
      updated_at: updatedIso,
      platform: "medium",
      external_url: externalUrl,
      canonical_url: externalUrl,
      positive_reactions_count: 0,
      comments_count: 0,
      tags,
    };
  });
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestGet({ request }) {
  try {
    const url = new URL(request.url);
    const slug = url.searchParams.get("slug");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    let res;
    try {
      res = await fetch(FEED_URL, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; portfolio-blog-sync/1.0)",
          Accept: "application/rss+xml, application/xml, text/xml",
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!res.ok) {
      return new Response(JSON.stringify({ total: 0, articles: [] }), {
        status: 200,
        headers: {
          ...JSON_HEADERS,
          "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
        },
      });
    }

    const xml = await res.text();

    if (slug) {
      const posts = parseRssItems(xml, true);
      const match = posts.find((p) => p.slug === slug);
      if (!match) {
        return new Response(JSON.stringify({ error: "Story not found in Medium RSS" }), {
          status: 404,
          headers: JSON_HEADERS,
        });
      }
      return new Response(JSON.stringify({ post: match }), {
        headers: {
          ...JSON_HEADERS,
          "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        },
      });
    }

    const articles = parseRssItems(xml, false);
    return new Response(JSON.stringify({ total: articles.length, articles }), {
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (_err) {
    return new Response(JSON.stringify({ total: 0, articles: [] }), {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
      },
    });
  }
}
