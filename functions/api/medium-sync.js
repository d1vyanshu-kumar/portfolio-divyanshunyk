const MEDIUM_USERNAME = "kumardivyanshu118";
const FEED_URL = `https://medium.com/feed/@${MEDIUM_USERNAME}`;

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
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
    (_, hashes, text) => `<h${hashes.length + 1}>${text.trim()}</h${hashes.length + 1}>`,
  );

  const cleanTitle = (title || "").trim();
  if (cleanTitle) {
    const escaped = cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    html = html.replace(new RegExp(`^<h\\d>[\\s\\S]*?${escaped}[\\s\\S]*?<\\/h\\d>\\s*`, "i"), "");
    html = html.replace(new RegExp(`^<p>[\\s\\S]*?${escaped}[\\s\\S]*?<\\/p>\\s*`, "i"), "");
  }

  const plainText = cleanText(html.replace(/<[^>]+>/g, " "));
  const excerpt = plainText.slice(0, 200).trim() + (plainText.length > 200 ? "..." : "");

  const wordCount = plainText.split(/\s+/).filter(Boolean).length;
  const readTimeMinutes = Math.max(1, Math.round(wordCount / 200));

  return { html, coverImageUrl, excerpt, readTimeMinutes };
}

function extractTagValue(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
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

export async function onRequestHead(context) {
  const res = await onRequestGet(context);
  return new Response(null, { status: res.status, headers: res.headers });
}

export async function onRequestGet({ request }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const url = new URL(request.url);
    const slug = url.searchParams.get("slug");

    const res = await fetch(FEED_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; portfolio-blog-sync/1.0)",
        Accept: "application/rss+xml, application/xml, text/xml",
      },
      signal: controller.signal,
    });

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
  } finally {
    clearTimeout(timeout);
  }
}
