const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-medium-api-key",
};

function sanitizeMediumTags(tags) {
  if (!Array.isArray(tags)) {
    if (typeof tags === "string") tags = tags.split(",");
    else return ["engineering", "opensource"];
  }
  const cleaned = tags
    .map((t) => String(t).trim().slice(0, 25))
    .filter(Boolean)
    .slice(0, 5);
  return cleaned.length > 0 ? cleaned : ["engineering", "opensource"];
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestPost({ request }) {
  try {
    const body = await request.json();
    const apiKey = request.headers.get("x-medium-api-key") || body.apiKey;

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          supported: false,
          importUrl: "https://medium.com/p/import",
          error:
            "Medium discontinued generating new self-service API Integration Tokens. Provide a legacy token if you have one, or use Medium's built-in Importer with your live portfolio URL.",
        }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    const mediumHeaders = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "portfolio-medium-publisher",
    };

    const meRes = await fetch("https://api.medium.com/v1/me", { headers: mediumHeaders });
    const meJson = await meRes.json().catch(() => ({}));
    const authorId = meJson?.data?.id;

    if (!meRes.ok || !authorId) {
      return new Response(
        JSON.stringify({
          supported: false,
          importUrl: "https://medium.com/p/import",
          error:
            meJson?.errors?.[0]?.message ||
            "Medium rejected the token (note: Medium deprecated its publishing API for non-legacy integrations). Use Medium Story Importer with your live blog URL.",
        }),
        { status: meRes.status || 401, headers: JSON_HEADERS },
      );
    }

    const postRes = await fetch(`https://api.medium.com/v1/users/${authorId}/posts`, {
      method: "POST",
      headers: mediumHeaders,
      body: JSON.stringify({
        title: body.title,
        contentFormat: "markdown",
        content: `# ${body.title}\n\n${body.markdown || body.content || ""}`,
        canonicalUrl: body.canonical_url || undefined,
        tags: sanitizeMediumTags(body.tags),
        publishStatus: body.published === false ? "draft" : "public",
      }),
    });

    const postJson = await postRes.json().catch(() => ({}));
    return new Response(
      JSON.stringify({
        ...(postJson?.data ?? postJson),
        importUrl: "https://medium.com/p/import",
      }),
      { status: postRes.status, headers: JSON_HEADERS },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message, importUrl: "https://medium.com/p/import" }),
      { status: 500, headers: JSON_HEADERS },
    );
  }
}
