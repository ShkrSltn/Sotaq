import type { Editor } from '@tiptap/core';
import { Fragment, type Node as DocNode, type NodeType, type ResolvedPos } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  Selection,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { canJoin } from '@tiptap/pm/transform';

import type { NoteBlockColor, NoteBlockType } from '@/features/notes/types';

/** A block as the writer sees it: a list item, a toggle or a quote counts as one. */
export type BlockUnit = { pos: number; node: DocNode };

/** Containers that move together with their first line. */
const CONTAINERS = new Set(['listItem', 'taskItem', 'toggle', 'callout', 'blockquote']);
const LIST_ITEMS = new Set(['listItem', 'taskItem']);
const LIST_TYPES: Partial<Record<NoteBlockType, { list: string; item: string }>> = {
  bullet: { list: 'bulletList', item: 'listItem' },
  numbered: { list: 'orderedList', item: 'listItem' },
  todo: { list: 'taskList', item: 'taskItem' },
};
const WRAPPERS: Partial<Record<NoteBlockType, string>> = {
  toggle: 'toggle',
  callout: 'callout',
  quote: 'blockquote',
};

function unitFromResolved($pos: ResolvedPos): BlockUnit | null {
  let depth = $pos.depth;
  if (depth === 0) {
    return $pos.nodeAfter ? { pos: $pos.pos, node: $pos.nodeAfter } : null;
  }
  while (
    depth > 1 &&
    CONTAINERS.has($pos.node(depth - 1).type.name) &&
    $pos.index(depth - 1) === 0
  ) {
    depth -= 1;
  }
  return { pos: $pos.before(depth), node: $pos.node(depth) };
}

export function unitAt(doc: DocNode, pos: number): BlockUnit | null {
  return unitFromResolved(doc.resolve(Math.max(0, Math.min(pos, doc.content.size))));
}

export function selectedUnit(state: EditorState): BlockUnit | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.isBlock) {
    return { pos: selection.from, node: selection.node };
  }
  return unitFromResolved(selection.$from);
}

/** Every unit touched by the selection, in document order. */
function selectedUnits(state: EditorState): BlockUnit[] {
  const { selection, doc } = state;
  if (selection.empty || selection instanceof NodeSelection) {
    const unit = selectedUnit(state);
    return unit ? [unit] : [];
  }
  const found = new Map<number, BlockUnit>();
  doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (node.isTextblock) {
      const unit = unitAt(doc, pos + 1);
      if (unit) found.set(unit.pos, unit);
      return false;
    }
    return true;
  });
  return [...found.values()].sort((a, b) => a.pos - b.pos);
}

export function blockTypeOf(state: EditorState, unit: BlockUnit): NoteBlockType {
  const { node } = unit;
  switch (node.type.name) {
    case 'heading':
      return `h${node.attrs.level as 1 | 2 | 3 | 4}`;
    case 'taskItem':
      return 'todo';
    case 'listItem':
      return state.doc.resolve(unit.pos).parent.type.name === 'orderedList' ? 'numbered' : 'bullet';
    case 'toggle':
      return 'toggle';
    case 'callout':
      return 'callout';
    case 'blockquote':
      return 'quote';
    case 'codeBlock':
      return 'code';
    case 'horizontalRule':
      return 'divider';
    case 'pageLink':
      return 'page';
    default:
      return 'paragraph';
  }
}

function textWithBreaks(block: DocNode): string {
  return block.textBetween(0, block.content.size, undefined, (leaf) =>
    leaf.type.name === 'hardBreak' ? '\n' : '',
  );
}

function inlineOf(block: DocNode, target: NodeType): Fragment {
  const { schema } = target;
  const text = textWithBreaks(block);
  if (target.name === 'codeBlock') {
    return text ? Fragment.from(schema.text(text)) : Fragment.empty;
  }
  if (block.type.name !== 'codeBlock') return block.content;
  const nodes = text.split('\n').flatMap((line, index) => [
    ...(index > 0 ? [schema.nodes.hardBreak.create()] : []),
    ...(line ? [schema.text(line)] : []),
  ]);
  return Fragment.from(nodes);
}

function joinLists(tr: Transaction, pos: number) {
  const $pos = tr.doc.resolve(pos);
  const before = $pos.nodeBefore;
  const after = $pos.nodeAfter;
  if (before && after && before.type === after.type && isList(before) && canJoin(tr.doc, pos)) {
    tr.join(pos);
  }
}

const isList = (node: DocNode) => Boolean(node.type.spec.group?.split(' ').includes('list'));

