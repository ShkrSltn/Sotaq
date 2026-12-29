'use dom';

import type { JSONContent } from '@tiptap/core';
import { type NodeViewProps, NodeViewWrapper } from '@tiptap/react';
import { EditorContent, ReactNodeViewRenderer, useEditor, useEditorState } from '@tiptap/react';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { AppIcon, type IconName } from '@/components/app-icon';
import {
  BLOCK_COLORS,
  BLOCK_TYPE_CATALOG,
  getBlockTypeIcon,
  type NoteBlockColor,
  type NoteBlockType,
  TURN_INTO_TYPES,
} from '@/features/notes/types';
import { type ParsedCover, parseIcon } from '@/components/look/look';
import { PageIcon } from '@/components/look/page-icon';
import { themeColors } from '@/theme/colors';

import {
  beginBlockDrag,
  blockTypeOf,
  type BlockUnit,
  deleteUnit,
  duplicateUnit,
  insertBlock,
  moveUnit,
  selectedUnit,
  setUnitColor,
  turnInto,
  unitAt,
} from './block-commands';
import { CoverView } from './cover-view';
import { EDITOR_CSS } from './editor-styles';
import { createExtensions, EDIT_LINK_EVENT, focusEnd, pageTitles } from './extensions';
import type { EditorLabels } from './labels';
import { type Anchor, findBlockTypes, Floating, type MenuItem, MenuList } from './menus';

export type PageDraft = { title: string; content: JSONContent };
export type EditorPageInfo = { id: string; title: string; icon: string };
/** Asks the editor to do something once. A new `id` means a new request. */
export type EditorRequest = { id: number; kind: 'copyMarkdown' };

export type PageEditorProps = {
  pageId: string;
  /** Changes when the text must be replaced, for example after another device saved it. */
  loadKey: string;
  title: string;
  content: JSONContent;
  icon: string;
  cover: ParsedCover | null;
  fullWidth: boolean;
  isDesktop: boolean;
  focusTitle: boolean;
  pages: EditorPageInfo[];
  labels: EditorLabels;
  request: EditorRequest | null;
  onChange: (pageId: string, loadKey: string, draft: PageDraft) => Promise<void>;
  onOpenPage: (pageId: string) => Promise<void>;
  onCreateSubpage: () => Promise<string>;
  onOpenLink: (href: string) => Promise<void>;
  onPickIcon: (rect: { x: number; y: number; width: number; height: number }) => Promise<void>;
  onPickCover: (rect: { x: number; y: number; width: number; height: number }) => Promise<void>;
  onMoveCover: (y: number) => Promise<void>;
  onTitleVisible: (visible: boolean) => Promise<void>;
  onCopied: () => Promise<void>;
  dom?: import('expo/dom').DOMProps;
};

const EMIT_DELAY = 250;
const TOOLBAR_DELAY = 150;
const QUIET_DELAY = 1000;
/** Where the writer left each page during this visit. */
const places = new Map<string, { scroll: number; caret: number | null }>();

const PagesContext = createContext<{
  pages: Map<string, EditorPageInfo>;
  labels: EditorLabels;
  open: (pageId: string) => void;
} | null>(null);

function PageLinkView({ node }: NodeViewProps) {
  const context = useContext(PagesContext);
  const page = context?.pages.get(String(node.attrs.pageId));
  return (
    <NodeViewWrapper>
      <div
        className="nb-page-link"
        data-missing={page ? undefined : ''}
        onClick={() => page && context?.open(page.id)}>
        {page ? <PageIcon icon={page.icon} size={18} /> : <AppIcon name="trash" size={16} color={themeColors.muted} />}
        <span>{page ? page.title.trim() || context?.labels.untitled : context?.labels.pageDeleted}</span>
      </div>
    </NodeViewWrapper>
  );
}

const pageLinkRenderer = ReactNodeViewRenderer(PageLinkView);

const toAnchor = ({ left, right, top, bottom }: Anchor): Anchor => ({ left, right, top, bottom });
const toRect = (element: HTMLElement) => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};

function setQuiet(on: boolean) {
  document.documentElement.toggleAttribute('data-notebook-quiet', on);
}

