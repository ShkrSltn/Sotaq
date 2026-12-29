import { IS_DOM } from 'expo/dom';

import { BLOCK_COLORS } from '@/features/notes/types';
import { themeColors as c, withAlpha } from '@/theme/colors';

const FONT = '"Onest", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

const tints = Object.entries(BLOCK_COLORS)
  .filter(([key]) => key !== 'default')
  .map(
    ([key, meta]) => `
    .nb-text [data-color="${key}"] { background: ${meta.darkBg}; border-radius: 6px; box-shadow: 0 0 0 4px ${meta.darkBg}; }`,
  )
  .join('');

/** On phones the editor is a page of its own in a web view. */
const PAGE_CSS = IS_DOM
  ? `html, body, #root { height: 100%; margin: 0; background: ${c.background}; } #root { display: flex; flex-direction: column; }`
  : '';

export const EDITOR_CSS = `${PAGE_CSS}
.nb-root { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; font-family: ${FONT}; color: ${c.text}; background: ${c.background}; }
.nb-root *, .nb-root *::before { box-sizing: border-box; }
.nb-root button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.nb-root button:focus-visible, .nb-root input:focus-visible { outline: 2px solid ${c.accent}; outline-offset: 1px; }
.nb-scroll { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; position: relative; overflow-anchor: none; }
.nb-scroll { --nb-cover: 160px; }
.nb-scroll:has(.nb-cover[data-photo]) { --nb-cover: clamp(180px, 30vh, 300px); }
.nb-mobile .nb-scroll { --nb-cover: 120px; }
.nb-mobile .nb-scroll:has(.nb-cover[data-photo]) { --nb-cover: 190px; }
.nb-cover { position: relative; height: var(--nb-cover); overflow: hidden; user-select: none; }
.nb-cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
.nb-cover[data-moving] { cursor: grab; touch-action: none; }
.nb-cover[data-moving]:active { cursor: grabbing; }
.nb-cover-tools { position: absolute; right: 16px; bottom: 12px; display: flex; gap: 1px; border-radius: 8px; overflow: hidden; opacity: 0; transition: opacity 120ms; }
.nb-cover:hover .nb-cover-tools, .nb-cover-tools:focus-within, .nb-cover[data-moving] .nb-cover-tools, .nb-mobile .nb-cover-tools { opacity: 1; }
.nb-cover-tools button { height: 30px; padding: 0 11px !important; font-size: 13px !important; background: ${withAlpha(c.background, 0.82)} !important; color: ${c.text} !important; }
.nb-cover-tools button:hover { background: ${c.background} !important; }
.nb-mobile .nb-cover-tools button { height: 36px; }
.nb-cover-hint { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 7px 12px; border-radius: 8px; font-size: 13px; white-space: nowrap; pointer-events: none; background: ${withAlpha(c.background, 0.82)}; }
.nb-sheet { max-width: 792px; margin: 0 auto; padding: 40px 56px 0; min-height: 100%; display: flex; flex-direction: column; }
.nb-wide .nb-sheet { max-width: 1152px; }
.nb-cover + .nb-sheet { padding-top: 20px; min-height: calc(100% - var(--nb-cover)); }

.nb-head-actions { display: flex; gap: 4px; min-height: 28px; margin-left: -8px; align-items: center; }
.nb-ghost { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: ${c.muted} !important; padding: 5px 8px !important; border-radius: 6px; opacity: 0; transition: opacity 120ms; }
.nb-ghost:hover { background: ${c.surfaceSubtle} !important; color: ${c.text} !important; }
.nb-head:hover .nb-ghost, .nb-ghost:focus-visible { opacity: 1; }
.nb-icon { position: relative; width: 76px; height: 76px; margin-left: -4px; display: flex !important; align-items: center; justify-content: center; border-radius: 12px; }
.nb-cover + .nb-sheet .nb-icon { margin-top: -60px; }
.nb-icon:hover { background: ${withAlpha(c.text, 0.1)} !important; }
.nb-title { display: block; width: 100%; resize: none; overflow: hidden; border: 0; outline: 0; padding: 0; margin: 8px 0 20px; background: transparent; color: ${c.text}; font: 600 32px/40px ${FONT}; letter-spacing: -0.01em; }
.nb-title::placeholder { color: ${c.muted}; opacity: 0.55; }

.nb-text { outline: 0 !important; font-size: 16px; line-height: 27px; overflow-wrap: break-word; caret-color: ${c.accent}; }
:where(.nb-text) :where(p, h1, h2, h3, h4, blockquote, pre, ul, ol, hr) { margin: 0; }
.nb-text > * + * { margin-top: 12px; }
.nb-text h1, .nb-text h2, .nb-text h3, .nb-text h4 { font-weight: 600; }
.nb-text h1 { font-size: 24px; line-height: 32px; }
.nb-text h2 { font-size: 20px; line-height: 28px; }
.nb-text h3 { font-size: 18px; line-height: 26px; }
.nb-text h4 { font-size: 16px; line-height: 24px; }
.nb-text > * + h1 { margin-top: 40px; }
.nb-text > * + h2 { margin-top: 34px; }
.nb-text > * + h3, .nb-text > * + h4 { margin-top: 28px; }
.nb-text > :is(h1, h2, h3, h4) + * { margin-top: 10px; }
.nb-text > :is(h1, h2, h3, h4) + :is(h1, h2, h3, h4) { margin-top: 18px; }
.nb-text > * + :is(blockquote, pre, [data-callout]), .nb-text > :is(blockquote, pre, [data-callout]) + :not(h1, h2, h3, h4) { margin-top: 18px; }
.nb-text > [data-toggle] + [data-toggle], .nb-text > .react-renderer + .react-renderer { margin-top: 4px; }
.nb-text ul, .nb-text ol { padding: 0 0 0 26px; }
.nb-text li + li, .nb-text li > * + * { margin-top: 7px; }
.nb-text li::marker { color: ${c.muted}; font-variant-numeric: tabular-nums; }
.nb-text ul[data-type="taskList"] { list-style: none; padding-left: 0; }
.nb-text li[data-checked] { display: flex; align-items: flex-start; }
.nb-text li[data-checked] > div { flex: 1; min-width: 0; margin: 0; }
.nb-text li[data-checked] > div > * + * { margin-top: 7px; }
.nb-text li[data-checked] > label { flex: none; width: 26px; height: 27px; display: flex; align-items: center; user-select: none; }
.nb-text li[data-checked] > label > span { display: none; }
.nb-text input[type="checkbox"] { appearance: none; width: 16px; height: 16px; margin: 0; border: 1.5px solid ${c.muted}; border-radius: 4px; cursor: pointer; background: center / 12px no-repeat; }
.nb-text input[type="checkbox"]:hover { border-color: ${c.text}; }
.nb-text input[type="checkbox"]:checked { border-color: ${c.accent}; background-color: ${c.accent}; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230F1A15' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 13l4 4L19 7'/%3E%3C/svg%3E"); }
.nb-text li[data-checked="true"] > div > p:first-child { color: ${c.muted}; text-decoration: line-through; }
.nb-text blockquote { padding-left: 16px; border-left: 2px solid ${c.muted}; }
.nb-text blockquote > * + *, .nb-text [data-callout] > * + * { margin-top: 10px; }
.nb-text [data-callout] { padding: 14px 18px; border-radius: 8px; background: ${c.surface}; }
.nb-text pre { padding: 12px 16px; border-radius: 8px; background: ${c.surface}; font: 14px/22px ui-monospace, Menlo, Consolas, monospace; white-space: pre-wrap; tab-size: 2; }
.nb-text pre code { font: inherit; }
.nb-text :not(pre) > code { font: 0.875em ui-monospace, Menlo, Consolas, monospace; padding: 2px 5px; border-radius: 4px; background: ${c.surfaceSubtle}; }
.nb-text a { color: ${c.accent}; text-decoration: underline; text-decoration-color: ${withAlpha(c.accent, 0.4)}; text-underline-offset: 3px; cursor: pointer; }
.nb-text hr { border: 0; height: 25px; background: linear-gradient(${c.line}, ${c.line}) center / 100% 1px no-repeat; cursor: pointer; }
.nb-text [data-toggle] { display: flex; align-items: flex-start; }
.nb-text [data-toggle] > button { flex: none; width: 26px; height: 27px; margin: 0; display: flex; align-items: center; color: ${c.muted}; }
.nb-text [data-toggle] > button::before { content: ''; width: 7px; height: 7px; margin-left: 4px; border: solid currentColor; border-width: 0 1.75px 1.75px 0; transform: rotate(45deg) translate(-1px, -1px); transition: transform 120ms; }
.nb-text [data-toggle][data-collapsed] > button::before { transform: rotate(-45deg); }
.nb-text [data-toggle] > button:hover { color: ${c.text}; }
.nb-toggle-content { flex: 1; min-width: 0; margin: 0; }
.nb-toggle-content > * + * { margin-top: 10px; }
.nb-text [data-collapsed] > .nb-toggle-content > * + * { display: none; }
.nb-page-link { display: flex; align-items: center; gap: 8px; padding: 3px 8px; margin-left: -8px; border-radius: 6px; cursor: pointer; width: fit-content; max-width: 100%; font-weight: 500; }
.nb-page-link:hover { background: ${c.surfaceSubtle}; }
.nb-page-link[data-missing] { color: ${c.muted}; cursor: default; }
.nb-text .is-empty::before { content: attr(data-placeholder); float: left; height: 0; pointer-events: none; color: ${c.muted}; opacity: 0.6; }
.nb-text .ProseMirror-selectednode, .nb-text .react-renderer.ProseMirror-selectednode .nb-page-link { background-color: ${withAlpha(c.accent, 0.14)}; border-radius: 6px; outline: 0; }
.nb-text ::selection { background: ${withAlpha(c.accent, 0.32)}; color: ${c.text}; }
.nb-text .ProseMirror-hideselection ::selection, .nb-text.ProseMirror-hideselection ::selection { background: transparent; }
.nb-text .ProseMirror-gapcursor { position: relative; }
.nb-text .ProseMirror-gapcursor::after { content: ''; position: absolute; width: 20px; border-top: 1px solid ${c.accent}; }
.nb-dropcursor { background: ${c.accent}; border-radius: 1px; }
${tints}
.nb-tail { flex: 1; min-height: 40vh; cursor: text; }

.nb-handle { position: absolute; width: 22px; height: 26px; display: flex !important; align-items: center; justify-content: center; border-radius: 4px; cursor: grab !important; transition: opacity 120ms; }
.nb-handle:hover, .nb-handle[aria-expanded="true"] { background: ${c.surfaceSubtle} !important; }
.nb-handle:active { cursor: grabbing !important; }

.nb-float { position: absolute; z-index: 20; background: ${c.surfaceSubtle}; border: 1px solid ${c.surfaceActive}; border-radius: 8px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35); animation: nb-in 120ms ease-out; }
@keyframes nb-in { from { opacity: 0; } }
.nb-menu { padding: 4px; min-width: 232px; max-height: 288px; overflow-y: auto; outline: 0; }
.nb-menu-item { width: 100%; height: 34px; display: flex !important; align-items: center; gap: 10px; padding: 0 10px !important; border-radius: 6px; font-size: 14px !important; text-align: left; }
.nb-menu-item[data-active] { background: ${c.surfaceActive} !important; }
.nb-menu-item[data-danger] { color: ${c.danger} !important; }
.nb-menu-label { flex: 1; white-space: nowrap; }
.nb-menu-hint { font-size: 12px; color: ${c.muted}; }
.nb-menu-empty { padding: 8px 10px; font-size: 13px; color: ${c.muted}; }
.nb-swatch { width: 14px; height: 14px; border-radius: 4px; }
.nb-toolbar { display: flex; align-items: center; gap: 2px; padding: 4px; }
.nb-tool { height: 30px; min-width: 30px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; border-radius: 6px; font-size: 14px !important; }
.nb-tool:hover { background: ${c.surfaceActive} !important; }
.nb-tool[aria-pressed="true"] { color: ${c.accent} !important; }
.nb-tool-type { padding: 0 8px !important; white-space: nowrap; }
.nb-link-input { width: 260px; height: 30px; padding: 0 8px; border: 0; outline: 0 !important; background: transparent; color: ${c.text}; font: 14px ${FONT}; }

.nb-mobile .nb-sheet { padding: 20px 18px 0; }
.nb-mobile .nb-title { font-size: 28px; line-height: 35px; }
.nb-mobile .nb-ghost { opacity: 1; }
.nb-mobile .nb-head[data-titled] .nb-ghost { display: none; }
.nb-keys { flex: none; display: flex; gap: 2px; padding: 2px 6px; border-top: 1px solid ${c.line}; background: ${c.surface}; }
.nb-keys button { flex: 1; min-width: 40px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 8px; font-size: 16px; }
.nb-keys button:active { background: ${c.surfaceActive}; }
.nb-keys button[aria-pressed="true"] { color: ${c.accent}; }
.nb-sheet-menu { position: absolute; left: 0; right: 0; bottom: 0; top: auto; border-radius: 16px 16px 0 0; border-width: 1px 0 0; padding-bottom: env(safe-area-inset-bottom); z-index: 60; }
.nb-sheet-menu .nb-menu { max-height: 46vh; }
.nb-mobile .nb-menu-hint { display: none; }
.nb-mobile .nb-head[data-titled] .nb-head-actions { display: none; }
.nb-mobile .nb-icon { width: 64px; height: 64px; }
.nb-mobile .nb-cover + .nb-sheet .nb-icon { margin-top: -52px; }
.nb-sheet-menu .nb-menu-item { height: 46px; font-size: 16px !important; }
.nb-unreadable { padding: 80px 24px; text-align: center; color: ${c.muted}; font-size: 15px; }

[data-testid="notebook-chrome"] { transition: opacity 200ms; }
html[data-notebook-quiet] [data-testid="notebook-chrome"], html[data-notebook-quiet] .nb-handle { opacity: 0.25; }
@media (prefers-reduced-motion: reduce) { .nb-float { animation: none; } .nb-root *, [data-testid="notebook-chrome"] { transition: none !important; } }
`;