/** Rebuilds one unit as another block type. Text, formatting and nested blocks survive. */
function convertUnit(tr: Transaction, pos: number, target: NoteBlockType): number | null {
  const node = tr.doc.nodeAt(pos);
  if (!node) return null;
  const { schema } = tr.doc.type;
  const isContainer = CONTAINERS.has(node.type.name);
  const first = isContainer ? node.firstChild : node;
  if (!first?.isTextblock) return null;

  const rest: DocNode[] = [];
  if (isContainer) node.forEach((child, _offset, index) => index > 0 && rest.push(child));

  const color = (node.attrs.color as string | null) ?? null;
  const paragraph = schema.nodes.paragraph;
  const asParagraph = paragraph.create(null, inlineOf(first, paragraph));
  const list = LIST_TYPES[target];
  const wrapper = WRAPPERS[target];

  let nodes: DocNode[];
  if (list) {
    const checked = node.type.name === 'taskItem' ? node.attrs.checked : false;
    const item = schema.nodes[list.item].create(
      target === 'todo' ? { color, checked } : { color },
      [asParagraph, ...rest],
    );
    nodes = [schema.nodes[list.list].create(null, item)];
  } else if (wrapper) {
    nodes = [schema.nodes[wrapper].create({ color }, [asParagraph, ...rest])];
  } else {
    const type =
      target === 'code' ? schema.nodes.codeBlock : target[0] === 'h' ? schema.nodes.heading : paragraph;
    const attrs = target[0] === 'h' ? { color, level: Number(target[1]) } : { color };
    nodes = [type.create(attrs, inlineOf(first, type)), ...rest];
  }

  const $pos = tr.doc.resolve(pos);
  let start = pos;
  if (LIST_ITEMS.has(node.type.name)) {
    // Cut the list in two around the item
    const parent = $pos.parent;
    const index = $pos.index();
    const listPos = $pos.before();
    if (list && parent.type.name === list.list) return pos;
    const before: DocNode[] = [];
    const after: DocNode[] = [];
    parent.forEach((child, _offset, i) => {
      if (i < index) before.push(child);
      if (i > index) after.push(child);
    });
    const head = before.length > 0 ? [parent.copy(Fragment.from(before))] : [];
    const tail = after.length > 0 ? [parent.type.create(null, after)] : [];
    tr.replaceWith(listPos, listPos + parent.nodeSize, [...head, ...nodes, ...tail]);
    start = listPos + (head[0]?.nodeSize ?? 0);
  } else {
    tr.replaceWith(pos, pos + node.nodeSize, nodes);
  }

  const end = start + nodes.reduce((sum, n) => sum + n.nodeSize, 0);
  joinLists(tr, end);
  const sizeBefore = tr.doc.content.size;
  joinLists(tr, start);
  start -= sizeBefore - tr.doc.content.size;
  return start;
}

/** Position of the first letter of the block that starts at `pos`. */
function textStart(doc: DocNode, pos: number): number {
  const selection = Selection.findFrom(doc.resolve(pos), 1, true);
  return selection?.from ?? pos;
}

export function turnInto(editor: Editor, target: NoteBlockType, at?: number): void {
  const { state, view } = editor;
  const unit = at === undefined ? null : unitAt(state.doc, at);
  const atUnit = at === undefined ? null : state.doc.nodeAt(at);
  const units = atUnit && at !== undefined ? [{ pos: at, node: atUnit }] : unit ? [unit] : selectedUnits(state);
  const tr = state.tr;
  const { $from } = state.selection;
  const offset = $from.parent.isTextblock ? $from.parentOffset : 0;

  // From the end, so that earlier positions stay valid
  let landing: number | null = null;
  for (const item of [...units].reverse()) {
    if (blockTypeOf({ ...state, doc: tr.doc } as EditorState, item) !== target) {
      landing = convertUnit(tr, item.pos, target);
    }
  }
  if (!tr.docChanged) {
    view.focus();
    return;
  }
  if (units.length === 1 && landing !== null) {
    // `start` of a joined list item can sit on its neighbour, so look for the text itself
    const from = textStart(tr.doc, landing);
    const $start = tr.doc.resolve(from);
    tr.setSelection(TextSelection.create(tr.doc, from + Math.min(offset, $start.parent.content.size)));
  }
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

export function setUnitColor(editor: Editor, pos: number, color: NoteBlockColor): void {
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return;
  editor.view.dispatch(
    editor.state.tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      color: color === 'default' ? null : color,
    }),
  );
  editor.view.focus();
}

export function deleteUnit(editor: Editor, unit: BlockUnit): void {
  const { state, view } = editor;
  const tr = state.tr;
  const from = unit.pos;
  const to = unit.pos + unit.node.nodeSize;
  const isOnlyBlock = state.doc.childCount === 1 && state.doc.resolve(from).depth === 0;
  if (isOnlyBlock) {
    tr.replaceWith(from, to, state.schema.nodes.paragraph.create());
  } else {
    tr.deleteRange(from, to);
  }
  const near = Math.min(tr.mapping.map(from), tr.doc.content.size);
  tr.setSelection(Selection.near(tr.doc.resolve(near), -1));
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

export function duplicateUnit(editor: Editor, unit: BlockUnit): void {
  const end = unit.pos + unit.node.nodeSize;
  const tr = editor.state.tr.insert(end, unit.node.copy(unit.node.content));
  tr.setSelection(Selection.near(tr.doc.resolve(end + 1)));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

/** Hands the block over to ProseMirror's own drag and drop. */
export function beginBlockDrag(editor: Editor, unit: BlockUnit, data: DataTransfer): void {
  const { view } = editor;
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, unit.pos)));
  const dom = view.nodeDOM(unit.pos);
  data.effectAllowed = 'move';
  data.setData('text/plain', unit.node.textContent);
  if (dom instanceof HTMLElement) data.setDragImage(dom, 0, 0);
  view.dragging = { slice: view.state.selection.content(), move: true };

  // The handle disappears when the block moves, so its own `dragend` may never come
  const done = () => {
    window.removeEventListener('drop', done, true);
    window.removeEventListener('dragend', done, true);
    setTimeout(() => finishBlockDrag(editor), 0);
  };
  window.addEventListener('drop', done, true);
  window.addEventListener('dragend', done, true);
}