function normalizeHref(raw: string): string {
  const value = raw.trim();
  if (!value || /^[a-z][a-z\d+.-]*:/i.test(value)) return value;
  return /^[^\s/@]+@[^\s/@]+$/.test(value) ? `mailto:${value}` : `https://${value}`;
}

export default function PageEditor(props: PageEditorProps) {
  const { pages, labels, onOpenPage } = props;
  const context = useMemo(
    () => ({
      pages: new Map(pages.map((page) => [page.id, page])),
      labels,
      open: (pageId: string) => void onOpenPage(pageId),
    }),
    [pages, labels, onOpenPage],
  );
  useEffect(() => {
    pageTitles.clear();
    for (const page of pages) pageTitles.set(page.id, page.title);
  }, [pages]);

  return (
    <PagesContext.Provider value={context}>
      <style>{EDITOR_CSS}</style>
      <PageSurface key={`${props.pageId}:${props.loadKey}`} {...props} />
    </PagesContext.Provider>
  );
}

type Popup =
  | { kind: 'slash'; from: number; to: number; query: string; anchor: Anchor }
  | { kind: 'insert'; anchor: Anchor }
  | { kind: 'type'; anchor: Anchor }
  | { kind: 'block' | 'blockType' | 'blockColor'; unit: BlockUnit; anchor: Anchor };

