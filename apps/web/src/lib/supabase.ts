import devtoPostsRaw from "@/data/devto-posts.json";
import mediumPostsRaw from "@/data/medium-posts.json";
import { createClient } from "@supabase/supabase-js";

// Ensure safe server-side static rendering across all Node versions
if (
  typeof globalThis.WebSocket === "undefined" &&
  typeof window === "undefined"
) {
  // @ts-ignore
  globalThis.WebSocket = class DummyWebSocket {
    constructor() {}
    addEventListener() {}
    removeEventListener() {}
    send() {}
    close() {}
  };
}

const supabaseUrl =
  (import.meta.env.PUBLIC_SUPABASE_URL as string) ||
  "https://ntfiyynlsfplntnxevak.supabase.co";
const supabaseAnonKey =
  (import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string) ||
  "sb_publishable_XPqOE8BuZF8cKmrpupqo8g_v8Z5VVRB";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export type Category = "lifemode" | "deepwork" | "setgoals" | "brainrots";

export interface Post {
  id: string;
  title: string;
  slug: string;
  category: Category;
  excerpt: string | null;
  content: Record<string, unknown> | string;
  cover_image_url: string | null;
  published_at: string | null;
  is_published: boolean;
  read_time_minutes: number;
  created_at: string;
  updated_at: string;
  platform?: "native" | "devto" | "medium";
  external_url?: string;
  medium_url?: string;
  canonical_url?: string;
  positive_reactions_count?: number;
  comments_count?: number;
  tags?: string[];
  devto_id?: string;
}

export interface DevToComment {
  id: string;
  author_name: string;
  author_username: string;
  author_avatar: string;
  profile_url: string | null;
  body_html: string;
  created_at: string;
  children: DevToComment[];
}

