export async function onRequestGet(context) {
  const { request, env, params } = context;

  // Serve pre-rendered static Astro pages (and asset redirects) first
  const assetRes = await env.ASSETS.fetch(request);
  if (assetRes.status !== 404) {
    return assetRes;
  }

  // Do not rewrite requests for static files with extensions
  const slug = Array.isArray(params.slug) ? params.slug.join("/") : String(params.slug || "");
  if (!slug || slug.includes(".")) {
    return assetRes;
  }

  // Dynamically serve the blog post reader shell so newly published Dev.to or
  // Supabase posts resolve immediately at /blog/<slug> before the next static rebuild.
  const shellUrl = new URL("/blog/read/", request.url);
  const shellRes = await env.ASSETS.fetch(new Request(shellUrl.toString(), request));
  if (!shellRes.ok) {
    return assetRes;
  }

  return new Response(shellRes.body, {
    status: 200,
    headers: shellRes.headers,
  });
}

