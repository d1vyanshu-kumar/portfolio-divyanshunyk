/**
 * Lightweight deterministic serializers between TipTap JSON, Dev.to HTML, and Markdown.
 */

interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: TipTapMark[];
  content?: TipTapNode[];
}

function renderInlineMarks(text: string, marks: TipTapMark[] = []): string {
  if (!text) return "";
  let out = text;

  for (const mark of marks) {
    switch (mark.type) {
      case "code":
        out = out.includes("`") ? `\`\` ${out} \`\`` : `\`${out}\``;
        break;
      case "bold":
        out = `**${out}**`;
        break;
      case "italic":
        out = `*${out}*`;
        break;
      case "strike":
        out = `~~${out}~~`;
        break;
      case "link": {
        const href = typeof mark.attrs?.href === "string" ? mark.attrs.href : "";
        if (href) out = `[${out}](${href})`;
        break;
      }
      default:
        break;
    }
  }

  return out;
}

function renderInlineChildren(nodes: TipTapNode[] = []): string {
  return nodes
    .map((node) => {
      if (node.type === "text") {
        return renderInlineMarks(node.text ?? "", node.marks);
      }
      if (node.type === "hardBreak") {
        return "  \n";
      }
      if (node.type === "image") {
        const src = String(node.attrs?.src ?? "");
        const alt = String(node.attrs?.alt ?? "");
        return src ? `![${alt}](${src})` : "";
      }
      if (Array.isArray(node.content)) {
        return renderInlineChildren(node.content);
      }
      return "";
    })
    .join("");
}

function renderListItems(
  items: TipTapNode[] = [],
  ordered: boolean,
  isTaskList = false,
  indent = "",
): string {
  return items
    .map((item, idx) => {
      const checked = Boolean(item.attrs?.checked);
      const bullet = isTaskList
        ? `- [${checked ? "x" : " "}] `
        : ordered
          ? `${idx + 1}. `
          : "- ";
      const childBlocks = (item.content ?? []).map((child) => {
        if (
          child.type === "bulletList" ||
          child.type === "orderedList" ||
          child.type === "taskList"
        ) {
          return renderBlock(child, indent + "  ");
        }
        return renderInlineChildren(child.content ?? []);
      });
      const first = childBlocks[0] ?? "";
      const rest = childBlocks.slice(1).filter(Boolean).join("\n");
      return rest ? `${indent}${bullet}${first}\n${rest}` : `${indent}${bullet}${first}`;
    })
    .join("\n");
}

function renderBlock(node: TipTapNode, indent = ""): string {
  switch (node.type) {
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 2)));
      return `${"#".repeat(level)} ${renderInlineChildren(node.content)}`;
    }
    case "paragraph":
      return renderInlineChildren(node.content);
    case "blockquote": {
      const inner = (node.content ?? [])
        .map((c) => renderBlock(c))
        .filter(Boolean)
        .join("\n\n");
      return inner
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
    }
    case "codeBlock": {
      const lang = typeof node.attrs?.language === "string" ? node.attrs.language : "";
      const code = (node.content ?? []).map((c) => c.text ?? "").join("");
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case "bulletList":
      return renderListItems(node.content, false, false, indent);
    case "orderedList":
      return renderListItems(node.content, true, false, indent);
    case "taskList":
      return renderListItems(node.content, false, true, indent);
    case "image": {
      const src = String(node.attrs?.src ?? "");
      const alt = String(node.attrs?.alt ?? "");
      return src ? `![${alt}](${src})` : "";
    }
    case "horizontalRule":
      return "---";
    default:
      if (Array.isArray(node.content)) {
        return node.content.map((c) => renderBlock(c, indent)).join("\n\n");
      }
      return node.text ?? "";
  }
}

export function tiptapJsonToMarkdown(doc: unknown): string {
  if (!doc || typeof doc !== "object") return "";
  const root = doc as TipTapNode;
  if (!Array.isArray(root.content)) return "";
  return root.content
    .map((block) => renderBlock(block))
    .filter((s) => s !== undefined && s !== null)
    .join("\n\n")
    .trim();
}

export function getEditableContent(content: unknown): Record<string, unknown> | string {
  if (!content) return "";
  if (typeof content === "string") return content;
  if (typeof content === "object") {
    const obj = content as Record<string, unknown>;
    if (obj.type === "doc") return obj;
    if (typeof obj.html === "string" && obj.html.trim()) return obj.html;
  }
  return "";
}

