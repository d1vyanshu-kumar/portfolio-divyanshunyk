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

  return (
    <article className="post-card group">
      <a
        href={postUrl}
        className="post-card-hitbox"
        aria-label={`Read note: ${post.title}`}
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
        </div>
      ) : (
        <div
          className="post-card-strip"
          style={{ "--cat-accent": catColor } as React.CSSProperties}
        >
          <div className="post-card-strip-grid" aria-hidden="true" />
          <span className="post-card-strip-tag font-mono">
            Log // {category?.label || post.category}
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
        </div>

        <h2 className="post-card-title">
          <a href={postUrl} tabIndex={-1} className="post-card-title-link">
            {post.title}
          </a>
        </h2>

        {excerpt ? <p className="post-card-excerpt">{excerpt}</p> : null}

        <div className="post-card-foot">
          <span className="post-read-link">
            <span>Read Note</span>
            <span className="post-read-arrow" aria-hidden="true">→</span>
          </span>
          <span className="post-foot-meta font-mono">
            Pub // {post.slug}
          </span>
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
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isCurrent = true;

    getPublishedPosts(category ?? undefined)
      .then((data) => {
        if (isCurrent && data) {
          setPosts(data);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setPosts([]);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [category]);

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
