import { useEffect, useState } from "react";
import {
  CATEGORIES,
  getPublishedPosts,
  type Category,
  type Post,
} from "@/lib/supabase";
import SubscribeBox from "@/components/blog/SubscribeBox";

function formatDate(date: string | null): string {
  if (!date) return "Unpublished";
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

function extractExcerpt(post: Post): string {
  if (post.excerpt && post.excerpt.trim()) {
    return post.excerpt.trim();
  }
  try {
    if (!post.content) return "";
    if (typeof post.content === "string") {
      return post.content.replace(/<[^>]*>/g, "").trim().slice(0, 150);
    }
    const nodes = (post.content as any)?.content;
    if (Array.isArray(nodes)) {
      const texts: string[] = [];
      const traverse = (node: any) => {
        if (node.text) texts.push(node.text);
        if (Array.isArray(node.content)) {
          node.content.forEach(traverse);
        }
      };
      nodes.forEach(traverse);
      const combined = texts.join(" ").trim();
      if (combined) {
        return combined.length > 150 ? combined.slice(0, 150) + "..." : combined;
      }
    }
  } catch {
    // fallback safely
  }
  return "";
}

function PostCard({ post }: { post: Post }) {
  const category = CATEGORIES[post.category];
  const excerpt = extractExcerpt(post);
  const catColor = category?.color || "#b45309";
  const postUrl = `/blog/${post.slug}`;
  const isDevToOrigin = post.platform === "devto";
  const isMediumOrigin = post.platform === "medium";
  const devtoUrl =
    isDevToOrigin || (!isMediumOrigin && post.external_url?.includes("dev.to"))
      ? post.external_url
      : undefined;
  const mediumUrl = post.medium_url || (isMediumOrigin ? post.external_url : undefined);
  const hasDevToLink = isDevToOrigin || Boolean(devtoUrl);
  const hasMediumLink = isMediumOrigin || Boolean(mediumUrl);

  const badgeLabel =
    hasDevToLink && hasMediumLink
      ? "DEV · MEDIUM"
      : hasDevToLink
        ? "DEV.TO"
        : hasMediumLink
          ? "MEDIUM"
          : null;

  return (
    <article
      className={`post-card group ${hasDevToLink ? "post-card-devto" : hasMediumLink ? "post-card-medium" : ""}`}
    >
      <a
        href={postUrl}
        className="post-card-hitbox"
        aria-label={`Read article: ${post.title}`}
      />

      {post.cover_image_url ? (
        <div className="post-card-cover">
          <img
            src={post.cover_image_url}
            alt={post.title}
            className="post-card-img"
            loading="lazy"
          />
          <div className="post-card-cover-overlay" />
          {badgeLabel && (
            <div
              className={
                hasMediumLink && !hasDevToLink
                  ? "post-card-badge-devto post-card-badge-medium"
                  : "post-card-badge-devto"
              }
              title={
                hasDevToLink
                  ? "Synced with Dev.to"
                  : "Archived from Medium (@kumardivyanshu118)"
              }
            >
              <span>{badgeLabel}</span>
            </div>
          )}
        </div>
      ) : (
        <div
          className="post-card-strip"
          style={{ "--cat-accent": catColor } as React.CSSProperties}
        >
          <div className="post-card-strip-grid" aria-hidden="true" />
          <span className="post-card-strip-tag font-mono">
            {hasDevToLink
              ? "DEV // Cross-Post"
              : hasMediumLink
                ? "MEDIUM // Archive"
                : `Log // ${category?.label || post.category}`}
          </span>
        </div>
      )}

      <div className="post-card-body">
        <div className="post-card-meta">
          <span
            className="post-cat-pill"
            style={{ "--cat-color": catColor } as React.CSSProperties}
          >
            <span className="cat-pill-dot" aria-hidden="true" />
            <span>
              {category?.label || post.category}
            </span>
          </span>

          {hasDevToLink && (
            <span
              className="platform-pill devto"
              title={isDevToOrigin ? "Synced from Dev.to" : "Cross-posted on Dev.to"}
            >
              <span className="platform-dot" aria-hidden="true" />
              <span>DEV</span>
            </span>
          )}

          {hasMediumLink && (
            <span
              className="platform-pill medium"
              title="Archived from Medium (@kumardivyanshu118)"
            >
              <span className="platform-dot platform-dot-medium" aria-hidden="true" />
              <span>MEDIUM</span>
            </span>
          )}

          <span className="post-meta-sep" aria-hidden="true">·</span>
          <time
            dateTime={post.published_at ?? undefined}
            className="post-meta-date"
          >
            {formatDate(post.published_at)}
          </time>
          <span className="post-meta-sep" aria-hidden="true">·</span>
          <span className="post-meta-time">
            {post.read_time_minutes} min read
          </span>

          {(post.positive_reactions_count ?? 0) > 0 && (
            <>
              <span className="post-meta-sep" aria-hidden="true">·</span>
              <span className="post-meta-reactions" title={`${post.positive_reactions_count} reactions on Dev.to`}>
                <span className="reaction-heart" aria-hidden="true">♥</span> {post.positive_reactions_count}
              </span>
            </>
          )}
        </div>

        <h2 className="post-card-title">
          <a href={postUrl} tabIndex={-1} className="post-card-title-link">
            {post.title}
          </a>
        </h2>

        {excerpt ? <p className="post-card-excerpt">{excerpt}</p> : null}

        <div className="post-card-foot">
          <span className="post-read-link">
            <span>Read Article</span>
            <span className="post-read-arrow" aria-hidden="true">→</span>
          </span>
          <div className="post-foot-links">
            {devtoUrl && (
              <a
                href={devtoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="post-foot-meta font-mono devto-ext-pill"
                title="Open discussion on Dev.to"
                onClick={(e) => e.stopPropagation()}
              >
                <span>dev.to</span>
                <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 12L12 4M6 4h6v6" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </a>
            )}
            {mediumUrl && (
              <a
                href={mediumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="post-foot-meta font-mono devto-ext-pill"
                title="Read original story on Medium"
                onClick={(e) => e.stopPropagation()}
              >
                <span>medium</span>
                <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 12L12 4M6 4h6v6" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </a>
            )}
            {!devtoUrl && !mediumUrl && (
              <span className="post-foot-meta font-mono">
                Pub // {post.slug}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function BlogIndex({
  initialPosts = [],
}: {
  initialPosts?: Post[];
}) {
  const [category, setCategory] = useState<Category | null>(null);
  const [allPosts, setAllPosts] = useState<Post[]>(initialPosts);

  useEffect(() => {
    let isCurrent = true;

    getPublishedPosts()
      .then((data) => {
        if (isCurrent && data && data.length > 0) {
          setAllPosts(data);
        }
      })
      .catch(() => {
        // Retain static initialPosts cleanly if offline
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  const posts = category
    ? allPosts.filter((p) => p.category === category)
    : allPosts;
  const loading = false;

  return (
    <div className="writing-index">
      <div className="writing-filters" aria-label="Writing categories">
        <button
          type="button"
          className={`filter-chip ${category === null ? "active" : ""}`}
          onClick={() => setCategory(null)}
        >
          <span className="chip-dot" aria-hidden="true"></span>
          <span>All Notes</span>
        </button>
        {(
          Object.entries(CATEGORIES) as [
            Category,
            (typeof CATEGORIES)[Category],
          ][]
        ).map(([key, item]) => (
          <button
            type="button"
            key={key}
            className={`filter-chip ${category === key ? "active" : ""}`}
            onClick={() => setCategory(key)}
          >
            <span
              className="chip-dot"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            ></span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      {loading ? (
        <div className="writing-loading" aria-label="Loading notes">
          <span className="writing-spinner" aria-hidden="true"></span>
        </div>
      ) : posts.length ? (
        <div className="post-list">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <div className="writing-empty">
          <div className="empty-badge">
            <span className="pulse-dot" aria-hidden="true"></span>
            <span>Working Archive</span>
          </div>
          <h3 className="empty-title">No published notes in this section yet</h3>
          <p className="empty-desc">
            The archive is being assembled from implementation notes, post-mortems, and technical write-ups.
          </p>
          {category !== null && (
            <button
              type="button"
              className="empty-reset-btn"
              onClick={() => setCategory(null)}
            >
              ← View all categories
            </button>
          )}
        </div>
      )}
      <SubscribeBox variant="banner" />
    </div>
  );
}