function finishBlockDrag(editor: Editor): void {
  if (editor.isDestroyed) return;
  const { view } = editor;
  view.dragging = null;
  const { selection, doc, tr } = view.state;
  // Typing would replace a block that is still selected as a whole
  if (selection instanceof NodeSelection && !selection.node.isAtom) {
    view.dispatch(tr.setSelection(TextSelection.near(doc.resolve(selection.from + 1))));
  }
  view.focus();
}

/** Swaps the block with its neighbour. An item at the edge of a list steps out of it. */
export function moveUnit(editor: Editor, unit: BlockUnit, direction: -1 | 1): boolean {
  const { state, view } = editor;
  const $pos = state.doc.resolve(unit.pos);
  const { parent } = $pos;
  const index = $pos.index();
  const { node, pos } = unit;
  const caret = Math.max(0, state.selection.from - pos);
  const wasNode = state.selection instanceof NodeSelection;
  const tr = state.tr;
  let next: number;

  const sibling = parent.maybeChild(index + direction);
  // The first line of a toggle or a quote belongs to its container
  const lockedFirst = CONTAINERS.has(parent.type.name) && index + direction === 0;
  if (sibling && !lockedFirst) {
    tr.delete(pos, pos + node.nodeSize);
    next = direction === -1 ? pos - sibling.nodeSize : pos + sibling.nodeSize;
    tr.insert(next, node);
  } else if (LIST_ITEMS.has(node.type.name)) {
    const listPos = $pos.before();
    const $list = state.doc.resolve(listPos);
    const outer = $list.parent;
    const beyond = outer.maybeChild($list.index() + direction);
    if (!beyond || (CONTAINERS.has(outer.type.name) && $list.index() + direction === 0)) return false;
    const single = parent.childCount === 1;
    const wrapped = parent.type.create(null, node);
    const start = direction === -1 ? listPos - beyond.nodeSize : listPos + parent.nodeSize + beyond.nodeSize;
    if (direction === -1) {
      tr.delete(single ? listPos : pos, single ? listPos + parent.nodeSize : pos + node.nodeSize);
      tr.insert(start, wrapped);
      next = start + 1;
    } else {
      tr.insert(start, wrapped);
      tr.delete(single ? listPos : pos, single ? listPos + parent.nodeSize : pos + node.nodeSize);
      next = tr.mapping.slice(1).map(start) + 1;
    }
  } else {
    return false;
  }

  tr.setSelection(
    wasNode
      ? NodeSelection.create(tr.doc, next)
      : Selection.near(tr.doc.resolve(Math.min(next + caret, tr.doc.content.size))),
  );
  view.dispatch(tr.scrollIntoView());
  return true;
}

/**
 * Runs a "/" command: removes the typed query and turns an empty block into the chosen one.
 * In a block that already has text the new block goes below.
 */
export function insertBlock(
  editor: Editor,
  range: { from: number; to: number } | null,
  target: NoteBlockType,
  pageId?: string,
): void {
  const { schema } = editor.state;
  let tr = editor.state.tr;
  if (range) tr.delete(range.from, range.to);

  const { $from } = tr.selection;
  let unit = unitFromResolved($from);
  if (!unit) return;
  const hasText = $from.parent.isTextblock && $from.parent.textContent.trim().length > 0;
  if (hasText || !$from.parent.isTextblock) {
    const paragraph = schema.nodes.paragraph.create();
    const fresh = LIST_ITEMS.has(unit.node.type.name)
      ? unit.node.type.create(null, paragraph)
      : paragraph;
    const at = unit.pos + unit.node.nodeSize;
    tr.insert(at, fresh);
    tr.setSelection(Selection.near(tr.doc.resolve(at + 1)));
    unit = { pos: at, node: fresh };
  }
  editor.view.dispatch(tr.scrollIntoView());

  if (target !== 'divider' && target !== 'page') {
    turnInto(editor, target, unit.pos);
    return;
  }

  turnInto(editor, 'paragraph', unit.pos);
  tr = editor.state.tr;
  const { $from: $caret } = tr.selection;
  const block =
    target === 'divider'
      ? schema.nodes.horizontalRule.create()
      : schema.nodes.pageLink.create({ pageId });
  const from = $caret.before();
  const to = $caret.after();
  const isLast = $caret.index(-1) === $caret.node(-1).childCount - 1;
  tr.replaceWith(from, to, isLast ? [block, schema.nodes.paragraph.create()] : [block]);
  tr.setSelection(Selection.near(tr.doc.resolve(from + block.nodeSize)));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}
