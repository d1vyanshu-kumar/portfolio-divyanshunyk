import { useState, useEffect, useRef } from "react";
import {
  supabase,
  isUuid,
  getComments,
  getDevToComments,
  getLikeCount,
  hasLiked,
  toggleLike,
  addComment,
  getPostImages,
  getPostBySlug,
  getFingerprint,
  CATEGORIES,
  type Post,
  type Comment,
  type DevToComment,
  type PostImage,
} from "@/lib/supabase";
import { generateHTML } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TiptapImage from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Typography from "@tiptap/extension-typography";
import SubscribeBox from "@/components/blog/SubscribeBox";

const TIPTAP_EXTENSIONS = [
  StarterKit,
  TiptapImage,
  TaskList,
  TaskItem,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  Underline,
  Link.configure({ openOnClick: true }),
  Typography,
];

function resolveSlugFromLocation(propSlug?: string): string {
  if (propSlug && propSlug.trim()) return propSlug.trim();
  if (typeof window === "undefined") return "";
  const querySlug = new URLSearchParams(window.location.search).get("slug");
  if (querySlug && querySlug.trim()) return querySlug.trim();
  const path = window.location.pathname.replace(/^\/blog\/?/, "").replace(/\/$/, "");
  if (!path || path === "read") return "";
  return decodeURIComponent(path);
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.max(0, Math.floor(diff / 60000));
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

function ImageAlbum({ images }: { images: PostImage[] }) {
  const [lightbox, setLightbox] = useState<PostImage | null>(null);
  if (images.length === 0) return null;
  return (
    <section className="post-album">
      <h3 className="post-album-title">Gallery</h3>
      <div className={`album-grid album-grid-${Math.min(images.length, 3)}`}>
        {images.map((img) => (
          <button
            key={img.id}
            className="album-item"
            onClick={() => setLightbox(img)}
          >
            <img
              src={img.url}
              alt={img.caption ?? "Gallery image"}
              loading="lazy"
            />
            {img.caption && (
              <span className="album-caption">{img.caption}</span>
            )}
          </button>
        ))}
      </div>
      {lightbox && (
        <div
          className="lightbox"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button
              className="lightbox-close"
              onClick={() => setLightbox(null)}
              aria-label="Close"
            >
              ✕
            </button>
            <img src={lightbox.url} alt={lightbox.caption ?? ""} />
            {lightbox.caption && (
              <p className="lightbox-caption">{lightbox.caption}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function LikeButton({ postId }: { postId: string }) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(0);
  const [fp, setFp] = useState("");
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (!isUuid(postId)) return;
    getFingerprint().then(async (fingerprint) => {
      setFp(fingerprint);
      const [c, l] = await Promise.all([
        getLikeCount(postId),
        hasLiked(postId, fingerprint),
      ]);
      setCount(c);
      setLiked(l);
    });
  }, [postId]);

  const handleLike = async () => {
    if (!fp || !isUuid(postId)) return;
    setAnimating(true);
    try {
      const nextLiked = await toggleLike(postId, fp);
      setLiked(nextLiked);
      setCount((current) => Math.max(0, current + (nextLiked ? 1 : -1)));
    } finally {
      setTimeout(() => setAnimating(false), 300);
    }
  };

  return (
    <button
      className={`like-btn ${liked ? "liked" : ""} ${animating ? "pop" : ""}`}
      onClick={handleLike}
      aria-label={liked ? "Unlike this post" : "Like this post"}
    >
      <span className="like-heart" aria-hidden="true">
        {liked ? "♥" : "♡"}
      </span>
      <span className="like-count">{count}</span>
      <span className="like-label">{liked ? "Liked" : "Like"}</span>
    </button>
  );
}

function CommentSection({ postId }: { postId: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isUuid(postId)) return;
    getComments(postId).then(setComments);
    const channel = supabase
      .channel(`comments-${postId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "comments",
          filter: `post_id=eq.${postId}`,
        },
        (payload) => {
          const c = payload.new as Comment;
          if (c.is_approved) {
            setComments((prev) => [...prev, c]);
            setTimeout(
              () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
              100,
            );
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [postId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !text.trim() || !isUuid(postId)) return;
    setSubmitting(true);
    await addComment(postId, name.trim(), text.trim());
    setName("");
    setText("");
    setSubmitted(true);
    setSubmitting(false);
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <section className="comment-section">
      <h3 className="comment-section-title">
        {comments.length > 0
          ? `${comments.length} Comment${comments.length !== 1 ? "s" : ""}`
          : "Discussion"}
      </h3>
      <div className="comments-list">
        {comments.map((c) => (
          <div key={c.id} className="comment-item">
            <div className="comment-avatar">
              {c.author_name[0].toUpperCase()}
            </div>
            <div className="comment-bubble">
              <div className="comment-meta">
                <strong className="comment-author">{c.author_name}</strong>
                <span className="comment-time">{timeAgo(c.created_at)}</span>
              </div>
              <p className="comment-text">{c.content}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <form className="comment-form" onSubmit={handleSubmit}>
        <input
          className="comment-input"
          type="text"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={80}
        />
        <textarea
          className="comment-textarea"
          placeholder="Add a thoughtful comment..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          maxLength={1000}
          rows={3}
        />
        <button
          type="submit"
          className="comment-submit"
          disabled={submitting || !name.trim() || !text.trim()}
        >
          {submitting
            ? "Sending..."
            : submitted
              ? "Sent for review"
              : "Submit comment"}
        </button>
      </form>
    </section>
  );
}

function DevToCommentThread({
  comments,
  depth = 0,
}: {
  comments: DevToComment[];
  depth?: number;
}) {
  if (!comments.length) return null;
  return (
    <>
      {comments.map((c) => (
        <div
          key={c.id}
          className="comment-thread-group"
          style={depth > 0 ? { marginLeft: "28px", marginTop: "8px" } : undefined}
        >
          <div className="comment-item">
            {c.author_avatar ? (
              <img
                src={c.author_avatar}
                alt={c.author_name}
                className="comment-avatar comment-avatar-img"
                loading="lazy"
              />
            ) : (
              <div className="comment-avatar">
                {c.author_name[0]?.toUpperCase() || "D"}
              </div>
            )}
            <div className="comment-bubble">
              <div className="comment-meta">
                <strong className="comment-author">{c.author_name}</strong>
                {c.author_username && (
                  <span className="comment-handle">@{c.author_username}</span>
                )}
                <span className="comment-time">{timeAgo(c.created_at)}</span>
              </div>
              <div
                className="comment-text devto-comment-html"
                dangerouslySetInnerHTML={{ __html: c.body_html }}
              />
            </div>
          </div>
          {c.children?.length > 0 && (
            <DevToCommentThread comments={c.children} depth={depth + 1} />
          )}
        </div>
      ))}
    </>
  );
}

function DevToDiscussionSection({
  articleId,
  externalUrl,
  commentCount,
}: {
  articleId: string;
  externalUrl?: string;
  commentCount: number;
}) {
  const [comments, setComments] = useState<DevToComment[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getDevToComments(articleId)
      .then(setComments)
      .finally(() => setLoaded(true));
  }, [articleId]);

  const count = Math.max(comments.length, commentCount);

  return (
    <section className="comment-section">
      <div className="comment-section-head">
        <h3 className="comment-section-title">
          {count > 0
            ? `${count} Dev.to Comment${count !== 1 ? "s" : ""}`
            : "Discussion on Dev.to"}
        </h3>
        {externalUrl && (
          <a
            href={`${externalUrl}#comments`}
            target="_blank"
            rel="noopener noreferrer"
            className="devto-reply-link"
          >
            Reply on Dev.to ↗
          </a>
        )}
      </div>

      {!loaded ? (
        <p className="comment-loading-note">Loading live Dev.to discussion...</p>
      ) : comments.length > 0 ? (
        <div className="comments-list">
          <DevToCommentThread comments={comments} />
        </div>
      ) : (
        <p className="comment-loading-note">
          No comments yet on Dev.to. Start the conversation on the original thread.
        </p>
      )}
    </section>
  );
}

function BackToBlogLink({
  label = "Back to Blog",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <a href="/blog" className={`post-back-link ${className}`.trim()}>
      <svg
        className="post-back-arrow"
        viewBox="0 0 24 24"
        width="15"
        height="15"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path
          d="M19 12H5M11 6l-6 6 6 6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{label}</span>
    </a>
  );
}

export default function BlogPost({
  slug = "",
  initialPost = null,
}: {
  slug?: string;
  initialPost?: Post | null;
}) {
  const [resolvedSlug, setResolvedSlug] = useState<string>(slug);
  const [post, setPost] = useState<Post | null>(initialPost);
  const [images, setImages] = useState<PostImage[]>([]);
  const [loading, setLoading] = useState(!initialPost);

  useEffect(() => {
    const activeSlug = resolveSlugFromLocation(slug);
    setResolvedSlug(activeSlug);
    if (!activeSlug) {
      setLoading(false);
      return;
    }

    let active = true;
    getPostBySlug(activeSlug)
      .then((p) => {
        if (!active) return;
        if (p) {
          setPost(p);
          if (typeof document !== "undefined" && p.title) {
            document.title = `${p.title} · Divyanshu Kumar`;
          }
          if (isUuid(p.id)) {
            getPostImages(p.id)
              .then((imgs) => {
                if (active) setImages(imgs);
              })
              .catch(() => {});
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="post-loading-state">
        <div className="post-loading-cover skeleton-pulse" />
        <div className="post-loading-body">
          <div className="skeleton-line short" />
          <div className="skeleton-line" style={{ height: "3rem" }} />
          <div className="skeleton-line" />
          <div className="skeleton-line medium" />
          <div className="skeleton-line" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="post-not-found">
        <span className="post-not-found-emoji">🌌</span>
        <h1>Post not found</h1>
        <p>
          {resolvedSlug
            ? `No published article matched "${resolvedSlug}".`
            : "This post may have been removed or the URL is wrong."}
        </p>
        <BackToBlogLink />
      </div>
    );
  }

  const cat = CATEGORIES[post.category] || CATEGORIES.lifemode;
  const isNativeUuid = isUuid(post.id);
  const isMediumOrigin = post.platform === "medium";
  const isDevToOrigin = post.platform === "devto";
  const devtoUrl =
    isDevToOrigin || (!isMediumOrigin && post.external_url?.includes("dev.to"))
      ? post.external_url
      : undefined;
  const mediumUrl = post.medium_url || (isMediumOrigin ? post.external_url : undefined);
  const showCrossPostBanner = Boolean(devtoUrl || mediumUrl || isDevToOrigin || isMediumOrigin);

  const contentHTML = (() => {
    try {
      if (typeof post.content === "string") return post.content;
      if (post.content && typeof (post.content as any).html === "string") {
        return (post.content as any).html;
      }
      if (typeof window === "undefined") {
        return (post.content as any)?.html || "";
      }
      if (!post.content || Object.keys(post.content).length === 0) return "";
      return generateHTML(
        post.content as Parameters<typeof generateHTML>[0],
        TIPTAP_EXTENSIONS,
      );
    } catch {
      return (post.content as any)?.html || "<p>Could not render content.</p>";
    }
  })();

  const showExcerptLead = (() => {
    if (!post.excerpt) return false;
    const plainContent = contentHTML.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
    const cleanExcerptPrefix = post.excerpt.replace(/\.\.\.$/, "").trim().toLowerCase().slice(0, 48);
    return !cleanExcerptPrefix || !plainContent.startsWith(cleanExcerptPrefix);
  })();

  return (
    <article className="blog-post-full">
      <nav className="post-top-nav" aria-label="Blog navigation">
        <BackToBlogLink />
        <span className="post-top-crumb">
          <a href="/blog">blog</a>
          <span aria-hidden="true">/</span>
          <span>{cat.label.toLowerCase()}</span>
        </span>
      </nav>
      {post.cover_image_url && (
        <div className="post-full-cover">
          <img src={post.cover_image_url} alt={post.title} />
          <div className="post-full-cover-overlay" />
        </div>
      )}
      <div className="post-full-body">
        <div className="post-full-meta">
          <span
            className="post-full-category"
            style={{ color: cat.color, borderColor: `${cat.color}40` }}
          >
            {cat.emoji} {cat.label}
          </span>
          <span className="post-full-read">
            {post.read_time_minutes} min read
          </span>
          {post.published_at && (
            <time className="post-full-date" dateTime={post.published_at}>
              {new Date(post.published_at).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </time>
          )}
        </div>
        <h1 className="post-full-title">{post.title}</h1>
        {showExcerptLead && <p className="post-full-excerpt">{post.excerpt}</p>}

        {showCrossPostBanner && (
          <div className="devto-banner">
            <div className="devto-banner-left">
              <span className={isMediumOrigin && !devtoUrl ? "devto-badge medium-badge" : "devto-badge"}>
                {devtoUrl && mediumUrl
                  ? "PUBLISHED ON DEV.TO & MEDIUM"
                  : isMediumOrigin
                    ? "MEDIUM ARCHIVE STORY"
                    : isDevToOrigin
                      ? "DEV.TO ARTICLE"
                      : "CROSS-POSTED"}
              </span>
              <span className="devto-sync-note">
                {devtoUrl
                  ? `Synced with Dev.to (@d1vyanshukumar) · ${post.positive_reactions_count ?? 0} reactions · ${post.comments_count ?? 0} comments`
                  : "Originally published on Medium (@kumardivyanshu118)"}
              </span>
            </div>
            <div className="devto-banner-actions">
              {devtoUrl && (
                <a
                  href={devtoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="devto-external-btn"
                >
                  <span>Discuss on Dev.to</span>
                  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M4 12L12 4M6 4h6v6" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </a>
              )}
              {mediumUrl && (
                <a
                  href={mediumUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="devto-external-btn medium-external-btn"
                >
                  <span>Read on Medium</span>
                  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M4 12L12 4M6 4h6v6" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </a>
              )}
            </div>
          </div>
        )}

        {contentHTML && (
          <div
            className="post-full-content tiptap-content"
            dangerouslySetInnerHTML={{ __html: contentHTML }}
          />
        )}

        {post.tags && post.tags.length > 0 && (
          <div className="post-full-tags" aria-label="Article tags">
            {post.tags.map((tag) => (
              <span key={tag} className="post-tag-chip">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <ImageAlbum images={images} />

        <div className="post-full-actions">
          {isNativeUuid ? (
            <LikeButton postId={post.id} />
          ) : devtoUrl ? (
            <a
              href={devtoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="like-btn"
            >
              <span className="like-heart" aria-hidden="true">♥</span>
              <span className="like-count">{post.positive_reactions_count ?? 0}</span>
              <span className="like-label">React on Dev.to ↗</span>
            </a>
          ) : mediumUrl ? (
            <a
              href={mediumUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="like-btn"
            >
              <span className="like-label">Clap & Read on Medium ↗</span>
            </a>
          ) : (
            <span />
          )}
          <BackToBlogLink />
        </div>

        {isNativeUuid ? (
          <CommentSection postId={post.id} />
        ) : devtoUrl || isDevToOrigin ? (
          <DevToDiscussionSection
            articleId={post.devto_id || post.id}
            externalUrl={devtoUrl}
            commentCount={post.comments_count ?? 0}
          />
        ) : mediumUrl ? (
          <section className="comment-section">
            <div className="comment-section-head">
              <h3 className="comment-section-title">Responses on Medium</h3>
              <a
                href={mediumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="devto-reply-link"
              >
                Respond on Medium ↗
              </a>
            </div>
            <p className="comment-loading-note">
              This historical post is archived from Medium (@kumardivyanshu118). Leave claps or responses directly on the Medium story.
            </p>
          </section>
        ) : null}

        <SubscribeBox variant="compact" />

        <nav className="post-bottom-nav" aria-label="End of post navigation">
          <BackToBlogLink label="Back to all articles" />
          <button
            type="button"
            className="post-back-link post-top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            <svg
              className="post-top-arrow"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                d="M12 19V5M6 11l6-6 6 6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Top</span>
          </button>
        </nav>
      </div>
    </article>
  );
}
