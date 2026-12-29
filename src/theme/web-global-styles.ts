import { Platform } from 'react-native';

import type { ThemeColors } from '@/theme/colors';

const FONT_LINK_ID = 'sotaq-google-fonts';
const STYLE_ID = 'sotaq-global-styles';
const FONT_STACK = '"Onest", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

/**
 * Web-only: one typeface, themed scrollbars and a visible keyboard focus ring.
 * The font selectors skip elements with an explicit `fontFamily` (code blocks, timer digits).
 */
export function applyWebGlobalStyles(colors: ThemeColors): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return;
  }

  if (!document.getElementById(FONT_LINK_ID)) {
    const link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }

  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }

  style.textContent = `
    html {
      color-scheme: dark;
      background: ${colors.background};
      -webkit-font-smoothing: antialiased;
    }
    html [class*="css-text"]:not([class*="r-fontFamily"]),
    html input:not([class*="r-fontFamily"]),
    html textarea:not([class*="r-fontFamily"]),
    html svg text {
      font-family: ${FONT_STACK};
    }
    * {
      scrollbar-width: thin;
      scrollbar-color: ${colors.surfaceActive} transparent;
    }
    ::selection {
      background: ${colors.accent};
      color: ${colors.accentText};
    }
    a:focus-visible,
    button:focus-visible,
    [role="button"]:focus-visible,
    [tabindex="0"]:not(input):not(textarea):focus-visible {
      outline: 2px solid ${colors.accent};
      outline-offset: 2px;
    }
    [data-testid="notebook-row"]:hover {
      background: ${colors.surfaceSubtle};
    }
    @media (hover: hover) {
      [data-testid="notebook-row-actions"] {
        width: 0;
        overflow: hidden;
        opacity: 0;
      }
      [data-testid^="notebook-row"]:hover > div > [data-testid="notebook-row-actions"],
      [data-testid="notebook-row-actions"]:has(:focus-visible) {
        width: auto;
        overflow: visible;
        opacity: 1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        transition-duration: 0.01ms !important;
      }
    }
  `;
}
