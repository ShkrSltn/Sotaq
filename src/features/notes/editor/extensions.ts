import { type Editor, Extension, type JSONContent, Node } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { Plugin, Selection, TextSelection } from '@tiptap/pm/state';
import type { NodeViewRenderer } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';

import type { NoteBlockType } from '@/features/notes/types';

import {
  duplicateUnit,
  moveUnit,
  selectedUnit,
  turnInto,
} from './block-commands';
import type { EditorLabels } from './labels';

const COLORED = [
  'paragraph',
  'heading',
  'listItem',
  'taskItem',
  'blockquote',
  'callout',
  'codeBlock',
  'toggle',
];

const BlockColor = Extension.create({
  name: 'blockColor',
  addGlobalAttributes() {
    return [
      {
        types: COLORED,
        attributes: {
          color: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute('data-color'),
            renderHTML: ({ color }) => (color ? { 'data-color': color } : {}),
          },
        },
      },
    ];
  },
});

const quoteLines = (text: string) =>
  text
    .split('\n')
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n');

const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  parseHTML: () => [{ tag: 'div[data-callout]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', { ...HTMLAttributes, 'data-callout': '' }, 0],
  renderMarkdown: (node, helpers) => quoteLines(helpers.renderChildren(node.content ?? [], '\n\n')),
});

/** The first paragraph is the title, everything after it folds away. */
const Toggle = Node.create<{ label: string }>({
  name: 'toggle',
  group: 'block',
  content: 'paragraph block*',
  defining: true,
  priority: 200,
  addOptions: () => ({ label: '' }),
  addAttributes: () => ({
    collapsed: {
      default: false,
      keepOnSplit: false,
      parseHTML: (element: HTMLElement) => element.hasAttribute('data-collapsed'),
      renderHTML: ({ collapsed }: Record<string, unknown>) => (collapsed ? { 'data-collapsed': '' } : {}),
    },
  }),
  parseHTML: () => [{ tag: 'div[data-toggle]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', { ...HTMLAttributes, 'data-toggle': '' }, 0],
  renderMarkdown: (node, helpers) => helpers.renderChildren(node.content ?? [], '\n\n'),

  addNodeView() {
    return ({ node, editor, getPos, HTMLAttributes }) => {
      let current = node;
      const dom = document.createElement('div');
      const button = document.createElement('button');
      const contentDOM = document.createElement('div');
      dom.dataset.toggle = '';
      button.type = 'button';
      button.contentEditable = 'false';
      button.tabIndex = -1;
      button.setAttribute('aria-label', this.options.label);
      contentDOM.className = 'nb-toggle-content';
      dom.append(button, contentDOM);

      const sync = (attrs: Record<string, unknown>) => {
        dom.toggleAttribute('data-collapsed', Boolean(attrs.collapsed));
        button.setAttribute('aria-expanded', String(!attrs.collapsed));
        if (attrs.color) dom.dataset.color = String(attrs.color);
        else delete dom.dataset.color;
      };
      sync({ ...HTMLAttributes, ...node.attrs });

      button.addEventListener('mousedown', (event) => event.preventDefault());
      button.addEventListener('click', () => {
        const pos = getPos();
        if (pos === undefined) return;
        const collapsed = !current.attrs.collapsed;
        const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, collapsed });
        const titleEnd = pos + 1 + (current.firstChild?.nodeSize ?? 2) - 1;
        const { from } = tr.selection;
        if (collapsed && from > titleEnd && from < pos + current.nodeSize) {
          tr.setSelection(TextSelection.create(tr.doc, titleEnd));
        }
        editor.view.dispatch(tr);
      });

      return {
        dom,
        contentDOM,
        update: (updated) => {
          if (updated.type !== current.type) return false;
          current = updated;
          sync(updated.attrs);
          return true;
        },
      };
    };
  },

  addKeyboardShortcuts() {
    const place = (editor: Editor) => {
      const { $from, empty } = editor.state.selection;
      if (!empty || $from.depth < 2 || $from.node(-1).type.name !== this.name) return null;
      return { $from, toggle: $from.node(-1), index: $from.index(-1), pos: $from.before(-1) };
    };
    const leave = (editor: Editor, from: number, to: number) => {
      const tr = editor.state.tr;
      const paragraph = editor.schema.nodes.paragraph.create();
      if (to > from) tr.delete(from, to);
      const at = tr.mapping.map(to > from ? to + 1 : to);
      tr.insert(at, paragraph).setSelection(TextSelection.create(tr.doc, at + 1));
      editor.view.dispatch(tr.scrollIntoView());
      return true;
    };
    return {
      Enter: ({ editor }) => {
        const at = place(editor);
        if (!at) return false;
        const { $from, toggle, index, pos } = at;
        const isEmpty = $from.parent.content.size === 0;
        if (index === 0) {
          if (isEmpty && toggle.childCount === 1) {
            turnInto(editor, 'paragraph', pos);
            return true;
          }
          if (!toggle.attrs.collapsed) return editor.commands.splitBlock();
          if ($from.parentOffset === $from.parent.content.size) {
            const end = pos + toggle.nodeSize;
            return leave(editor, end, end);
          }
          return editor.chain().updateAttributes(this.name, { collapsed: false }).splitBlock().run();
        }
        if (isEmpty && index === toggle.childCount - 1) {
          return leave(editor, $from.before(), $from.after());
        }
        return editor.commands.splitBlock();
      },
      Backspace: ({ editor }) => {
        const at = place(editor);
        if (!at || at.index !== 0 || at.$from.parentOffset !== 0) return false;
        turnInto(editor, 'paragraph', at.pos);
        return true;
      },
    };
  },
});