export function isUuid(value?: string | null): boolean {
  if (!value || typeof value !== "string") return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export interface PostImage {
  id: string;
  post_id: string;
  url: string;
  caption: string | null;
  sort_order: number;
  created_at: string;
}

export interface Comment {
  id: string;
  post_id: string;
  author_name: string;
  author_email: string | null;
  content: string;
  is_approved: boolean;
  created_at: string;
}

export const CATEGORIES: Record<
  Category,
  { label: string; description: string; emoji: string; color: string }
> = {
  lifemode: {
    label: "Field Notes",
    description: "Working notes from projects and open source",
    emoji: "",
    color: "#b45309",
  },
  deepwork: {
    label: "Engineering",
    description: "Systems design, implementation, and trade-offs",
    emoji: "",
    color: "#b42318",
  },
  setgoals: {
    label: "Career",
    description: "Learning in public and early-career development",
    emoji: "",
    color: "#047857",
  },
  brainrots: {
    label: "Scratchpad",
    description: "Unfinished ideas worth keeping around",
    emoji: "",
    color: "#6d28d9",
  },
};

export async function getFingerprint(): Promise<string> {
  const key = "portfolio-like-token";
  const existing = localStorage.getItem(key);
  if (existing) return existing;

  // A random browser-local token supports one like per browser without collecting
  // a device fingerprint or exposing any stable visitor traits to the database.
  const token = crypto.randomUUID();
  localStorage.setItem(key, token);
  return token;
}

function extractPortfolioSlugFromCanonical(canonicalUrl?: string | null): string | null {
  if (!canonicalUrl) return null;
  const match = canonicalUrl.match(
    /^https?:\/\/(?:portfolio-divyanshunyk\.pages\.dev|divyanshunyk\.dev)\/blog\/([^/?#]+)\/?$/i,
  );
  return match ? match[1] : null;
}

function normalizeLiveDevToItem(item: Record<string, any>): Post {
  // Accept either pre-normalized /api/devto-sync output or raw Dev.to REST response
  if (item.platform === "devto" && typeof item.id === "string") {
    return item as Post;
  }
  const tags: string[] = Array.isArray(item.tag_list)
    ? item.tag_list
    : Array.isArray(item.tags)
      ? item.tags
      : [];
  const tagStr = tags.join(" ").toLowerCase();
  const titleStr = String(item.title || "").toLowerCase();
  let category: Category = "lifemode";
  if (titleStr.includes("progress") || tagStr.includes("career")) {
    category = "lifemode";
  } else if (
    tagStr.includes("beginners") &&
    !tagStr.includes("distributedsystems") &&
    !tagStr.includes("quarkus") &&
    !tagStr.includes("java")
  ) {
    category = "setgoals";
  } else if (
    tagStr.includes("distributedsystems") ||
    tagStr.includes("quarkus") ||
    tagStr.includes("devops") ||
    tagStr.includes("automation") ||
    tagStr.includes("java")
  ) {
    category = "deepwork";
  }

  return {
    id: `devto-${item.id}`,
    title: String(item.title || ""),
    slug: String(item.slug || ""),
    category,
    excerpt: item.description || null,
    content: item.body_html
      ? { html: String(item.body_html), markdown: String(item.body_markdown || "") }
      : {},
    cover_image_url: item.cover_image || item.social_image || null,
    published_at: item.published_at || null,
    is_published: true,
    read_time_minutes: item.reading_time_minutes || 5,
    created_at: item.published_at || new Date().toISOString(),
    updated_at: item.edited_at || item.published_at || new Date().toISOString(),
    platform: "devto",
    external_url: item.url,
    canonical_url: item.canonical_url,
    positive_reactions_count: item.positive_reactions_count || 0,
    comments_count: item.comments_count || 0,
    tags,
  };
}

export async function fetchLiveDevToArticles(): Promise<Post[]> {
  if (typeof window === "undefined") return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);

  try {
    const endpoints = [
      `/api/devto-sync?_t=${Date.now()}`,
      `https://dev.to/api/articles?username=d1vyanshukumar&per_page=100`,
    ];

    for (const url of endpoints) {
      try {
        const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
        if (!res.ok) continue;
        const data = await res.json();
        const rawList = Array.isArray(data)
          ? data
          : Array.isArray(data?.articles)
            ? data.articles
            : [];
        if (rawList.length > 0 || (data && Array.isArray(data.articles))) {
          return rawList
            .filter((p: any) => p?.title && !String(p.title).startsWith("[Boost]"))
            .map(normalizeLiveDevToItem);
        }
      } catch {
        // try next endpoint
      }
    }
  } finally {
    clearTimeout(timer);
  }

  return [];
}

export async function fetchLiveDevToArticleBySlug(slug: string): Promise<Post | null> {
  if (typeof window === "undefined" || !slug) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const endpoints = [
      `/api/devto-sync?slug=${encodeURIComponent(slug)}`,
      `https://dev.to/api/articles/d1vyanshukumar/${encodeURIComponent(slug)}`,
    ];

    for (const url of endpoints) {
      try {
        const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
        if (!res.ok) continue;
        const data = await res.json();
        const raw = data?.post ?? data;
        if (raw && raw.title && !String(raw.title).startsWith("[Boost]")) {
          return normalizeLiveDevToItem(raw);
        }
      } catch {
        // try next endpoint
      }
    }
  } finally {
    clearTimeout(timer);
  }

  return null;
}

export async function getDevToComments(articleId: string): Promise<DevToComment[]> {
  if (typeof window === "undefined" || !articleId) return [];
  const cleanId = String(articleId).replace(/^devto-/, "");
  if (!cleanId) return [];

  try {
    const res = await fetch(`/api/devto-sync?comments_id=${encodeURIComponent(cleanId)}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.comments)) return data.comments;
    }
  } catch {
    // fallback directly to Dev.to public endpoint
  }

  try {
    const res = await fetch(`https://dev.to/api/comments?a_id=${encodeURIComponent(cleanId)}`);
    if (!res.ok) return [];
    const raw = await res.json();
    const mapList = (items: any[]): DevToComment[] =>
      items.map((c) => ({
        id: c.id_code,
        author_name: c.user?.name || c.user?.username || "Dev.to Reader",
        author_username: c.user?.username || "",
        author_avatar: c.user?.profile_image_90 || c.user?.profile_image || "",
        profile_url: c.user?.username ? `https://dev.to/${c.user.username}` : null,
        body_html: c.body_html || "",
        created_at: c.created_at,
        children: Array.isArray(c.children) ? mapList(c.children) : [],
      }));
    return Array.isArray(raw) ? mapList(raw) : [];
  } catch {
    return [];
  }
}

function normalizeTitleForDedupe(title?: string | null): string {
  if (!title) return "";
  return title
    .replace(/[\u200a\u200b\u202f\u00a0]/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function fetchLiveMediumArticles(): Promise<Post[]> {
  if (typeof window === "undefined") return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);

  try {
    const res = await fetch(`/api/medium-sync?_t=${Date.now()}`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.articles) ? (data.articles as Post[]) : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveMediumArticleBySlug(slug: string): Promise<Post | null> {
  if (typeof window === "undefined" || !slug) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(`/api/medium-sync?slug=${encodeURIComponent(slug)}`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (data?.post as Post) ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function combineBakedAndLive(bakedPosts: Post[], livePosts: Post[] = []): Post[] {
  const byId = new Map<string, Post>();
  for (const bp of bakedPosts) {
    byId.set(bp.id, bp);
  }
  for (const lp of livePosts) {
    const prev = byId.get(lp.id);
    byId.set(lp.id, {
      ...prev,
      ...lp,
      content:
        lp.content &&
        typeof lp.content === "object" &&
        typeof (lp.content as any).html === "string" &&
        (lp.content as any).html.length > 0
          ? lp.content
          : prev?.content ?? lp.content ?? {},
    });
  }
  return Array.from(byId.values());
}

function mergePosts(
  supabasePosts: Post[],
  bakedDevtoPosts: Post[],
  liveDevtoPosts: Post[] = [],
  bakedMediumPosts: Post[] = [],
  liveMediumPosts: Post[] = [],
): Post[] {
  const combinedDevto = combineBakedAndLive(bakedDevtoPosts, liveDevtoPosts);
  const combinedMedium = combineBakedAndLive(bakedMediumPosts, liveMediumPosts);

  const bySlug = new Map<string, Post>();
  const byTitle = new Map<string, string>();

  for (const sp of supabasePosts) {
    bySlug.set(sp.slug, sp);
    const norm = normalizeTitleForDedupe(sp.title);
    if (norm) byTitle.set(norm, sp.slug);
  }

  for (const dp of combinedDevto) {
    const canonicalSlug = extractPortfolioSlugFromCanonical(dp.canonical_url);
    const norm = normalizeTitleForDedupe(dp.title);
    const matchedSlug =
      (bySlug.has(dp.slug) && dp.slug) ||
      (canonicalSlug && bySlug.has(canonicalSlug) && canonicalSlug) ||
      (norm && byTitle.get(norm)) ||
      null;

    if (matchedSlug) {
      const existing = bySlug.get(matchedSlug)!;
      bySlug.set(matchedSlug, {
        ...existing,
        external_url: existing.external_url || dp.external_url,
        positive_reactions_count: dp.positive_reactions_count,
        comments_count: dp.comments_count,
        tags: existing.tags?.length ? existing.tags : dp.tags,
        devto_id: dp.id.replace(/^devto-/, ""),
      });
    } else {
      bySlug.set(dp.slug, dp);
      if (norm) byTitle.set(norm, dp.slug);
    }
  }

  for (const mp of combinedMedium) {
    const canonicalSlug = extractPortfolioSlugFromCanonical(mp.canonical_url);
    const norm = normalizeTitleForDedupe(mp.title);
    const matchedSlug =
      (bySlug.has(mp.slug) && mp.slug) ||
      (canonicalSlug && bySlug.has(canonicalSlug) && canonicalSlug) ||
      (norm && byTitle.get(norm)) ||
      null;

    if (matchedSlug) {
      const existing = bySlug.get(matchedSlug)!;
      bySlug.set(matchedSlug, {
        ...existing,
        medium_url: existing.medium_url || mp.external_url,
        tags: existing.tags?.length ? existing.tags : mp.tags,
      });
    } else {
      bySlug.set(mp.slug, {
        ...mp,
        medium_url: mp.external_url,
      });
      if (norm) byTitle.set(norm, mp.slug);
    }
  }

  const platformRank = (p: Post) =>
    p.platform === "medium" ? 2 : p.platform === "devto" ? 1 : 0;

  const merged = Array.from(bySlug.values());
  merged.sort((a, b) => {
    const da = a.published_at ? new Date(a.published_at).getTime() : 0;
    const db = b.published_at ? new Date(b.published_at).getTime() : 0;
    if (db !== da) return db - da;
    return platformRank(a) - platformRank(b);
  });

  return merged;
}

export async function getPublishedPosts(category?: Category): Promise<Post[]> {
  const supabasePromise = (async () => {
    const timeout = new Promise<Post[]>((resolve) => setTimeout(() => resolve([]), 2500));
    const queryTask = (async () => {
      try {
        let query = supabase
          .from("posts")
          .select("*")
          .eq("is_published", true)
          .order("published_at", { ascending: false });
        if (category) query = query.eq("category", category);
        const { data, error } = await query;
        if (error) return [];
        return (data as Post[]) ?? [];
      } catch {
        return [];
      }
    })();
    return Promise.race([queryTask, timeout]);
  })();

  const [supabasePosts, liveDevtoPosts, liveMediumPosts] = await Promise.all([
    supabasePromise,
    typeof window !== "undefined" ? fetchLiveDevToArticles() : Promise.resolve([]),
    typeof window !== "undefined" ? fetchLiveMediumArticles() : Promise.resolve([]),
  ]);

  const bakedDevto = (devtoPostsRaw as unknown as Post[]).filter((p) => p.is_published);
  const bakedMedium = (mediumPostsRaw as unknown as Post[]).filter((p) => p.is_published);
  const merged = mergePosts(
    supabasePosts,
    bakedDevto,
    liveDevtoPosts,
    bakedMedium,
    liveMediumPosts,
  );

  return merged.filter((p) => {
    if (!p.is_published) return false;
    if (category && p.category !== category) return false;
    return true;
  });
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  if (!slug) return null;

  try {
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .single();
    if (!error && data) return data as Post;
  } catch (err) {
    console.warn("Could not load post by slug from Supabase:", err);
  }

  const bakedDevto = (devtoPostsRaw as unknown as Post[]).find((p) => p.slug === slug);
  const bakedMedium = (mediumPostsRaw as unknown as Post[]).find((p) => p.slug === slug);

  // If browser runtime, check live Dev.to or Medium for brand-new slugs or updated counts
  if (typeof window !== "undefined") {
    const [liveDevto, liveMedium] = await Promise.all([
      bakedMedium ? Promise.resolve(null) : fetchLiveDevToArticleBySlug(slug),
      bakedDevto ? Promise.resolve(null) : fetchLiveMediumArticleBySlug(slug),
    ]);

    if (liveDevto || bakedDevto) {
      const base = bakedDevto ?? liveDevto!;
      const merged = liveDevto
        ? {
            ...base,
            ...liveDevto,
            content:
              liveDevto.content &&
              typeof liveDevto.content === "object" &&
              typeof (liveDevto.content as any).html === "string" &&
              (liveDevto.content as any).html.length > 0
                ? liveDevto.content
                : base.content,
          }
        : base;

      const matchingMed = (mediumPostsRaw as unknown as Post[]).find(
        (m) => normalizeTitleForDedupe(m.title) === normalizeTitleForDedupe(merged.title),
      );
      return matchingMed
        ? { ...merged, medium_url: matchingMed.external_url }
        : merged;
    }

    if (liveMedium || bakedMedium) {
      const base = bakedMedium ?? liveMedium!;
      return liveMedium
        ? {
            ...base,
            ...liveMedium,
            medium_url: liveMedium.external_url || base.external_url,
            content:
              liveMedium.content &&
              typeof liveMedium.content === "object" &&
              typeof (liveMedium.content as any).html === "string" &&
              (liveMedium.content as any).html.length > 0
                ? liveMedium.content
                : base.content,
          }
        : { ...base, medium_url: base.external_url };
    }
  }

  if (bakedDevto) {
    const matchingMed = (mediumPostsRaw as unknown as Post[]).find(
      (m) => normalizeTitleForDedupe(m.title) === normalizeTitleForDedupe(bakedDevto.title),
    );
    return matchingMed
      ? { ...bakedDevto, medium_url: matchingMed.external_url }
      : bakedDevto;
  }

  return bakedMedium ? { ...bakedMedium, medium_url: bakedMedium.external_url } : null;
}

export async function getPostImages(postId: string): Promise<PostImage[]> {
  if (!isUuid(postId)) return [];
  const { data } = await supabase
    .from("post_images")
    .select("*")
    .eq("post_id", postId)
    .order("sort_order");
  return (data as PostImage[]) ?? [];
}

export async function getComments(postId: string): Promise<Comment[]> {
  if (!isUuid(postId)) return [];
  const { data } = await supabase
    .from("comments")
    .select("*")
    .eq("post_id", postId)
    .eq("is_approved", true)
    .order("created_at", { ascending: true });
  return (data as Comment[]) ?? [];
}

export async function getPendingComments(): Promise<Comment[]> {
  const { data, error } = await supabase
    .from("comments")
    .select("*")
    .eq("is_approved", false)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data as Comment[]) ?? [];
}

export async function approveComment(id: string): Promise<void> {
  const { error } = await supabase
    .from("comments")
    .update({ is_approved: true })
    .eq("id", id);
  if (error) throw error;
}

export async function removeComment(id: string): Promise<void> {
  const { error } = await supabase.from("comments").delete().eq("id", id);
  if (error) throw error;
}

export async function getLikeCount(postId: string): Promise<number> {
  if (!isUuid(postId)) return 0;
  const { data, error } = await supabase.rpc("get_like_count", {
    target_post_id: postId,
  });
  if (error) return 0;
  return typeof data === "number" ? data : 0;
}

export async function hasLiked(
  postId: string,
  fingerprint: string,
): Promise<boolean> {
  if (!isUuid(postId)) return false;
  const { data } = await supabase.rpc("has_liked", {
    target_post_id: postId,
    visitor_token: fingerprint,
  });
  return data === true;
}

export async function toggleLike(
  postId: string,
  fingerprint: string,
): Promise<boolean> {
  if (!isUuid(postId)) return false;
  const { data, error } = await supabase.rpc("toggle_like", {
    target_post_id: postId,
    visitor_token: fingerprint,
  });
  if (error) throw error;
  return data === true;
}

export async function addComment(
  postId: string,
  authorName: string,
  content: string,
  authorEmail?: string,
): Promise<Comment | null> {
  if (!isUuid(postId)) return null;
  const { data, error } = await supabase
    .from("comments")
    .insert({
      post_id: postId,
      author_name: authorName,
      content,
      author_email: authorEmail || null,
      is_approved: false,
    })
    .select()
    .single();
  if (error) return null;
  return data as Comment;
}

export async function getAllPosts(): Promise<Post[]> {
  let supabasePosts: Post[] = [];
  const [sbResult, liveDevto, liveMedium] = await Promise.all([
    (async () => {
      try {
        const { data, error } = await supabase
          .from("posts")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && data) return data as Post[];
      } catch (err) {
        console.warn("Could not fetch remote posts:", err);
      }
      return [];
    })(),
    typeof window !== "undefined" ? fetchLiveDevToArticles() : Promise.resolve([]),
    typeof window !== "undefined" ? fetchLiveMediumArticles() : Promise.resolve([]),
  ]);
  supabasePosts = sbResult;

  return mergePosts(
    supabasePosts,
    devtoPostsRaw as unknown as Post[],
    liveDevto,
    mediumPostsRaw as unknown as Post[],
    liveMedium,
  );
}

export async function upsertPost(
  post: Partial<Post> & { title: string; slug: string; category: Category },
): Promise<Post> {
  const row: Record<string, unknown> = {
    title: post.title,
    slug: post.slug,
    category: post.category,
    excerpt: post.excerpt ?? null,
    content: post.content ?? {},
    cover_image_url: post.cover_image_url ?? null,
    is_published: Boolean(post.is_published),
    published_at: post.published_at ?? null,
    read_time_minutes: post.read_time_minutes ?? 3,
    updated_at: new Date().toISOString(),
  };
  if (isUuid(post.id)) {
    row.id = post.id;
  }

  const { data, error } = await supabase
    .from("posts")
    .upsert(row, { onConflict: "slug" })
    .select()
    .single();
  if (error) throw error;
  return data as Post;
}

export async function deletePost(id: string): Promise<void> {
  if (!isUuid(id)) return;
  await supabase.from("posts").delete().eq("id", id);
}

export async function uploadImage(
  file: File,
  folder = "posts",
): Promise<string> {
  const ext = file.name.split(".").pop();
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage
    .from("blog-images")
    .upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from("blog-images").getPublicUrl(path);
  return data.publicUrl;
}

export async function addPostImage(
  postId: string,
  url: string,
  caption?: string,
  sortOrder = 0,
): Promise<PostImage | null> {
  const { data, error } = await supabase
    .from("post_images")
    .insert({
      post_id: postId,
      url,
      caption: caption || null,
      sort_order: sortOrder,
    })
    .select()
    .single();
  if (error) return null;
  return data as PostImage;
}

export interface Subscriber {
  id: string;
  email: string;
  is_active: boolean;
  subscribed_at: string;
}

export async function subscribeEmail(
  email: string,
): Promise<{ success: boolean; message: string; alreadySubscribed?: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, message: "Please enter a valid email address." };
  }

  const { error } = await supabase
    .from("subscribers")
    .insert({ email: cleanEmail });
  if (error) {
    if (error.code === "23505") {
      return {
        success: true,
        message: "You're already subscribed! 💌",
        alreadySubscribed: true,
      };
    }
    return {
      success: false,
      message: "Could not subscribe right now. Please try again.",
    };
  }
  return { success: true, message: "You're on the list! Welcome aboard 🎉" };
}

export async function getSubscribersCount(): Promise<number> {
  const { count, error } = await supabase
    .from("subscribers")
    .select("*", { count: "exact", head: true })
    .eq("is_active", true);
  if (error) return 0;
  return count ?? 0;
}

export async function getSubscribers(): Promise<Subscriber[]> {
  const { data, error } = await supabase
    .from("subscribers")
    .select("*", { count: "exact" })
    .eq("is_active", true)
    .order("subscribed_at", { ascending: false });
  if (error) return [];
  return (data as Subscriber[]) ?? [];
}
