import { useState, useEffect } from "react";
import type { User } from "@supabase/supabase-js";
import { useEditor, EditorContent } from "@tiptap/react";
import { BubbleMenu, FloatingMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import TiptapImage from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Typography from "@tiptap/extension-typography";
import Placeholder from "@tiptap/extension-placeholder";
import {
  supabase,
  isUuid,
  upsertPost,
  uploadImage,
  addPostImage,
  getPostImages,
  getAllPosts,
  getPostBySlug,
  getSubscribersCount,
  getPendingComments,
  approveComment,
  removeComment,
  deletePost,
  CATEGORIES,
  type Post,
  type PostImage,
  type Category,
  type Comment,
} from "@/lib/supabase";
import { tiptapJsonToMarkdown, getEditableContent } from "@/lib/markdown";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function checkDevSession(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.hostname !== "localhost") return false;
  const urlDev = new URLSearchParams(window.location.search).get("dev") === "1";
  const storedDev = localStorage.getItem("dev_admin_session") === "true";
  if (urlDev) {
    localStorage.setItem("dev_admin_session", "true");
    return true;
  }
  return storedDev;
}

function useAdminAuth() {
  const [user, setUser] = useState<User | null>(() => {
    return checkDevSession()
      ? ({ id: "local-dev-user", email: "kumardivyanshu118@gmail.com" } as User)
      : null;
  });
  const [email, setEmail] = useState("kumardivyanshu118@gmail.com");
  const [sent, setSent] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (checkDevSession()) {
      setUser({
        id: "local-dev-user",
        email: "kumardivyanshu118@gmail.com",
      } as User);
      setInitialLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      setInitialLoading(false);
    }, 1200);

    supabase.auth
      .getUser()
      .then(({ data }) => {
        clearTimeout(timer);
        if (data?.user?.email === "kumardivyanshu118@gmail.com") {
          setUser(data.user);
        } else if (checkDevSession()) {
          setUser({
            id: "local-dev-user",
            email: "kumardivyanshu118@gmail.com",
          } as User);
        } else {
          setUser(null);
        }
        setInitialLoading(false);
      })
      .catch((err) => {
        clearTimeout(timer);
        console.warn("Auth check fallback:", err);
        if (checkDevSession()) {
          setUser({
            id: "local-dev-user",
            email: "kumardivyanshu118@gmail.com",
          } as User);
        } else {
          setUser(null);
        }
        setInitialLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, session) => {
      if (session?.user?.email === "kumardivyanshu118@gmail.com") {
        setUser(session.user);
      } else if (checkDevSession()) {
        setUser({
          id: "local-dev-user",
          email: "kumardivyanshu118@gmail.com",
        } as User);
      } else {
        setUser(null);
      }
      setInitialLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const sendMagicLink = async (e?: React.SyntheticEvent) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    setAuthError(null);
    if (email.trim().toLowerCase() !== "kumardivyanshu118@gmail.com") {
      setAuthError("This writing desk is restricted to kumardivyanshu118@gmail.com.");
      return;
    }
    setSendingLink(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      });

      if (error) {
        console.warn("Supabase auth response notice:", error);
        if (
          error.status === 429 ||
          error.message?.toLowerCase().includes("rate limit")
        ) {
          // Email was already dispatched in this window; transition to the confirmation screen
          setSent(true);
        } else {
          setAuthError(error.message);
        }
      } else {
        setSent(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to dispatch link";
      setAuthError(msg);
    } finally {
      setSendingLink(false);
    }
  };

  const resetForm = () => {
    setSent(false);
    setAuthError(null);
  };

  const devLogin = () => {
    localStorage.setItem("dev_admin_session", "true");
    setUser({
      id: "local-dev-user",
      email: "kumardivyanshu118@gmail.com",
    } as User);
  };

  const signOut = () => {
    localStorage.removeItem("dev_admin_session");
    setUser(null);
    return supabase.auth.signOut();
  };

  return {
    user,
    email,
    setEmail,
    sent,
    initialLoading,
    sendingLink,
    authError,
    resetForm,
    sendMagicLink,
    devLogin,
    signOut,
  };
}

