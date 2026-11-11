#!/usr/bin/env node
/**
 * scripts/sync-devto-posts.mjs
 *
 * Fetches published articles from Dev.to profile and saves them to apps/web/src/data/devto-posts.json.
 * Respects Dev.to rate limits with gentle pacing between article detail queries.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.resolve(__dirname, "../apps/web/src/data/devto-posts.json");

const username = "d1vyanshukumar";

function cleanDevToHtml(html = "") {
  if (!html) return "";
  return html
    .replace(/<div class="highlight__panel[^"]*">[\s\S]*?<\/div>\s*<\/div>/g, "")
    .trim();
}

function mapCategory(tags = [], title = "") {
  const tagStr = tags.join(" ").toLowerCase();
  const titleStr = title.toLowerCase();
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

export async function fetchDevToArticles(user = username) {
  const listUrl = `https://dev.to/api/articles?username=${encodeURIComponent(user)}&per_page=100`;
  const res = await fetch(listUrl, {
    headers: {
      "User-Agent": "portfolio-blog-sync",
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Dev.to API list failed with ${res.status}: ${res.statusText}`);
  }

  const list = await res.json();
  const valid = list.filter((p) => p.title && !p.title.startsWith("[Boost]"));

  console.log(`[sync-devto] Found ${valid.length} valid articles out of ${list.length} total.`);

  const detailedPosts = [];

  for (const item of valid) {
    // Gentle 600ms delay to stay well under Dev.to rate limit
    await new Promise((r) => setTimeout(r, 600));

    try {
      const detailRes = await fetch(`https://dev.to/api/articles/${item.id}`, {
        headers: {
          "User-Agent": "portfolio-blog-sync",
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (!detailRes.ok) {
        console.warn(`[sync-devto] Failed to fetch article ${item.id}: ${detailRes.status}`);
        continue;
      }

      const detail = await detailRes.json();

      const post = {
        id: `devto-${item.id}`,
        title: item.title,
        slug: item.slug,
        category: mapCategory(item.tag_list, item.title),
        excerpt: item.description,
        content: {
          html: cleanDevToHtml(detail.body_html || ""),
          markdown: detail.body_markdown || "",
        },
        cover_image_url: item.cover_image || item.social_image || null,
        published_at: item.published_at,
        is_published: true,
        read_time_minutes: item.reading_time_minutes || 5,
        created_at: item.published_at,
        updated_at: detail.edited_at || item.edited_at || item.published_at,
        platform: "devto",
        external_url: item.url,
        canonical_url: detail.canonical_url || item.canonical_url,
        positive_reactions_count: item.positive_reactions_count || 0,
        comments_count: item.comments_count || 0,
        tags: item.tag_list || [],
      };

      detailedPosts.push(post);
      console.log(`[sync-devto] Synced: "${post.title}" (${post.category})`);
    } catch (err) {
      console.warn(`[sync-devto] Error fetching detail for ${item.id}:`, err.message);
    }
  }

  return detailedPosts;
}

async function run() {
  try {
    console.log(`[sync-devto] Starting Dev.to sync for @${username}...`);
    const posts = await fetchDevToArticles();

    fs.writeFileSync(outputPath, JSON.stringify(posts, null, 2) + "\n");
    console.log(`[sync-devto] Successfully saved ${posts.length} articles to ${outputPath}`);
  } catch (err) {
    console.error(`[sync-devto] Fatal sync error:`, err);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run();
}