export const pageTitles = new Map<string, string>();

const createPageLink = (renderer: NodeViewRenderer) =>
  Node.create({
    name: 'pageLink',
    group: 'block',
    atom: true,
    selectable: true,
    addAttributes: () => ({
      pageId: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-page-link'),
        renderHTML: ({ pageId }: Record<string, unknown>) => ({ 'data-page-link': pageId }),
      },
    }),
    parseHTML: () => [{ tag: 'div[data-page-link]' }],
    renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes],
    renderMarkdown: (node: JSONContent) => pageTitles.get(String(node.attrs?.pageId)) ?? '',
    addNodeView: () => renderer,
  });

/** Fired on the editor element when the writer asks to add or change a link. */
export const EDIT_LINK_EVENT = 'notebook-edit-link';

const Shortcuts = Extension.create({
    name: 'notebookShortcuts',
    priority: 1000,
    addKeyboardShortcuts() {
      const { editor } = this;
      const into = (type: NoteBlockType) => () => {
        turnInto(editor, type);
        return true;
      };
      const move = (direction: -1 | 1) => () => {
        const unit = selectedUnit(editor.state);
        if (unit) moveUnit(editor, unit, direction);
        return true;
      };
      return {
        'Mod-Alt-0': into('paragraph'),
        'Mod-Alt-1': into('h1'),
        'Mod-Alt-2': into('h2'),
        'Mod-Alt-3': into('h3'),
        'Mod-Alt-4': into('h4'),
        'Mod-Shift-x': () => editor.commands.toggleStrike(),
        'Mod-Shift-k': () => {
          editor.view.dom.dispatchEvent(new CustomEvent(EDIT_LINK_EVENT));
          return true;
        },
        'Mod-d': () => {
          const unit = selectedUnit(editor.state);
          if (unit) duplicateUnit(editor, unit);
          return true;
        },
        'Mod-Enter': () => {
          const { $from } = editor.state.selection;
          for (let depth = $from.depth; depth > 0; depth -= 1) {
            const node = $from.node(depth);
            if (node.type.name === 'taskItem') {
              editor.view.dispatch(
                editor.state.tr.setNodeMarkup($from.before(depth), undefined, {
                  ...node.attrs,
                  checked: !node.attrs.checked,
                }),
              );
              return true;
            }
          }
          return false;
        },
        'Alt-ArrowUp': move(-1),
        'Alt-ArrowDown': move(1),
        'Mod-Shift-ArrowUp': move(-1),
        'Mod-Shift-ArrowDown': move(1),
      };
    },
  });

const MARKDOWN_BLOCK = /^(#{1,4} |[-*+] |\d+[.)] |> |```|- \[[ xX]\] )/m;
const MARKDOWN_INLINE = /\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\)/;

/** Plain text that looks like Markdown becomes headings, lists and links. */
const MarkdownPaste = Extension.create({
  name: 'markdownPaste',
  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        props: {
          handlePaste: (view, event) => {
            const text = event.clipboardData?.getData('text/plain') ?? '';
            const html = event.clipboardData?.getData('text/html') ?? '';
            // VS Code adds HTML with colours only, the Markdown is in the plain text
            if (html && !html.includes('vscode')) return false;
            if (!MARKDOWN_BLOCK.test(text) && !MARKDOWN_INLINE.test(text)) return false;
            if (view.state.selection.$from.parent.type.name === 'codeBlock') return false;
            const parsed = editor.markdown?.parse(text);
            return parsed?.content?.length ? editor.commands.insertContent(parsed.content) : false;
          },
        },
      }),
    ];
  },
});

/** Lowest priority: runs only when no list or code block wanted the key. */
const TabTrap = Extension.create({
  name: 'tabTrap',
  priority: 1,
  addKeyboardShortcuts() {
    // After Esc the block itself is selected, and then Tab leaves the text as usual
    const stay = () => this.editor.state.selection instanceof TextSelection;
    return { Tab: stay, 'Shift-Tab': stay };
  },
});

export function createExtensions(
  labels: EditorLabels,
  pageLinkRenderer: NodeViewRenderer,
) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      underline: false,
      trailingNode: false,
      codeBlock: { enableTabIndentation: true, tabSize: 2 },
      dropcursor: { width: 2, color: false, class: 'nb-dropcursor' },
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: 'https',
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      },
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
      a11y: { checkboxLabel: (node) => node.firstChild?.textContent || labels.blocks.todo },
    }),
    Placeholder.configure({
      placeholder: ({ editor, node, pos }) => {
        if (editor.isEmpty && node.type.name === 'paragraph') return labels.placeholder;
        if (node.type.name === 'heading') return labels.heading;
        const parent = editor.state.doc.resolve(pos).parent;
        return parent.type.name === 'toggle' && parent.firstChild === node ? labels.toggleTitle : '';
      },
      includeChildren: true,
    }),
    Markdown,
    BlockColor,
    Callout,
    Toggle.configure({ label: labels.toggleButton }),
    createPageLink(pageLinkRenderer),
    Shortcuts,
    MarkdownPaste,
    TabTrap,
  ];
}

export function focusEnd(editor: Editor): void {
  const { state, view } = editor;
  const last = state.doc.lastChild;
  const tr = state.tr;
  if (last?.type.name !== 'paragraph' || last.content.size > 0) {
    tr.insert(tr.doc.content.size, state.schema.nodes.paragraph.create());
  }
  tr.setSelection(Selection.atEnd(tr.doc));
  view.dispatch(tr.scrollIntoView());
  view.focus();
}
