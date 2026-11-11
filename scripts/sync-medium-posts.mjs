#!/usr/bin/env node
/**
 * scripts/sync-medium-posts.mjs
 *
 * Fetches published stories from Medium RSS feed (@kumardivyanshu118), cleans RSS HTML
 * tracking pixels & redundant headings, merges with previously archived posts in
 * apps/web/src/data/medium-posts.json so older stories beyond Medium's 10-item RSS
 * window are preserved forever.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputPath = path.resolve(__dirname, "../apps/web/src/data/medium-posts.json");

const USERNAME = "kumardivyanshu118";
const FEED_URL = `https://medium.com/feed/@${USERNAME}`;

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
  if (titleStr.includes("progress")) {
    return "lifemode";
  }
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

function stripTags(html = "") {
  return cleanText(html.replace(/<[^>]+>/g, " "));
}

function extractSlugFromLink(link = "", fallbackId = "") {
  const cleanUrl = link.split("?")[0].replace(/\/$/, "");
  const lastSegment = cleanUrl.split("/").pop() || "";
  if (lastSegment) return lastSegment;
  return `medium-${fallbackId}`;
}

function cleanMediumContent(rawHtml = "", title = "") {
  let html = rawHtml
    // Remove Medium RSS analytics pixel
    .replace(/<img[^>]*medium\.com\/_\/stat[^>]*>/gi, "")
    .trim();

  // Extract first real content image as cover image
  const imgMatch = html.match(/<img[^>]+src="([^"]+)"/i);
  const coverImageUrl = imgMatch ? imgMatch[1] : null;

  // Convert literal markdown headings accidentally left inside paragraphs (e.g. "<p>## Title</p>")
  html = html.replace(
    /<p>\s*(#{1,4})\s+([^<]+)<\/p>/gi,
    (_, hashes, headingText) => {
      const level = Math.min(4, Math.max(2, hashes.length));
      return `<h${level}>${headingText.trim()}</h${level}>`;
    },
  );

  // Strip a redundant leading title block (h1-h4 at pos 0, or short title-like <p> followed by <figure>)
  const normTitle = cleanText(title).toLowerCase().replace(/[^a-z0-9]+/g, "");
  html = html.replace(/^\s*<h[1-4]>[^<]+<\/h[1-4]>\s*/i, "");
  html = html.replace(/^\s*<p>([^<]{1,95})<\/p>\s*(?=<figure>)/i, (full, innerText) => {
    const normInner = cleanText(innerText).toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (normInner && normTitle && (normInner === normTitle || normInner.includes("day") || normInner.includes("gsoc"))) {
      return "";
    }
    return full;
  });

  // If the first element in the body is the cover image figure, remove it so it isn't
  // rendered twice directly underneath the post hero cover
  if (coverImageUrl) {
    html = html.replace(/^\s*<figure>\s*<img[^>]*>\s*(?:<figcaption>[\s\S]*?<\/figcaption>)?\s*<\/figure>\s*/i, "");
  }

  // Extract clean excerpt from remaining body paragraphs
  const plainBody = stripTags(html);
  const excerpt =
    plainBody.length > 165 ? `${plainBody.slice(0, 162).trim()}...` : plainBody;

  const words = plainBody ? plainBody.split(/\s+/).filter(Boolean).length : 120;
  const readTimeMinutes = Math.max(1, Math.ceil(words / 200));

  return {
    html: html.trim(),
    coverImageUrl,
    excerpt,
    readTimeMinutes,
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

export async function fetchMediumArticles() {
  const res = await fetch(FEED_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; portfolio-blog-sync/1.0)",
      Accept: "application/rss+xml, application/xml, text/xml",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Medium RSS fetch failed with ${res.status}: ${res.statusText}`);
  }

  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  console.log(`[sync-medium] Found ${items.length} RSS stories on @${USERNAME}.`);

  const posts = [];

  for (const match of items) {
    const block = match[1];
    const title = cleanText(extractTagValue(block, "title"));
    const rawLink = extractTagValue(block, "link");
    const externalUrl = rawLink.split("?")[0];
    const guid = extractTagValue(block, "guid");
    const guidId = guid.split("/").pop() || `${Date.now()}`;
    const pubDateRaw = extractTagValue(block, "pubDate");
    const updatedRaw = extractTagValue(block, "atom:updated") || pubDateRaw;
    const rawContent = extractTagValue(block, "content:encoded");

    const tags = [
      ...block.matchAll(/<category>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/category>/gi),
    ].map((c) => cleanText(c[1]).toLowerCase());

    const publishedIso = pubDateRaw
      ? new Date(pubDateRaw).toISOString()
      : new Date().toISOString();
    const updatedIso = updatedRaw ? new Date(updatedRaw).toISOString() : publishedIso;

    const { html, coverImageUrl, excerpt, readTimeMinutes } = cleanMediumContent(
      rawContent,
      title,
    );

    const slug = extractSlugFromLink(externalUrl, guidId);

    const post = {
      id: `medium-${guidId}`,
      title,
      slug,
      category: mapMediumCategory(tags, title),
      excerpt,
      content: {
        html,
      },
      cover_image_url: coverImageUrl,
      published_at: publishedIso,
      is_published: true,
      read_time_minutes: readTimeMinutes,
      created_at: publishedIso,
      updated_at: updatedIso,
      platform: "medium",
      external_url: externalUrl,
      canonical_url: externalUrl,
      positive_reactions_count: 0,
      comments_count: 0,
      tags,
    };

    posts.push(post);
    console.log(`[sync-medium] Synced: "${post.title}" (${post.category})`);
  }

  return posts;
}

async function run() {
  try {
    console.log(`[sync-medium] Starting Medium sync for @${USERNAME}...`);
    const freshPosts = await fetchMediumArticles();

    // Merge with existing archive so historical stories outside the 10-item RSS limit remain saved
    let existingPosts = [];
    if (fs.existsSync(outputPath)) {
      try {
        existingPosts = JSON.parse(fs.readFileSync(outputPath, "utf8"));
      } catch {
        existingPosts = [];
      }
    }

    const byId = new Map();
    for (const oldPost of existingPosts) {
      if (oldPost?.id) byId.set(oldPost.id, oldPost);
    }
    for (const fresh of freshPosts) {
      byId.set(fresh.id, fresh);
    }

    const merged = Array.from(byId.values()).sort((a, b) => {
      const da = a.published_at ? new Date(a.published_at).getTime() : 0;
      const db = b.published_at ? new Date(b.published_at).getTime() : 0;
      return db - da;
    });

    fs.writeFileSync(outputPath, JSON.stringify(merged, null, 2) + "\n");
    console.log(
      `[sync-medium] Successfully saved ${merged.length} stories to ${outputPath}`,
    );
  } catch (err) {
    console.error(`[sync-medium] Fatal sync error:`, err);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run();
}