function PageSurface(props: PageEditorProps) {
  const { pageId, loadKey, isDesktop, labels, request, onTitleVisible, onCopied } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const keysRef = useRef<((event: KeyboardEvent) => boolean) | null>(null);
  const propsRef = useRef(props);
  useEffect(() => {
    propsRef.current = props;
  });

  const [title, setTitle] = useState(props.title);
  const [popup, setPopup] = useState<Popup | null>(null);
  const [toolbar, setToolbar] = useState<{ anchor: Anchor; link: boolean } | null>(null);
  const [hovered, setHovered] = useState<{ unit: BlockUnit; top: number; left: number } | null>(null);
  const [broken, setBroken] = useState(false);
  const [focused, setFocused] = useState(false);
  const keyboard = useKeyboardInset(rootRef, !isDesktop);
  const closePopup = useCallback(() => setPopup(null), []);

  // --- Text → app -----------------------------------------------------------
  const titleValueRef = useRef(props.title);
  const emitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readContentRef = useRef<(() => JSONContent) | null>(null);

  const flush = useCallback(() => {
    if (!emitTimer.current) return;
    clearTimeout(emitTimer.current);
    emitTimer.current = null;
    const content = readContentRef.current?.();
    if (content) {
      void propsRef.current.onChange(pageId, loadKey, { title: titleValueRef.current, content });
    }
  }, [pageId, loadKey]);

  const quietTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changed = useCallback(() => {
    if (emitTimer.current) clearTimeout(emitTimer.current);
    emitTimer.current = setTimeout(flush, EMIT_DELAY);
    if (!quietTimer.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      quietTimer.current = setTimeout(() => setQuiet(true), QUIET_DELAY);
    }
  }, [flush]);

  const wake = useCallback(() => {
    if (quietTimer.current) clearTimeout(quietTimer.current);
    quietTimer.current = null;
    setQuiet(false);
  }, []);

  // --- Editor ---------------------------------------------------------------
  const dismissedSlash = useRef<number | null>(null);
  const [extensions] = useState(() =>
    createExtensions(labels, pageLinkRenderer),
  );

  const editor = useEditor({
    extensions,
    content: props.content,
    shouldRerenderOnTransaction: false,
    immediatelyRender: true,
    enableContentCheck: true,
    onContentError: () => setBroken(true),
    editorProps: {
      attributes: { class: 'nb-text', spellcheck: 'true', role: 'textbox', 'aria-multiline': 'true' },
      // Keeps the current line above the lowest third of the screen
      scrollThreshold: { top: 40, right: 0, left: 0, bottom: Math.round(window.innerHeight * 0.3) },
      scrollMargin: { top: 60, right: 0, left: 0, bottom: Math.round(window.innerHeight * 0.3) },
      handleKeyDown: (view, event) => {
        if (keysRef.current?.(event)) {
          event.preventDefault();
          return true;
        }
        const { selection, doc } = view.state;
        if (event.key === 'Escape') {
          wake();
          const unit = selectedUnit(view.state);
          if (unit && !(selection instanceof NodeSelection)) {
            view.dispatch(view.state.tr.setSelection(NodeSelection.create(doc, unit.pos)));
          }
          return true;
        }
        const { $from, empty } = selection;
        const onFirstLine =
          empty && $from.depth > 0 && $from.before(1) === 0 && view.endOfTextblock('up') && $from.index(0) === 0;
        const goesUp = event.key === 'ArrowUp' && !event.shiftKey && !event.altKey && onFirstLine;
        const erasesUp =
          event.key === 'Backspace' && empty && $from.pos === 1 && $from.parent.type.name === 'paragraph';
        if ((goesUp && $from.depth === 1) || erasesUp) {
          const input = titleRef.current;
          input?.focus();
          input?.setSelectionRange(input.value.length, input.value.length);
          return true;
        }
        return false;
      },
      handleClick: (_view, _pos, event) => {
        const link = (event.target as HTMLElement).closest?.('a[href]');
        if (!link || event.button !== 0) return false;
        event.preventDefault();
        void propsRef.current.onOpenLink((link as HTMLAnchorElement).href);
        return true;
      },
    },
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onUpdate: changed,
    onTransaction: ({ editor: current, transaction }) => {
      if (transaction.docChanged) setHovered(null);
      const { selection } = current.state;
      if (transaction.selectionSet || transaction.docChanged) {
        const known = places.get(pageId);
        places.set(pageId, { scroll: known?.scroll ?? 0, caret: selection.from });
      }

      // "/" menu: opens while typing, follows the query, closes when the caret leaves it
      const { $from, empty } = selection;
      const isText = empty && $from.parent.isTextblock && $from.parent.type.name !== 'codeBlock';
      const match = isText
        ? /(?:^|\s)\/([^\s/]*)$/.exec($from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc'))
        : null;
      const from = match ? $from.pos - match[1].length - 1 : null;
      if (from === null) dismissedSlash.current = null;
      setPopup((open) => {
        if (match && from !== null && dismissedSlash.current !== from) {
          if (open?.kind === 'slash' || (!open && transaction.docChanged)) {
            const anchor = open?.kind === 'slash' ? open.anchor : toAnchor(current.view.coordsAtPos(from));
            return { kind: 'slash', from, to: $from.pos, query: match[1], anchor };
          }
        }
        return open?.kind === 'slash' ? null : open;
      });
    },
  });
  useEffect(() => {
    readContentRef.current = () => editor.getJSON();
  }, [editor]);

  useEffect(() => {
    if (broken) editor.setEditable(false);
  }, [broken, editor]);

  // Leaving the page or the tab must not lose the last words
  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      flush();
      wake();
    };
  }, [flush, wake]);

  // The chrome comes back as soon as the writer reaches for it
  useEffect(() => {
    let last: { x: number; y: number } | null = null;
    const onMove = (event: MouseEvent) => {
      const moved = last && Math.hypot(event.clientX - last.x, event.clientY - last.y) > 4;
      if (!last || moved) last = { x: event.clientX, y: event.clientY };
      if (moved) wake();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) wake();
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [wake]);

  // --- Place on the page ----------------------------------------------------
  const { focusTitle } = props;
  useLayoutEffect(() => {
    const place = places.get(pageId);
    if (focusTitle) {
      titleRef.current?.focus();
    } else if (place && scrollRef.current) {
      if (place.caret !== null && isDesktop) {
        const caret = Math.min(place.caret, editor.state.doc.content.size);
        editor.commands.setTextSelection(caret);
        editor.view.focus();
      }
      scrollRef.current.scrollTop = place.scroll;
    }
    // A scroll event can still be on its way when the page closes
    const scroller = scrollRef.current;
    return () => {
      if (scroller) places.set(pageId, { scroll: scroller.scrollTop, caret: places.get(pageId)?.caret ?? null });
    };
    // Only when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => void onTitleVisible(entry.isIntersecting), {
      root: scrollRef.current,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [onTitleVisible]);

  // --- Title ----------------------------------------------------------------
  const outerTitle = props.title;
  useEffect(() => {
    // Renamed from the page list
    if (document.activeElement === titleRef.current || emitTimer.current) return;
    titleValueRef.current = outerTitle;
    setTitle(outerTitle);
  }, [outerTitle]);

  useLayoutEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    const fit = () => {
      element.style.height = '0';
      element.style.height = `${element.scrollHeight}px`;
    };
    const onResize = () => {
      fit();
      setHovered(null);
    };
    fit();
    window.addEventListener('resize', onResize);
    void document.fonts?.ready.then(fit);
    return () => window.removeEventListener('resize', onResize);
  }, [title, props.fullWidth]);

  // --- Selection toolbar ----------------------------------------------------
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pressed = false;
    const selectionAnchor = (): Anchor => {
      const { from, to } = editor.state.selection;
      const start = editor.view.coordsAtPos(from);
      const end = editor.view.coordsAtPos(to, -1);
      const oneLine = Math.abs(start.top - end.top) < 4;
      return {
        left: start.left,
        right: oneLine ? end.right : start.left,
        top: Math.min(start.top, end.top),
        bottom: Math.max(start.bottom, end.bottom),
      };
    };
    const update = () => {
      if (timer) clearTimeout(timer);
      const { selection } = editor.state;
      const usable =
        selection instanceof TextSelection &&
        !selection.empty &&
        selection.$from.parent.type.name !== 'codeBlock' &&
        editor.isFocused;
      if (!usable) {
        setToolbar(null);
        return;
      }
      if (!pressed) {
        timer = setTimeout(() => setToolbar({ anchor: selectionAnchor(), link: false }), TOOLBAR_DELAY);
      }
    };
    const onDown = () => {
      pressed = true;
    };
    const onUp = () => {
      if (!pressed) return;
      pressed = false;
      // The browser reports a cleared selection only after this event
      setTimeout(update, 0);
    };
    const editLink = () => {
      const { selection } = editor.state;
      if (selection instanceof TextSelection && (!selection.empty || editor.isActive('link'))) {
        if (timer) clearTimeout(timer);
        setToolbar({ anchor: selectionAnchor(), link: true });
      }
    };
    const { dom } = editor.view;
    editor.on('selectionUpdate', update);
    dom.addEventListener('mousedown', onDown);
    dom.addEventListener(EDIT_LINK_EVENT, editLink);
    window.addEventListener('mouseup', onUp);
    return () => {
      if (timer) clearTimeout(timer);
      editor.off('selectionUpdate', update);
      dom.removeEventListener('mousedown', onDown);
      dom.removeEventListener(EDIT_LINK_EVENT, editLink);
      window.removeEventListener('mouseup', onUp);
    };
  }, [editor]);

  // --- Requests from the app ------------------------------------------------
  const requestId = request?.id;
  useEffect(() => {
    if (requestId === undefined || lastRequest === requestId) return;
    lastRequest = requestId;
    const heading = titleValueRef.current.trim();
    const text = `${heading ? `# ${heading}\n\n` : ''}${editor.getMarkdown()}`;
    void navigator.clipboard.writeText(text).then(() => onCopied());
  }, [requestId, editor, onCopied]);

  // --- Block handle ---------------------------------------------------------
  function trackBlock(event: React.MouseEvent) {
    if (!isDesktop || event.buttons !== 0 || popup) return;
    const scroll = scrollRef.current;
    if (!scroll) return;
    const { view } = editor;
    const box = view.dom.getBoundingClientRect();
    if (event.clientY < box.top || event.clientY > box.bottom) {
      setHovered(null);
      return;
    }
    const x = Math.max(box.left + 2, Math.min(event.clientX, box.right - 2));
    const found = view.posAtCoords({ left: x, top: event.clientY });
    if (!found) return;
    const atom = found.inside >= 0 ? view.state.doc.nodeAt(found.inside) : null;
    const unit =
      atom?.isAtom && atom.isBlock ? { pos: found.inside, node: atom } : unitAt(view.state.doc, found.pos);
    if (!unit) return;
    if (hovered && hovered.unit.pos === unit.pos && hovered.unit.node === unit.node) return;
    const dom = view.nodeDOM(unit.pos) as HTMLElement | null;
    if (!dom?.getBoundingClientRect) return;
    const text = dom.matches('p, h1, h2, h3, h4, hr') ? dom : (dom.querySelector('p, .nb-page-link') ?? dom);
    const line = text.getBoundingClientRect();
    const lineHeight = parseFloat(getComputedStyle(text).lineHeight) || line.height;
    const middle = line.top + (unit.node.isAtom ? line.height : Math.min(line.height, lineHeight)) / 2;
    const view0 = scroll.getBoundingClientRect();
    setHovered({
      unit,
      top: middle - 13 - view0.top + scroll.scrollTop,
      left: box.left - 30 - view0.left,
    });
  }

  // --- Menus ----------------------------------------------------------------
  const closeToText = useCallback(() => {
    setPopup(null);
    editor.view.focus();
  }, [editor]);

  async function runInsert(type: NoteBlockType, range: { from: number; to: number } | null) {
    setPopup(null);
    if (type !== 'page') {
      insertBlock(editor, range, type);
      return;
    }
    const id = await propsRef.current.onCreateSubpage();
    insertBlock(editor, range, 'page', id);
    flush();
    await propsRef.current.onOpenPage(id);
  }

  const insertItems = (query: string, range: { from: number; to: number } | null): MenuItem[] =>
    findBlockTypes(query, labels).map((item) => ({
      key: item.type,
      label: labels.blocks[item.type],
      icon: item.icon,
      hint: item.shortcut,
      onSelect: () => void runInsert(item.type, range),
    }));

  const typeItems = (current: NoteBlockType, at?: number): MenuItem[] =>
    BLOCK_TYPE_CATALOG.filter((item) => TURN_INTO_TYPES.includes(item.type)).map((item) => ({
      key: item.type,
      label: labels.blocks[item.type],
      icon: item.icon,
      checked: item.type === current,
      onSelect: () => {
        setPopup(null);
        turnInto(editor, item.type, at);
      },
    }));

  function blockItems(target: Extract<Popup, { unit: BlockUnit }>): MenuItem[] {
    const { unit, anchor } = target;
    const run = (action: () => void) => () => {
      setPopup(null);
      setHovered(null);
      action();
    };
    const back: MenuItem = {
      key: 'back',
      label: labels.back,
      icon: 'arrowLeft',
      onSelect: () => setPopup({ kind: 'block', unit, anchor }),
    };
    if (target.kind === 'blockType') {
      return [back, ...typeItems(blockTypeOf(editor.state, unit), unit.pos)];
    }
    if (target.kind === 'blockColor') {
      const current = (unit.node.attrs.color as string | null) ?? 'default';
      return [
        back,
        ...(Object.keys(BLOCK_COLORS) as NoteBlockColor[]).map((color) => ({
          key: color,
          label: labels.colors[color],
          swatch: BLOCK_COLORS[color].dot,
          checked: color === current,
          onSelect: run(() => setUnitColor(editor, unit.pos, color)),
        })),
      ];
    }
    const isText = !unit.node.isAtom;
    return [
      ...(isText
        ? ([
            { key: 'type', label: labels.turnInto, icon: 'turnInto', onSelect: () => setPopup({ kind: 'blockType', unit, anchor }) },
            { key: 'color', label: labels.color, icon: 'sun', onSelect: () => setPopup({ kind: 'blockColor', unit, anchor }) },
          ] satisfies MenuItem[])
        : []),
      ...(isDesktop
        ? []
        : ([
            { key: 'up', label: labels.moveUp, icon: 'arrowUp', onSelect: run(() => moveUnit(editor, unit, -1)) },
            { key: 'down', label: labels.moveDown, icon: 'arrowDown', onSelect: run(() => moveUnit(editor, unit, 1)) },
          ] satisfies MenuItem[])),
      { key: 'copy', label: labels.duplicate, icon: 'copy', hint: shortcutHint('D'), onSelect: run(() => duplicateUnit(editor, unit)) },
      { key: 'delete', label: labels.delete, icon: 'trash', danger: true, onSelect: run(() => deleteUnit(editor, unit)) },
    ];
  }

  function popupItems(current: Popup): MenuItem[] {
    switch (current.kind) {
      case 'slash':
        return insertItems(current.query, { from: current.from, to: current.to });
      case 'insert':
        return insertItems('', null);
      case 'type': {
        const unit = selectedUnit(editor.state);
        return typeItems(unit ? blockTypeOf(editor.state, unit) : 'paragraph');
      }
      default:
        return blockItems(current);
    }
  }

  const openAtButton = (element: HTMLElement, build: (anchor: Anchor) => Popup) =>
    setPopup(build(toAnchor(element.getBoundingClientRect())));

  if (broken) {
    return (
      <div className="nb-root">
        <div className="nb-unreadable">{labels.unreadable}</div>
      </div>
    );
  }

  const hasIcon = parseIcon(props.icon).kind !== 'none';
  const menuOnHandle = popup && 'unit' in popup;
  const menu = popup ? (
    <Floating
      anchor={popup.anchor}
      sheet={!isDesktop}
      sheetBottom={keyboard}
      className=""
      onClose={popup.kind === 'slash' ? undefined : closePopup}>
      <MenuList
        key={popup.kind === 'slash' ? popup.query : popup.kind}
        items={popupItems(popup)}
        label={popup.kind === 'slash' || popup.kind === 'insert' ? labels.addBlock : labels.blockMenu}
        emptyText={labels.nothingFound}
        keysRef={popup.kind === 'slash' ? keysRef : undefined}
        onClose={() => {
          if (popup.kind === 'slash') {
            dismissedSlash.current = popup.from;
            setPopup(null);
          } else {
            closeToText();
          }
        }}
      />
    </Floating>
  ) : null;

  return (
    <div
      ref={rootRef}
      className={`nb-root${isDesktop ? '' : ' nb-mobile'}${props.fullWidth ? ' nb-wide' : ''}`}
      style={{ paddingBottom: keyboard }}>
      <div
        ref={scrollRef}
        className="nb-scroll"
        onMouseMove={trackBlock}
        onScroll={(event) => {
          const known = places.get(pageId);
          places.set(pageId, { scroll: event.currentTarget.scrollTop, caret: known?.caret ?? null });
        }}>
        {props.cover ? (
          <CoverView
            key={props.cover.image ?? 'plain'}
            cover={props.cover}
            labels={labels}
            onChange={(button) => void props.onPickCover(toRect(button))}
            onMove={(y) => void props.onMoveCover(y)}
          />
        ) : null}
        <div className="nb-sheet">
          <div className="nb-head" data-titled={title ? '' : undefined}>
            {hasIcon ? (
              <button
                type="button"
                className="nb-icon"
                aria-label={labels.changeIcon}
                onClick={(event) => void props.onPickIcon(toRect(event.currentTarget))}>
                <PageIcon icon={props.icon} size={isDesktop ? 68 : 56} color={themeColors.text} />
              </button>
            ) : null}
            {hasIcon && props.cover ? null : (
              <div className="nb-head-actions">
                {hasIcon ? null : (
                  <button
                    type="button"
                    className="nb-ghost"
                    onClick={(event) => void props.onPickIcon(toRect(event.currentTarget))}>
                    <AppIcon name="smile" size={14} color="currentColor" />
                    {labels.addIcon}
                  </button>
                )}
                {props.cover ? null : (
                  <button
                    type="button"
                    className="nb-ghost"
                    onClick={(event) => void props.onPickCover(toRect(event.currentTarget))}>
                    <AppIcon name="cover" size={14} color="currentColor" />
                    {labels.addCover}
                  </button>
                )}
              </div>
            )}
            <textarea
              ref={titleRef}
              className="nb-title"
              rows={1}
              maxLength={500}
              value={title}
              placeholder={labels.untitled}
              aria-label={labels.untitled}
              onChange={(event) => {
                const value = event.target.value.replace(/\s*\n\s*/g, ' ');
                titleValueRef.current = value;
                setTitle(value);
                changed();
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                const { selectionStart, value } = event.currentTarget;
                const leaves =
                  event.key === 'Enter' || (event.key === 'ArrowDown' && selectionStart === value.length);
                if (event.key === 'Escape') wake();
                if (leaves && !event.ctrlKey && !event.metaKey) {
                  event.preventDefault();
                  // The editor's own focus command waits a frame, fast typing would land in the title
                  editor.view.focus();
                  editor.commands.setTextSelection(0);
                }
              }}
            />
          </div>
          <EditorContent editor={editor} />
          <div
            className="nb-tail"
            onMouseDown={(event) => {
              event.preventDefault();
              focusEnd(editor);
            }}
          />
        </div>

        {hovered && isDesktop ? (
          <button
            type="button"
            className="nb-handle"
            style={{ top: hovered.top, left: hovered.left }}
            draggable
            tabIndex={-1}
            aria-label={labels.blockMenu}
            aria-haspopup="menu"
            aria-expanded={Boolean(menuOnHandle)}
            onDragStart={(event) => beginBlockDrag(editor, hovered.unit, event.dataTransfer)}
            onDragEnd={() => setHovered(null)}
            onClick={(event) =>
              openAtButton(event.currentTarget, (anchor) => ({ kind: 'block', unit: hovered.unit, anchor }))
            }>
            <AppIcon name="grip" size={16} color={themeColors.muted} />
          </button>
        ) : null}

        {toolbar && isDesktop && popup?.kind !== 'type' ? (
          <Floating
            anchor={toolbar.anchor}
            side="above"
            className="nb-toolbar"
            onClose={toolbar.link ? () => setToolbar(null) : undefined}>
            {toolbar.link ? (
              <LinkForm editor={editor} labels={labels} onDone={() => setToolbar(null)} />
            ) : (
              <SelectionTools
                editor={editor}
                labels={labels}
                onType={(element) => openAtButton(element, (anchor) => ({ kind: 'type', anchor }))}
                onLink={() => setToolbar({ ...toolbar, link: true })}
              />
            )}
          </Floating>
        ) : null}

        {isDesktop ? menu : null}
      </div>

      {isDesktop ? null : menu}
      {!isDesktop && focused ? (
        <MobileKeys
          editor={editor}
          labels={labels}
          onInsert={(element) => openAtButton(element, (anchor) => ({ kind: 'insert', anchor }))}
          onBlock={(element) => {
            const unit = selectedUnit(editor.state);
            if (unit) openAtButton(element, (anchor) => ({ kind: 'block', unit, anchor }));
          }}
        />
      ) : null}
    </div>
  );
}

