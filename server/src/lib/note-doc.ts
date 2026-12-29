/** Rich text document of a notebook page (ProseMirror JSON) and its conversion from legacy blocks. */

export type DocNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};

export type LegacyBlock = {
  type: string;
  content: string;
  checked: boolean;
  collapsed: boolean;
  toggleBody: string;
  indentLevel: number;
  blockColor: string | null;
  linkedPageId: string | null;
};

type Branch = { block: LegacyBlock; children: Branch[] };

export function emptyDoc(): DocNode {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

function inline(text: string): DocNode[] | undefined {
  const out: DocNode[] = [];
  text.split('\n').forEach((line, index) => {
    if (index > 0) out.push({ type: 'hardBreak' });
    if (line) out.push({ type: 'text', text: line });
  });
  return out.length > 0 ? out : undefined;
}

function node(type: string, attrs: Record<string, unknown>, content?: DocNode[]): DocNode {
  const kept = Object.fromEntries(Object.entries(attrs).filter(([, v]) => v !== null && v !== undefined));
  return {
    type,
    ...(Object.keys(kept).length > 0 ? { attrs: kept } : null),
    ...(content && content.length > 0 ? { content } : null),
  };
}

const paragraph = (text: string, color: string | null = null) =>
  node('paragraph', { color }, inline(text));

const LISTS: Record<string, { list: string; item: string }> = {
  bullet: { list: 'bulletList', item: 'listItem' },
  numbered: { list: 'orderedList', item: 'listItem' },
  todo: { list: 'taskList', item: 'taskItem' },
};

/** Only these block types can own nested blocks; children of anything else stay on its level. */
const canNest = (type: string) => type in LISTS || type === 'toggle';

function toTree(blocks: LegacyBlock[]): Branch[] {
  const roots: Branch[] = [];
  const stack: { branch: Branch; level: number }[] = [];
  for (const block of blocks) {
    const branch: Branch = { block, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].level >= block.indentLevel) stack.pop();
    const parent = [...stack].reverse().find((entry) => canNest(entry.branch.block.type));
    (parent ? parent.branch.children : roots).push(branch);
    stack.push({ branch, level: block.indentLevel });
  }
  return roots;
}

function branchesToNodes(branches: Branch[]): DocNode[] {
  const out: DocNode[] = [];
  for (const { block, children } of branches) {
    const color = block.blockColor && block.blockColor !== 'default' ? block.blockColor : null;
    const nested = branchesToNodes(children);
    const list = LISTS[block.type];

    if (list) {
      const item = node(
        list.item,
        { color, checked: block.type === 'todo' ? block.checked : null },
        [paragraph(block.content), ...nested],
      );
      const last = out[out.length - 1];
      if (last?.type === list.list) {
        last.content!.push(item);
      } else {
        out.push({ type: list.list, content: [item] });
      }
      continue;
    }

    switch (block.type) {
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
        out.push(node('heading', { level: Number(block.type[1]), color }, inline(block.content)));
        break;
      case 'quote':
        out.push(node('blockquote', { color }, [paragraph(block.content)]));
        break;
      case 'callout':
        out.push(node('callout', { color }, [paragraph(block.content)]));
        break;
      case 'code':
        out.push(
          node('codeBlock', { color }, block.content ? [{ type: 'text', text: block.content }] : undefined),
        );
        break;
      case 'toggle':
        out.push(
          node('toggle', { color, collapsed: block.collapsed }, [
            paragraph(block.content),
            ...(block.toggleBody ? block.toggleBody.split('\n').map((line) => paragraph(line)) : []),
            ...nested,
          ]),
        );
        break;
      case 'divider':
        out.push({ type: 'horizontalRule' });
        break;
      case 'page':
        if (block.linkedPageId) out.push(node('pageLink', { pageId: block.linkedPageId }));
        break;
      default:
        out.push(paragraph(block.content, color));
    }
  }
  return out;
}

export function blocksToDoc(blocks: LegacyBlock[]): DocNode {
  const content = branchesToNodes(toTree(blocks));
  return content.length > 0 ? { type: 'doc', content } : emptyDoc();
}

const TEXT_BLOCKS = new Set(['paragraph', 'heading', 'codeBlock']);

/** Plain text of a document, one line per text block. Used for search. */
export function docToText(doc: DocNode): string {
  const lines: string[] = [];
  const visit = (current: DocNode) => {
    if (TEXT_BLOCKS.has(current.type)) {
      const line = (current.content ?? [])
        .map((child) => (child.type === 'hardBreak' ? '\n' : (child.text ?? '')))
        .join('');
      if (line.trim()) lines.push(line);
      return;
    }
    current.content?.forEach(visit);
  };
  visit(doc);
  return lines.join('\n');
}

export function linkedPageIds(doc: DocNode): string[] {
  const ids = new Set<string>();
  const visit = (current: DocNode) => {
    if (current.type === 'pageLink' && typeof current.attrs?.pageId === 'string') {
      ids.add(current.attrs.pageId);
    }
    current.content?.forEach(visit);
  };
  visit(doc);
  return [...ids];
}

/** A short piece of the text around the first match, for search results. */
export function snippetAround(text: string, query: string, radius = 48): string | null {
  const flat = text.replace(/\s+/g, ' ').trim();
  const at = flat.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return null;
  const from = Math.max(0, at - radius);
  const to = Math.min(flat.length, at + query.length + radius);
  return `${from > 0 ? '…' : ''}${flat.slice(from, to)}${to < flat.length ? '…' : ''}`;
}