function LoginScreen({
  email,
  setEmail,
  sent,
  sendingLink,
  authError,
  resetForm,
  sendMagicLink,
  devLogin,
}: ReturnType<typeof useAdminAuth>) {
  const isLocalhost =
    import.meta.env.DEV ||
    (typeof window !== "undefined" && window.location.hostname === "localhost");

  return (
    <div className="admin-login">
      <div className="admin-login-card">
        <div className="admin-login-icon">🔐</div>
        <h1 className="admin-login-title">Writing Desk</h1>
        <p className="admin-login-sub">
          Editorial studio for Divyanshu Kumar. Passwordless authentication.
        </p>

        {sent ? (
          <div className="admin-login-sent">
            <span className="sent-icon">📬</span>
            <h2 className="sent-heading">Check Your Inbox</h2>
            <p className="sent-text">
              We sent a magic sign-in link to <span className="email-pill">{email}</span>.
            </p>
            <p className="sent-desc">
              Click the <strong>Sign in</strong> link inside the email to access your writing desk.
            </p>

            <button
              type="button"
              className="admin-back-btn"
              onClick={resetForm}
            >
              ← Use a different email or resend
            </button>
          </div>
        ) : (
          <div className="admin-login-form">
            <input
              type="email"
              className="admin-login-input"
              placeholder="kumardivyanshu118@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  sendMagicLink();
                }
              }}
            />
            <button
              type="button"
              className="admin-login-btn"
              disabled={sendingLink}
              onClick={() => sendMagicLink()}
            >
              {sendingLink ? (
                <>
                  <span className="btn-spinner" /> Dispatching magic link...
                </>
              ) : (
                "Send Magic Link →"
              )}
            </button>

            {authError && (
              <div className="admin-auth-alert">
                <p>⚠️ {authError}</p>
              </div>
            )}
          </div>
        )}

        {isLocalhost && (
          <div className="admin-dev-card">
            <div className="dev-card-header">
              <span className="dev-chip">⚡ LOCALHOST DEV FAST-TRACK</span>
            </div>
            <p className="dev-card-desc">
              Want to skip opening email? Enter your writing studio instantly on localhost:
            </p>
            <button
              type="button"
              className="dev-enter-btn"
              onClick={devLogin}
            >
              Enter Writing Desk (Dev Session) →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface EditorPaneProps {
  post: Partial<Post>;
  onSave: () => void;
  onBack: () => void;
}

function getStoredDevtoMap(): Record<string, { id: string; url?: string }> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem("devto_post_map") || "{}");
  } catch {
    return {};
  }
}

