import { marked } from 'marked';
import type { JSONContent } from '@tiptap/core';

/**
 * Converts a standard CommonMark/GFM Markdown string into TipTap-compatible HTML,
 * including GFM task list checkboxes (<ul data-type="taskList">).
 */
export function markdownToEditorHtml(markdown: string): string {
  const trimmed = markdown.trim();
  if (!trimmed) return '<p></p>';

  const rawHtml = marked.parse(trimmed, {
    gfm: true,
    breaks: false,
    async: false,
  }) as string;

  // Transform standard GFM checkbox lists into TipTap's TaskList / TaskItem structure
  // marked outputs: <ul>\n<li><input disabled="" type="checkbox"> text</li>\n</ul>
  // or with checked=""
  const withTaskItems = rawHtml.replace(
    /<li>\s*(?:<p>)?\s*<input\s+([^>]*type="checkbox"[^>]*)>\s*([\s\S]*?)(?:<\/p>)?\s*<\/li>/gi,
    (_match, attrs: string, inner: string) => {
      const isChecked = /checked/i.test(attrs);
      const cleanInner = inner.trim();
      const body = cleanInner.startsWith('<p>') ? cleanInner : `<p>${cleanInner}</p>`;
      return `<li data-type="taskItem" data-checked="${isChecked ? 'true' : 'false'}">${body}</li>`;
    }
  );

  // Mark any <ul> that directly contains taskItem entries as data-type="taskList"
  const withTaskLists = withTaskItems.replace(
    /<ul>(\s*<li data-type="taskItem"[\s\S]*?)<\/ul>/gi,
    '<ul data-type="taskList">$1</ul>'
  );

  return withTaskLists;
}

function serializeInline(nodes: JSONContent[] | undefined): string {
  if (!nodes || nodes.length === 0) return '';

  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '  \n';
      if (node.type !== 'text') return '';

      let text = node.text ?? '';
      const marks = node.marks ?? [];

      // Apply code first so inner syntax isn't altered
      const hasCode = marks.some((m) => m.type === 'code');
      if (hasCode) {
        const tick = text.includes('`') ? '``' : '`';
        text = `${tick}${text}${tick}`;
      }

      for (const mark of marks) {
        if (mark.type === 'code') continue;
        if (mark.type === 'bold') {
          text = `**${text}**`;
        } else if (mark.type === 'italic') {
          text = `*${text}*`;
        } else if (mark.type === 'strike') {
          text = `~~${text}~~`;
        } else if (mark.type === 'link') {
          const href = typeof mark.attrs?.href === 'string' ? mark.attrs.href : '';
          if (href) {
            text = `[${text}](${href})`;
          }
        }
      }

      return text;
    })
    .join('');
}

function serializeBlock(node: JSONContent, indent = ''): string {
  switch (node.type) {
    case 'paragraph': {
      const content = serializeInline(node.content);
      return content ? `${indent}${content}` : '';
    }
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      const prefix = '#'.repeat(level);
      return `${indent}${prefix} ${serializeInline(node.content)}`;
    }
    case 'blockquote': {
      const inner = (node.content ?? [])
        .map((child) => serializeBlock(child, ''))
        .filter(Boolean)
        .join('\n\n');
      return inner
        .split('\n')
        .map((line) => `${indent}> ${line}`)
        .join('\n');
    }
    case 'codeBlock': {
      const lang = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
      const code = (node.content ?? []).map((n) => n.text ?? '').join('');
      return `${indent}\`\`\`${lang}\n${code}\n${indent}\`\`\``;
    }
    case 'horizontalRule': {
      return `${indent}---`;
    }
    case 'bulletList': {
      return (node.content ?? [])
        .map((item) => serializeListItem(item, '- ', indent))
        .join('\n');
    }
    case 'orderedList': {
      const start = Number(node.attrs?.start ?? 1);
      return (node.content ?? [])
        .map((item, idx) => serializeListItem(item, `${start + idx}. `, indent))
        .join('\n');
    }
    case 'taskList': {
      return (node.content ?? [])
        .map((item) => {
          const checked = Boolean(item.attrs?.checked);
          return serializeListItem(item, checked ? '- [x] ' : '- [ ] ', indent);
        })
        .join('\n');
    }
    default:
      return serializeInline(node.content);
  }
}

function serializeListItem(item: JSONContent, marker: string, indent: string): string {
  const children = item.content ?? [];
  if (children.length === 0) return `${indent}${marker}`;

  const lines: string[] = [];
  children.forEach((child, index) => {
    if (index === 0 && child.type === 'paragraph') {
      lines.push(`${indent}${marker}${serializeInline(child.content)}`);
    } else if (
      child.type === 'bulletList' ||
      child.type === 'orderedList' ||
      child.type === 'taskList'
    ) {
      lines.push(serializeBlock(child, `${indent}  `));
    } else {
      const block = serializeBlock(child, `${indent}  `);
      if (block) lines.push(block);
    }
  });
  return lines.join('\n');
}

/**
 * Serializes a TipTap ProseMirror JSON document into clean, canonical
 * CommonMark/GFM Markdown for portable local-first storage and search.
 */
export function editorJsonToMarkdown(doc: JSONContent): string {
  const blocks = (doc.content ?? [])
    .map((node) => serializeBlock(node))
    .filter((block, idx, arr) => {
      // Keep non-empty blocks; avoid trailing blank lines
      if (block.trim().length > 0) return true;
      return idx > 0 && idx < arr.length - 1 && arr[idx - 1].trim().length > 0;
    });

  return blocks.join('\n\n').trim();
}
