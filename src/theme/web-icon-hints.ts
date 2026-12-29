/**
 * Buttons that show only an icon tell their name on hover.
 * One listener for the whole app: react-native-web does not pass `title` through.
 */
export function watchIconHints(): () => void {
  if (typeof document === 'undefined') return () => {};
  const onOver = (event: MouseEvent) => {
    const button = event.target instanceof Element ? event.target.closest('button, [role="button"]') : null;
    const label = button?.getAttribute('aria-label');
    if (!button || !label) return;
    if (button.textContent?.trim()) button.removeAttribute('title');
    else if (button.getAttribute('title') !== label) button.setAttribute('title', label);
  };
  document.addEventListener('mouseover', onOver);
  return () => document.removeEventListener('mouseover', onOver);
}