let lastRequest: number | null = null;

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const shortcutHint = (key: string) => (isMac ? `⌘${key}` : `Ctrl ${key}`);

type ToolProps = {
  editor: NonNullable<ReturnType<typeof useEditor>>;
  labels: EditorLabels;
};

function useMarks(editor: ToolProps['editor']) {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const unit = selectedUnit(current.state);
      return {
        type: unit ? blockTypeOf(current.state, unit) : ('paragraph' as NoteBlockType),
        bold: current.isActive('bold'),
        italic: current.isActive('italic'),
        strike: current.isActive('strike'),
        code: current.isActive('code'),
        link: current.isActive('link'),
      };
    },
  });
}

const keepFocus = (event: React.SyntheticEvent) => event.preventDefault();

function SelectionTools({
  editor,
  labels,
  onType,
  onLink,
}: ToolProps & { onType: (element: HTMLElement) => void; onLink: () => void }) {
  const marks = useMarks(editor);
  const tool = (label: string, pressed: boolean, content: React.ReactNode, onClick: () => void) => (
    <button
      type="button"
      className="nb-tool"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onMouseDown={keepFocus}
      onClick={onClick}>
      {content}
    </button>
  );
  return (
    <>
      <button
        type="button"
        className="nb-tool nb-tool-type"
        aria-label={labels.blockType}
        onMouseDown={keepFocus}
        onClick={(event) => onType(event.currentTarget)}>
        {labels.blocks[marks.type]}
        <AppIcon name="chevronDown" size={13} color={themeColors.muted} />
      </button>
      {tool(labels.bold, marks.bold, <b>B</b>, () => editor.chain().focus().toggleBold().run())}
      {tool(labels.italic, marks.italic, <i>I</i>, () => editor.chain().focus().toggleItalic().run())}
      {tool(labels.strike, marks.strike, <s>S</s>, () => editor.chain().focus().toggleStrike().run())}
      {tool(labels.code, marks.code, <AppIcon name="code" size={16} color="currentColor" />, () =>
        editor.chain().focus().toggleCode().run(),
      )}
      {tool(labels.link, marks.link, <AppIcon name="link" size={16} color="currentColor" />, onLink)}
    </>
  );
}

