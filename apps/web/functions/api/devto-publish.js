const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-devto-api-key",
};

function sanitizeTags(tags) {
  if (!Array.isArray(tags)) {
    if (typeof tags === "string") {
      tags = tags.split(",");
    } else {
      return ["programming", "opensource"];
    }
  }
  const cleaned = tags
    .map((t) => String(t).trim().toLowerCase().replace(/[^a-z0-9]/g, ""))
    .filter(Boolean)
    .slice(0, 4);
  return cleaned.length > 0 ? cleaned : ["programming", "opensource"];
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestPost({ request }) {
  try {
    const body = await request.json();
    const apiKey = request.headers.get("x-devto-api-key") || body.apiKey;

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: "Dev.to API Key required to cross-post or sync with Dev.to.",
        }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    const articlePayload = {
      article: {
        title: body.title,
        body_markdown: body.markdown || body.content || "",
        published: body.published ?? true,
        ...(body.cover_image_url ? { main_image: body.cover_image_url } : {}),
        ...(body.canonical_url ? { canonical_url: body.canonical_url } : {}),
        ...(body.excerpt ? { description: body.excerpt } : {}),
        tags: sanitizeTags(body.tags),
      },
    };

    const rawId = body.devtoArticleId || body.articleId || "";
    const cleanId = String(rawId).replace(/^devto-/, "").trim();
    const isNumericId = /^\d+$/.test(cleanId);

    const foremHeaders = {
      "Content-Type": "application/json",
      Accept: "application/vnd.forem.api-v1+json",
      "api-key": apiKey,
      "User-Agent": "portfolio-devto-publisher",
    };

    let endpoint = isNumericId
      ? `https://dev.to/api/articles/${cleanId}`
      : "https://dev.to/api/articles";
    let method = isNumericId ? "PUT" : "POST";

    let devtoRes = await fetch(endpoint, {
      method,
      headers: foremHeaders,
      body: JSON.stringify(articlePayload),
    });

    let data = await devtoRes.json().catch(() => ({}));

    // If canonical_url already exists on Dev.to under the authenticated account,
    // locate the existing Dev.to article and update it instead of failing.
    if (
      !devtoRes.ok &&
      method === "POST" &&
      body.canonical_url &&
      String(data?.error || "").toLowerCase().includes("canonical")
    ) {
      const meRes = await fetch("https://dev.to/api/articles/me/all?per_page=100", {
        headers: foremHeaders,
      });
      if (meRes.ok) {
        const myArticles = await meRes.json().catch(() => []);
        const match = Array.isArray(myArticles)
          ? myArticles.find((a) => a.canonical_url === body.canonical_url)
          : null;
        if (match?.id) {
          devtoRes = await fetch(`https://dev.to/api/articles/${match.id}`, {
            method: "PUT",
            headers: foremHeaders,
            body: JSON.stringify(articlePayload),
          });
          data = await devtoRes.json().catch(() => ({}));
        }
      }
    }

    return new Response(JSON.stringify(data), {
      status: devtoRes.status,
      headers: JSON_HEADERS,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: JSON_HEADERS,
    });
  }
}