function saveStoredDevtoMapping(slug: string, id: string, url?: string) {
  if (typeof window === "undefined" || !slug || !id) return;
  try {
    const map = getStoredDevtoMap();
    map[slug] = { id: String(id), url };
    localStorage.setItem("devto_post_map", JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function EditorPane({ post: initialPost, onSave, onBack }: EditorPaneProps) {
  const initialSlug = initialPost.slug ?? "";
  const initialDevtoId =
    initialPost.devto_id ||
    (typeof initialPost.id === "string" && initialPost.id.startsWith("devto-")
      ? initialPost.id.replace(/^devto-/, "")
      : getStoredDevtoMap()[initialSlug]?.id || "");

  const [title, setTitle] = useState(initialPost.title ?? "");
  const [slug, setSlug] = useState(initialSlug);
  const [category, setCategory] = useState<Category>(
    initialPost.category ?? "lifemode",
  );
  const [excerpt, setExcerpt] = useState(initialPost.excerpt ?? "");
  const [coverUrl, setCoverUrl] = useState(initialPost.cover_image_url ?? "");
  const [isPublished, setIsPublished] = useState(
    initialPost.is_published ?? false,
  );
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState(isUuid(initialPost.id) ? initialPost.id! : "");
  const [devtoArticleId, setDevtoArticleId] = useState(initialDevtoId);
  const [images, setImages] = useState<PostImage[]>([]);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [crossPostDevTo, setCrossPostDevTo] = useState(
    Boolean(initialDevtoId || initialPost.platform === "devto"),
  );
  const [crossPostMedium, setCrossPostMedium] = useState(false);
  const [devtoTags, setDevtoTags] = useState(() => {
    if (Array.isArray(initialPost.tags) && initialPost.tags.length > 0) {
      return initialPost.tags.slice(0, 4).join(", ");
    }
    return initialPost.category === "deepwork"
      ? "java, distributedsystems, devops"
      : "opensource, career, programming";
  });
  const [devtoKey, setDevtoKey] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("devto_api_key") || "";
    }
    return "";
  });
  const [mediumKey, setMediumKey] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("medium_api_key") || "";
    }
    return "";
  });

  const initialContent = getEditableContent(initialPost.content);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TiptapImage.configure({ inline: false, allowBase64: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Underline,
      Link.configure({ openOnClick: false }),
      Typography,
      Placeholder.configure({
        placeholder: "Start writing... use '/' for blocks & commands",
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: { class: "tiptap-editor-content" },
    },
  });

  useEffect(() => {
    if (isUuid(savedId)) {
      getPostImages(savedId).then(setImages).catch(() => {});
    }
  }, [savedId]);

  useEffect(() => {
    if (!initialPost.slug && title && !savedId && !devtoArticleId) {
      setSlug(slugify(title));
    }
  }, [title]);

  const wordCount = editor
    ? editor.getText().trim().split(/\s+/).filter(Boolean).length
    : 0;
  const calculatedReadTime = Math.max(1, Math.ceil(wordCount / 200));

  const handleSave = async (publish = false) => {
    if (!editor || !title.trim() || !slug.trim()) {
      alert("Please enter both a Title and a URL Slug before saving.");
      return;
    }
    setSaving(true);
    const content = editor.getJSON();
    const newReadTime = calculatedReadTime;
    const willPublish = publish || isPublished;

    const payload = {
      ...(isUuid(savedId) ? { id: savedId } : {}),
      title: title.trim(),
      slug: slug.trim(),
      category,
      excerpt: excerpt.trim() || null,
      content,
      cover_image_url: coverUrl || null,
      is_published: willPublish,
      published_at: willPublish
        ? initialPost.published_at || new Date().toISOString()
        : null,
      read_time_minutes: newReadTime,
    };

    try {
      const saved = await upsertPost(payload);
      setSavedId(saved.id);
      setIsPublished(saved.is_published);

      const markdownBody = tiptapJsonToMarkdown(content) || editor.getText();
      const parsedTags = devtoTags
        .split(",")
        .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9]/g, ""))
        .filter(Boolean)
        .slice(0, 4);
      const canonical =
        initialPost.platform === "devto" && initialPost.canonical_url
          ? initialPost.canonical_url
          : `https://portfolio-divyanshunyk.pages.dev/blog/${slug.trim()}`;

      const syncNotes: string[] = [];

      if (willPublish && crossPostDevTo) {
        if (!devtoKey.trim()) {
          syncNotes.push("Dev.to skipped (add key)");
        } else {
          try {
            const devtoRes = await fetch("/api/devto-publish", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-devto-api-key": devtoKey.trim(),
              },
              body: JSON.stringify({
                devtoArticleId: devtoArticleId || undefined,
                title: title.trim(),
                content: editor.getHTML(),
                markdown: markdownBody,
                published: true,
                canonical_url: canonical,
                cover_image_url: coverUrl || null,
                excerpt: excerpt.trim() || null,
                tags: parsedTags,
              }),
            });
            const devtoData = await devtoRes.json().catch(() => ({}));
            if (devtoRes.ok && devtoData?.id) {
              const newExtId = String(devtoData.id);
              setDevtoArticleId(newExtId);
              saveStoredDevtoMapping(slug.trim(), newExtId, devtoData.url);
              syncNotes.push(devtoArticleId ? "Dev.to updated" : "Dev.to published");
            } else {
              syncNotes.push(`Dev.to: ${devtoData.error || "failed"}`);
            }
          } catch (err) {
            console.warn("Dev.to cross-post notice:", err);
          }
        }
      }

      if (willPublish && crossPostMedium && mediumKey.trim()) {
        try {
          const medRes = await fetch("/api/medium-publish", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-medium-api-key": mediumKey.trim(),
            },
            body: JSON.stringify({
              title: title.trim(),
              content: editor.getHTML(),
              markdown: markdownBody,
              published: true,
              canonical_url: canonical,
              tags: parsedTags,
            }),
          });
          const medData = await medRes.json().catch(() => ({}));
          if (medRes.ok && medData?.id) {
            syncNotes.push("Medium published");
          } else {
            syncNotes.push("Medium: use 1-click Import ↗");
          }
        } catch (err) {
          console.warn("Medium cross-post notice:", err);
        }
      }

      setSaveMsg(
        syncNotes.length > 0
          ? `✓ ${publish ? "Live!" : "Saved!"} (${syncNotes.join(" · ")})`
          : publish
            ? "✓ Published live!"
            : "✓ Saved draft",
      );

      setTimeout(() => setSaveMsg(""), 4000);
      if (publish) onSave();
    } catch (e) {
      console.warn("Remote save failed, caching locally:", e);
      // Fallback local storage backup so work is NEVER lost
      try {
        const localKey = "local_draft_posts";
        const currentDrafts: Post[] = JSON.parse(
          localStorage.getItem(localKey) || "[]",
        );
        const updatedPost: Post = {
          id: savedId || `local-${Date.now()}`,
          ...payload,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as Post;
        const filtered = currentDrafts.filter((p) => p.slug !== slug);
        localStorage.setItem(localKey, JSON.stringify([updatedPost, ...filtered]));
        setSaveMsg("✓ Saved to local cache!");
        setTimeout(() => setSaveMsg(""), 3000);
      } catch (_) {}
    } finally {
      setSaving(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const url = await uploadImage(file, "covers");
      setCoverUrl(url);
    } catch (err) {
      console.error("Cover upload failed:", err);
      alert("Could not upload image. Please check Supabase storage configuration.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleGalleryUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length || !savedId) return;
    setUploadingGallery(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const url = await uploadImage(files[i], "gallery");
        const img = await addPostImage(savedId, url, "", images.length + i);
        if (img) setImages((prev) => [...prev, img]);
      }
    } catch (err) {
      console.error("Gallery upload failed:", err);
    } finally {
      setUploadingGallery(false);
    }
  };

  if (!editor) return null;

  return (
    <div className="admin-editor">
      {/* Sticky Notion Toolbar */}
      <div className="editor-toolbar">
        <button className="editor-toolbar-back" onClick={onBack}>
          ← All Notes
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ font: "11px/1 var(--mono)", color: "var(--muted)" }}>
            {wordCount} words &middot; ~{calculatedReadTime} min read
          </span>
          {saveMsg && <span className="editor-save-msg">{saveMsg}</span>}
        </div>

        <div className="editor-toolbar-actions">
          {slug && (
            <a
              href={`/blog/${slug}`}
              target="_blank"
              rel="noreferrer"
              className="post-view-btn"
              title="Preview in new tab"
            >
              Preview ↗
            </a>
          )}
          <button
            className="editor-btn-draft"
            onClick={() => handleSave(false)}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Draft"}
          </button>
          <button
            className="editor-btn-publish"
            onClick={() => handleSave(true)}
            disabled={saving}
          >
            {isPublished ? "Update Post" : "Publish →"}
          </button>
        </div>
      </div>

      <div className="editor-layout">
        {/* Main Writing Canvas */}
        <div className="editor-main">
          {/* Notion-style Cover Image */}
          <div className="editor-cover-zone">
            {coverUrl ? (
              <div className="editor-cover-preview">
                <img src={coverUrl} alt="Cover image" />
                <button
                  className="editor-cover-remove"
                  onClick={() => setCoverUrl("")}
                  title="Remove cover"
                >
                  ✕
                </button>
              </div>
            ) : (
              <label className="editor-cover-upload">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  hidden
                />
                {uploadingCover ? "Uploading..." : "＋ Add Cover Image"}
              </label>
            )}
          </div>

          {/* Borderless Title */}
          <input
            className="editor-title-input"
            type="text"
            placeholder="Untitled Post"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          {/* Notion-Style Selection Bubble Menu */}
          <BubbleMenu editor={editor} className="bubble-menu">
            <button
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={editor.isActive("bold") ? "active" : ""}
              title="Bold"
            >
              B
            </button>
            <button
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={editor.isActive("italic") ? "active" : ""}
              title="Italic"
            >
              I
            </button>
            <button
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              className={editor.isActive("underline") ? "active" : ""}
              title="Underline"
            >
              U
            </button>
            <button
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={editor.isActive("strike") ? "active" : ""}
              title="Strikethrough"
            >
              S
            </button>
            <button
              onClick={() => editor.chain().focus().toggleCode().run()}
              className={editor.isActive("code") ? "active" : ""}
              title="Inline Code"
            >
              {"`"}
            </button>
            <button
              onClick={() => {
                const url = window.prompt("Enter link URL:");
                if (url) editor.chain().focus().setLink({ href: url }).run();
              }}
              className={editor.isActive("link") ? "active" : ""}
              title="Add Link"
            >
              🔗
            </button>
          </BubbleMenu>

          {/* Notion-Style Slash Block Menu */}
          <FloatingMenu editor={editor} className="floating-menu">
            <button
              type="button"
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
            >
              H1
            </button>
            <button
              type="button"
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
            >
              H2
            </button>
            <button
              type="button"
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 3 }).run()
              }
            >
              H3
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              • List
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              1. List
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              "Quote"
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            >
              {"</>"} Code
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleTaskList().run()}
            >
              ☑ Task
            </button>
            <button
              type="button"
              onClick={() => {
                const url = window.prompt("Image URL:");
                if (url) editor.chain().focus().setImage({ src: url }).run();
              }}
            >
              🖼 Image
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
            >
              ─ Divider
            </button>
          </FloatingMenu>

          {/* TipTap Document Area */}
          <EditorContent editor={editor} className="editor-content-area" />
        </div>

        {/* Inspector Meta Sidebar */}
        <aside className="editor-sidebar">
          <div className="sidebar-section">
            <label className="sidebar-label">Category</label>
            <select
              className="sidebar-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
            >
              {(
                Object.entries(CATEGORIES) as [
                  Category,
                  (typeof CATEGORIES)[Category],
                ][]
              ).map(([key, cat]) => (
                <option key={key} value={key}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sidebar-section">
            <label className="sidebar-label">URL Slug</label>
            <input
              className="sidebar-input"
              type="text"
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              placeholder="my-post-slug"
            />
            <span className="sidebar-hint">/blog/{slug || "..."}</span>
          </div>

          <div className="sidebar-section">
            <label className="sidebar-label">
              Excerpt <span style={{ opacity: 0.6 }}>({excerpt.length}/300)</span>
            </label>
            <textarea
              className="sidebar-textarea"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Short note summary for previews & RSS..."
              rows={3}
              maxLength={300}
            />
          </div>

          <div className="sidebar-section">
            <label className="sidebar-label sidebar-label-row">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="sidebar-checkbox"
              />
              <span>Published live to blog</span>
            </label>
          </div>

          <div className="sidebar-section">
            <label className="sidebar-label sidebar-label-row">
              <input
                type="checkbox"
                checked={crossPostDevTo}
                onChange={(e) => setCrossPostDevTo(e.target.checked)}
                className="sidebar-checkbox"
              />
              <span>
                {devtoArticleId ? "Sync updates to Dev.to" : "Cross-post to Dev.to profile"}
              </span>
            </label>
            {crossPostDevTo && (
              <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div>
                  <input
                    type="text"
                    className="sidebar-input font-mono"
                    style={{ fontSize: "11px", marginBottom: "2px" }}
                    placeholder="java, opensource, devops"
                    value={devtoTags}
                    onChange={(e) => setDevtoTags(e.target.value)}
                  />
                  <span className="sidebar-hint" style={{ fontSize: "10.5px" }}>
                    Dev.to tags (up to 4, alphanumeric comma-separated)
                  </span>
                </div>
                <div>
                  <input
                    type="password"
                    className="sidebar-input font-mono"
                    style={{ fontSize: "11px", marginBottom: "4px" }}
                    placeholder="Dev.to API Key"
                    value={devtoKey}
                    onChange={(e) => {
                      setDevtoKey(e.target.value);
                      if (typeof window !== "undefined") {
                        localStorage.setItem("devto_api_key", e.target.value);
                      }
                    }}
                  />
                  <span className="sidebar-hint" style={{ fontSize: "10.5px" }}>
                    Saved locally. Get key at dev.to/settings/extensions.
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="sidebar-section">
            <label className="sidebar-label sidebar-label-row">
              <input
                type="checkbox"
                checked={crossPostMedium}
                onChange={(e) => setCrossPostMedium(e.target.checked)}
                className="sidebar-checkbox"
              />
              <span>Cross-post / Import to Medium</span>
            </label>
            {crossPostMedium && (
              <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="post-view-btn"
                    style={{ fontSize: "11px", padding: "5px 9px" }}
                    onClick={() => {
                      const url = `https://portfolio-divyanshunyk.pages.dev/blog/${slug.trim()}`;
                      navigator.clipboard?.writeText(url).catch(() => {});
                      window.open("https://medium.com/p/import", "_blank", "noopener,noreferrer");
                      setSaveMsg("✓ Live URL copied! Paste into Medium Importer.");
                      setTimeout(() => setSaveMsg(""), 3500);
                    }}
                    disabled={!slug.trim()}
                  >
                    Import to Medium ↗
                  </button>
                  <button
                    type="button"
                    className="post-view-btn"
                    style={{ fontSize: "11px", padding: "5px 9px" }}
                    onClick={() => {
                      const md = tiptapJsonToMarkdown(editor.getJSON()) || editor.getText();
                      navigator.clipboard?.writeText(`# ${title.trim()}\n\n${md}`).catch(() => {});
                      setSaveMsg("✓ Markdown copied to clipboard!");
                      setTimeout(() => setSaveMsg(""), 2500);
                    }}
                  >
                    Copy Markdown
                  </button>
                </div>
                <div>
                  <input
                    type="password"
                    className="sidebar-input font-mono"
                    style={{ fontSize: "11px", marginBottom: "4px" }}
                    placeholder="Legacy Medium Token (optional)"
                    value={mediumKey}
                    onChange={(e) => {
                      setMediumKey(e.target.value);
                      if (typeof window !== "undefined") {
                        localStorage.setItem("medium_api_key", e.target.value);
                      }
                    }}
                  />
                  <span className="sidebar-hint" style={{ fontSize: "10.5px" }}>
                    Medium deprecated new API tokens; use the 1-click Story Importer above after publishing live.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Photo Album upload */}
          <div className="sidebar-section">
            <label className="sidebar-label">Photo Album / Gallery</label>
            {!isUuid(savedId) ? (
              <p className="sidebar-hint">
                Save a draft first to enable gallery photo attachments.
              </p>
            ) : (
              <>
                <label className="gallery-upload-btn">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleGalleryUpload}
                    hidden
                  />
                  {uploadingGallery ? "Uploading..." : "＋ Add Photos"}
                </label>
                {images.length > 0 && (
                  <div className="gallery-thumbs">
                    {images.map((img) => (
                      <img
                        key={img.id}
                        src={img.url}
                        alt={img.caption ?? "Attached photo"}
                        className="gallery-thumb"
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

interface DashboardProps {
  posts: Post[];
  syncingDevTo: boolean;
  syncStatus: string;
  onSyncDevTo: () => void;
  onNew: () => void;
  onEdit: (post: Post) => void;
  onDelete: (id: string) => void;
  onSignOut: () => void;
}

function Dashboard({
  posts,
  syncingDevTo,
  syncStatus,
  onSyncDevTo,
  onNew,
  onEdit,
  onDelete,
  onSignOut,
}: DashboardProps) {
  const [subCount, setSubCount] = useState<number>(0);
  const [pendingComments, setPendingComments] = useState<Comment[]>([]);
  const [tab, setTab] = useState<"all" | "published" | "drafts" | "comments">("all");

  useEffect(() => {
    getSubscribersCount()
      .then(setSubCount)
      .catch(() => {});
    getPendingComments()
      .then(setPendingComments)
      .catch(() => {});
  }, []);

  const handleApproveComment = async (id: string) => {
    await approveComment(id);
    setPendingComments((comments) =>
      comments.filter((comment) => comment.id !== id),
    );
  };

  const handleRemoveComment = async (id: string) => {
    await removeComment(id);
    setPendingComments((comments) =>
      comments.filter((comment) => comment.id !== id),
    );
  };

  const publishedPosts = posts.filter((p) => p.is_published);
  const draftPosts = posts.filter((p) => !p.is_published);

  const displayedPosts =
    tab === "published"
      ? publishedPosts
      : tab === "drafts"
        ? draftPosts
        : posts;

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <div className="dashboard-title-wrap">
          <a href="/blog" className="dashboard-nav-back">
            ← View Public Blog (/blog)
          </a>
          <h1 className="dashboard-title">Writing Desk</h1>
          <div className="dashboard-sub">
            <span className="dashboard-badge">
              ✍️ {posts.length} note{posts.length !== 1 ? "s" : ""}
            </span>
            <span className="dashboard-badge">
              📬 {subCount} subscriber{subCount !== 1 ? "s" : ""}
            </span>
            {syncStatus && (
              <span className="dashboard-badge" style={{ color: "var(--fg)" }}>
                {syncStatus}
              </span>
            )}
            {pendingComments.length > 0 && (
              <span
                className="dashboard-badge"
                style={{
                  color: "#d97706",
                  borderColor: "rgba(245, 158, 11, 0.4)",
                }}
              >
                💬 {pendingComments.length} comment
                {pendingComments.length !== 1 ? "s" : ""} pending
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="post-view-btn"
            onClick={onSyncDevTo}
            disabled={syncingDevTo}
            title="Fetch latest posts from Dev.to & Medium"
          >
            {syncingDevTo ? "Syncing..." : "↻ Sync Platforms"}
          </button>
          <button
            type="button"
            className="post-view-btn"
            onClick={onSignOut}
            title="Sign out of writing desk"
          >
            Sign out
          </button>
          <button className="dashboard-new-btn" onClick={onNew}>
            ＋ New Note
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid var(--line)", paddingBottom: "10px" }}>
        <button
          type="button"
          onClick={() => setTab("all")}
          style={{
            padding: "6px 12px",
            borderRadius: "6px",
            background: tab === "all" ? "var(--fg)" : "transparent",
            color: tab === "all" ? "var(--bg)" : "var(--muted)",
            border: 0,
            font: "550 12.5px var(--sans)",
            cursor: "pointer",
          }}
        >
          All ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("published")}
          style={{
            padding: "6px 12px",
            borderRadius: "6px",
            background: tab === "published" ? "var(--fg)" : "transparent",
            color: tab === "published" ? "var(--bg)" : "var(--muted)",
            border: 0,
            font: "550 12.5px var(--sans)",
            cursor: "pointer",
          }}
        >
          Published ({publishedPosts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("drafts")}
          style={{
            padding: "6px 12px",
            borderRadius: "6px",
            background: tab === "drafts" ? "var(--fg)" : "transparent",
            color: tab === "drafts" ? "var(--bg)" : "var(--muted)",
            border: 0,
            font: "550 12.5px var(--sans)",
            cursor: "pointer",
          }}
        >
          Drafts ({draftPosts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("comments")}
          style={{
            padding: "6px 12px",
            borderRadius: "6px",
            background: tab === "comments" ? "var(--fg)" : "transparent",
            color: tab === "comments" ? "var(--bg)" : "var(--muted)",
            border: 0,
            font: "550 12.5px var(--sans)",
            cursor: "pointer",
          }}
        >
          Comments ({pendingComments.length})
        </button>
      </div>

      {tab !== "comments" ? (
        <div className="dashboard-posts">
          {displayedPosts.length === 0 ? (
            <div className="dashboard-empty">
              <span className="dashboard-empty-icon">📝</span>
              <p>No notes in this view yet. Start your next technical write-up!</p>
              <button className="dashboard-empty-btn" onClick={onNew}>
                Start Writing Note
              </button>
            </div>
          ) : (
            displayedPosts.map((post) => {
              const cat = CATEGORIES[post.category] || CATEGORIES.lifemode;
              const isNativeRecord = isUuid(post.id);
              const isMediumOrigin = post.platform === "medium";
              const isDevToOrigin = post.platform === "devto";
              const devtoUrl =
                isDevToOrigin || (!isMediumOrigin && post.external_url?.includes("dev.to"))
                  ? post.external_url
                  : undefined;
              const mediumUrl =
                post.medium_url || (isMediumOrigin ? post.external_url : undefined);
              return (
                <div key={post.id} className="dashboard-post-row">
                  <div className="dashboard-post-info">
                    <div className="dashboard-post-meta-top">
                      <span
                        className="dashboard-post-cat"
                        style={{ color: cat.color }}
                      >
                        {cat.label}
                      </span>
                      {(isDevToOrigin || devtoUrl) && (
                        <span
                          className="dashboard-post-cat"
                          style={{
                            fontSize: "10px",
                            fontFamily: "var(--mono)",
                            border: "1px solid var(--line-2)",
                            padding: "1px 6px",
                            borderRadius: "9999px",
                          }}
                        >
                          DEV.TO
                        </span>
                      )}
                      {(isMediumOrigin || mediumUrl) && (
                        <span
                          className="dashboard-post-cat"
                          style={{
                            fontSize: "10px",
                            fontFamily: "var(--mono)",
                            border: "1px solid var(--line-2)",
                            padding: "1px 6px",
                            borderRadius: "9999px",
                          }}
                        >
                          MEDIUM
                        </span>
                      )}
                      <span
                        className={`dashboard-post-status ${post.is_published ? "published" : "draft"}`}
                      >
                        {post.is_published ? "● Published" : "○ Draft"}
                      </span>
                      <span style={{ color: "var(--muted)" }}>
                        {post.read_time_minutes ?? 3} min read
                      </span>
                    </div>

                    <h3 className="dashboard-post-title">
                      {post.title || "Untitled"}
                    </h3>

                    <span className="dashboard-post-slug">
                      /blog/{post.slug}
                    </span>
                  </div>

                  <div className="dashboard-post-actions">
                    <a
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      className="post-view-btn"
                      rel="noreferrer"
                      title="View on portfolio blog"
                    >
                      View ↗
                    </a>
                    {devtoUrl && (
                      <a
                        href={devtoUrl}
                        target="_blank"
                        className="post-view-btn"
                        rel="noreferrer"
                        title="Open original on Dev.to"
                      >
                        Dev.to ↗
                      </a>
                    )}
                    {mediumUrl && (
                      <a
                        href={mediumUrl}
                        target="_blank"
                        className="post-view-btn"
                        rel="noreferrer"
                        title="Open original on Medium"
                      >
                        Medium ↗
                      </a>
                    )}
                    <button
                      className="post-edit-btn"
                      onClick={() => onEdit(post)}
                      title={isNativeRecord ? "Edit note" : "Edit & import to studio"}
                    >
                      Edit
                    </button>
                    {isNativeRecord && (
                      <button
                        className="post-delete-btn"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete note "${post.title || "Untitled"}" from portfolio? This action cannot be undone.`,
                            )
                          )
                            onDelete(post.id);
                        }}
                        title="Delete portfolio copy"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <section className="admin-comment-review" aria-label="Pending comment review">
          <div className="comment-review-header">
            <h2 className="comment-review-title">💬 Comments Moderation Queue</h2>
            <p className="comment-review-sub">
              Comments remain private until approved. Approved comments appear on public notes.
            </p>
          </div>

          {pendingComments.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: "14px", margin: "16px 0 0" }}>
              Zero comments waiting for review. Inbox is clean! ✨
            </p>
          ) : (
            pendingComments.map((comment) => (
              <article key={comment.id} className="comment-review-item">
                <div className="comment-review-content">
                  <div className="comment-review-author">
                    <span>{comment.author_name}</span>
                    {comment.author_email && (
                      <span className="comment-review-email">
                        ({comment.author_email})
                      </span>
                    )}
                  </div>
                  <p className="comment-review-text">{comment.content}</p>
                </div>
                <div className="comment-review-actions">
                  <button
                    type="button"
                    className="comment-btn-approve"
                    onClick={() => handleApproveComment(comment.id)}
                  >
                    Approve ✓
                  </button>
                  <button
                    type="button"
                    className="comment-btn-reject"
                    onClick={() => handleRemoveComment(comment.id)}
                  >
                    Delete ✕
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
}

interface AdminEditorProps {
  isDevPreview?: boolean;
  initialView?: "dashboard" | "editor";
}

export default function AdminEditor({
  isDevPreview = false,
  initialView = "dashboard",
}: AdminEditorProps) {
  const auth = useAdminAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [syncingDevTo, setSyncingDevTo] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
  const [currentPost, setCurrentPost] = useState<Partial<Post> | null>(() => {
    return initialView === "editor"
      ? {
          title: "Designing Zero-Touch Host Orchestration in Quarkus Native",
          slug: "zero-touch-host-orchestration",
          category: "deepwork",
          excerpt:
            "How we eliminated GraalVM dynamic reflection dead branches and solved concurrent host port collision deadlocks.",
        }
      : null;
  });
  const [view, setView] = useState<"dashboard" | "editor">(initialView);

  const isClientDev =
    typeof window !== "undefined" &&
    window.location.hostname === "localhost" &&
    (window.location.search.includes("dev=1") ||
      window.location.search.includes("preview=dashboard") ||
      window.location.search.includes("preview=editor") ||
      localStorage.getItem("dev_admin_session") === "true");

  const activeUser = isDevPreview || isClientDev
    ? ({ id: "dev-local-user", email: "kumardivyanshu118@gmail.com" } as User)
    : auth.user;

  const loadPosts = (showFeedback = false) => {
    if (showFeedback) setSyncingDevTo(true);
    return getAllPosts()
      .then((data) => {
        setPosts(data);
        if (showFeedback) {
          const devtoCount = data.filter(
            (p) => p.platform === "devto" || Boolean(p.devto_id) || p.external_url?.includes("dev.to"),
          ).length;
          const mediumCount = data.filter(
            (p) => p.platform === "medium" || Boolean(p.medium_url),
          ).length;
          setSyncStatus(`✓ Synced ${devtoCount} Dev.to · ${mediumCount} Medium`);
          setTimeout(() => setSyncStatus(""), 3500);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch remote posts:", err);
        try {
          const cached: Post[] = JSON.parse(
            localStorage.getItem("local_draft_posts") || "[]",
          );
          if (cached && cached.length > 0) setPosts(cached);
        } catch (_) {}
      })
      .finally(() => {
        if (showFeedback) setSyncingDevTo(false);
      });
  };

  useEffect(() => {
    if (activeUser) {
      loadPosts();
    }
  }, [activeUser]);

  const handleNew = () => {
    setCurrentPost({});
    setView("editor");
  };

  const handleEdit = async (post: Post) => {
    // Hydrate full content if a newly published Dev.to post came from summary list
    const hasContent =
      (typeof post.content === "string" && post.content.length > 0) ||
      (post.content &&
        typeof post.content === "object" &&
        Object.keys(post.content).length > 0);
    if (!hasContent && post.slug) {
      const full = await getPostBySlug(post.slug).catch(() => null);
      setCurrentPost(full ?? post);
    } else {
      setCurrentPost(post);
    }
    setView("editor");
  };

  const handleBack = () => {
    setView("dashboard");
    loadPosts();
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePost(id);
      setPosts((prev) => prev.filter((p) => p.id !== id));
    } catch (_) {
      try {
        const cached: Post[] = JSON.parse(
          localStorage.getItem("local_draft_posts") || "[]",
        );
        const filtered = cached.filter((p) => p.id !== id);
        localStorage.setItem("local_draft_posts", JSON.stringify(filtered));
        setPosts((prev) => prev.filter((p) => p.id !== id));
      } catch (_) {}
    }
  };

  if (auth.initialLoading) {
    return (
      <div className="admin-loading">
        <div className="admin-spinner" />
        <span style={{ font: "12px var(--mono)", color: "var(--muted)" }}>
          Opening writing desk...
        </span>
      </div>
    );
  }

  if (!activeUser) {
    return <LoginScreen {...auth} />;
  }

  if (view === "editor" && currentPost !== null) {
    return (
      <EditorPane post={currentPost} onSave={handleBack} onBack={handleBack} />
    );
  }

  return (
    <Dashboard
      posts={posts}
      syncingDevTo={syncingDevTo}
      syncStatus={syncStatus}
      onSyncDevTo={() => loadPosts(true)}
      onNew={handleNew}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onSignOut={auth.signOut}
    />
  );
}