function LinkForm({ editor, labels, onDone }: ToolProps & { onDone: () => void }) {
  const [initial] = useState(() => String(editor.getAttributes('link').href ?? ''));
  const [href, setHref] = useState(initial);
  const apply = (value: string) => {
    const chain = editor.chain().focus().extendMarkRange('link');
    const url = normalizeHref(value);
    if (url) chain.setLink({ href: url }).run();
    else chain.unsetLink().run();
    editor.view.focus();
    onDone();
  };
  return (
    <form
      style={{ display: 'flex' }}
      onSubmit={(event) => {
        event.preventDefault();
        apply(href);
      }}>
      <input
        className="nb-link-input"
        autoFocus
        value={href}
        placeholder={labels.linkPlaceholder}
        aria-label={labels.linkPlaceholder}
        onChange={(event) => setHref(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          editor.view.focus();
          onDone();
        }}
      />
      {initial ? (
        <button type="button" className="nb-tool" aria-label={labels.removeLink} title={labels.removeLink} onClick={() => apply('')}>
          <AppIcon name="unlink" size={16} color="currentColor" />
        </button>
      ) : null}
    </form>
  );
}

/** Height of the part of `root` hidden behind the on-screen keyboard. */
function useKeyboardInset(root: React.RefObject<HTMLDivElement | null>, enabled: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !enabled) return;
    const update = () => {
      const bottom = root.current?.getBoundingClientRect().bottom ?? 0;
      setInset(Math.max(0, Math.round(bottom - viewport.offsetTop - viewport.height)));
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [root, enabled]);
  return enabled ? inset : 0;
}

