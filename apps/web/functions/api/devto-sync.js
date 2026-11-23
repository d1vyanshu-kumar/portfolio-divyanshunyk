const DEVTO_USERNAME = "d1vyanshukumar";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function cleanDevToHtml(html = "") {
  if (!html) return "";
  return html
    .replace(/<div class="highlight__panel[^"]*">[\s\S]*?<\/div>\s*<\/div>/g, "")
    .trim();
}

function mapCategory(tags = [], title = "") {
  const tagStr = (tags || []).join(" ").toLowerCase();
  const titleStr = (title || "").toLowerCase();
  if (titleStr.includes("progress") || tagStr.includes("career")) {
    return "lifemode";
  }
  if (
    tagStr.includes("beginners") &&
    !tagStr.includes("distributedsystems") &&
    !tagStr.includes("quarkus") &&
    !tagStr.includes("java")
  ) {
    return "setgoals";
  }
  if (
    tagStr.includes("distributedsystems") ||
    tagStr.includes("quarkus") ||
    tagStr.includes("devops") ||
    tagStr.includes("automation") ||
    tagStr.includes("java")
  ) {
    return "deepwork";
  }
  return "lifemode";
}

function normalizeArticle(item, detail = null) {
  const tags = Array.isArray(detail?.tags)
    ? detail.tags
    : Array.isArray(item.tag_list)
      ? item.tag_list
      : typeof detail?.tag_list === "string"
        ? detail.tag_list.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

  return {
    id: `devto-${item.id}`,
    title: item.title,
    slug: item.slug,
    category: mapCategory(tags, item.title),
    excerpt: item.description || detail?.description || "",
    ...(detail
      ? {
          content: {
            html: cleanDevToHtml(detail.body_html || ""),
            markdown: detail.body_markdown || "",
          },
        }
      : { content: {} }),
    cover_image_url: item.cover_image || item.social_image || detail?.cover_image || null,
    published_at: item.published_at,
    is_published: true,
    read_time_minutes: item.reading_time_minutes || detail?.reading_time_minutes || 5,
    created_at: item.published_at,
    updated_at: detail?.edited_at || item.edited_at || item.published_at,
    platform: "devto",
    external_url: item.url,
    canonical_url: detail?.canonical_url || item.canonical_url,
    positive_reactions_count: item.positive_reactions_count || 0,
    comments_count: item.comments_count || 0,
    tags,
  };
}

function normalizeComments(rawComments = []) {
  return rawComments.map((c) => ({
    id: c.id_code,
    author_name: c.user?.name || c.user?.username || "Dev.to Reader",
    author_username: c.user?.username || "",
    author_avatar: c.user?.profile_image_90 || c.user?.profile_image || "",
    profile_url: c.user?.username ? `https://dev.to/${c.user.username}` : null,
    body_html: c.body_html || "",
    created_at: c.created_at,
    children: Array.isArray(c.children) ? normalizeComments(c.children) : [],
  }));
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestGet({ request }) {
  try {
    const url = new URL(request.url);
    const slug = url.searchParams.get("slug");
    const commentsId = url.searchParams.get("comments_id");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    if (commentsId) {
      const cleanId = String(commentsId).replace(/^devto-/, "");
      try {
        const res = await fetch(
          `https://dev.to/api/comments?a_id=${encodeURIComponent(cleanId)}`,
          {
            headers: {
              "User-Agent": "portfolio-devto-sync",
              Accept: "application/json",
            },
            signal: controller.signal,
          },
        );
        if (!res.ok) {
          return new Response(JSON.stringify({ comments: [] }), {
            status: 200,
            headers: { ...JSON_HEADERS, "Cache-Control": "public, max-age=300, s-maxage=1800" },
          });
        }
        const raw = await res.json();
        return new Response(
          JSON.stringify({ comments: normalizeComments(Array.isArray(raw) ? raw : []) }),
          {
            headers: { ...JSON_HEADERS, "Cache-Control": "public, max-age=300, s-maxage=3600" },
          },
        );
      } finally {
        clearTimeout(timeout);
      }
    }

    if (slug) {
      try {
        const res = await fetch(
          `https://dev.to/api/articles/${DEVTO_USERNAME}/${encodeURIComponent(slug)}`,
          {
            headers: {
              "User-Agent": "portfolio-devto-sync",
              Accept: "application/json",
            },
            signal: controller.signal,
          },
        );
        if (!res.ok) {
          return new Response(JSON.stringify({ error: "Article not found on Dev.to" }), {
            status: res.status === 404 ? 404 : 200,
            headers: JSON_HEADERS,
          });
        }
        const detail = await res.json();
        if (!detail || !detail.title || detail.title.startsWith("[Boost]")) {
          return new Response(JSON.stringify({ error: "Article not found" }), {
            status: 404,
            headers: JSON_HEADERS,
          });
        }
        return new Response(JSON.stringify({ post: normalizeArticle(detail, detail) }), {
          headers: { ...JSON_HEADERS, "Cache-Control": "public, max-age=300, s-maxage=3600" },
        });
      } finally {
        clearTimeout(timeout);
      }
    }

    try {
      const res = await fetch(
        `https://dev.to/api/articles?username=${DEVTO_USERNAME}&per_page=100`,
        {
          headers: {
            "User-Agent": "portfolio-devto-sync",
            Accept: "application/json",
          },
          signal: controller.signal,
        },
      );

      if (!res.ok) {
        return new Response(JSON.stringify({ total: 0, articles: [] }), {
          status: 200,
          headers: { ...JSON_HEADERS, "Cache-Control": "public, max-age=300, s-maxage=1800" },
        });
      }

      const list = await res.json();
      const valid = (Array.isArray(list) ? list : []).filter(
        (p) => p.title && !p.title.startsWith("[Boost]"),
      );

      return new Response(
        JSON.stringify({
          total: valid.length,
          articles: valid.map((item) => normalizeArticle(item)),
        }),
        {
          headers: { ...JSON_HEADERS, "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" },
        },
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch (_err) {
    return new Response(JSON.stringify({ total: 0, articles: [] }), {
      status: 200,
      headers: { ...JSON_HEADERS, "Cache-Control": "public, max-age=300, s-maxage=1800" },
    });
  }
}