/** One row above the phone keyboard. */
function MobileKeys({
  editor,
  labels,
  onInsert,
  onBlock,
}: ToolProps & {
  onInsert: (element: HTMLElement) => void;
  onBlock: (element: HTMLElement) => void;
}) {
  const marks = useMarks(editor);
  const nest = (direction: 'sinkListItem' | 'liftListItem') => {
    const item = editor.isActive('taskItem') ? 'taskItem' : 'listItem';
    editor.chain().focus()[direction](item).run();
  };
  const key = (label: string, icon: IconName, onClick: (element: HTMLElement) => void, pressed?: boolean) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onPointerDown={keepFocus}
      onMouseDown={keepFocus}
      onClick={(event) => onClick(event.currentTarget)}>
      <AppIcon name={icon} size={19} color="currentColor" />
    </button>
  );

  return (
    <div className="nb-keys">
      {key(labels.addBlock, 'plus', onInsert)}
      {key(labels.blockType, getBlockTypeIcon(marks.type), onBlock)}
      <button
        type="button"
        aria-label={labels.bold}
        aria-pressed={marks.bold}
        onPointerDown={keepFocus}
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBold().run()}>
        <b>B</b>
      </button>
      {key(labels.blocks.todo, 'todos', () => turnInto(editor, marks.type === 'todo' ? 'paragraph' : 'todo'), marks.type === 'todo')}
      {key(labels.outdent, 'outdent', () => nest('liftListItem'))}
      {key(labels.indent, 'indent', () => nest('sinkListItem'))}
      {key(labels.undo, 'undo', () => editor.chain().focus().undo().run())}
    </div>
  );
}
