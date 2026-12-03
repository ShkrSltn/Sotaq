/**
 * Converts SRT or WebVTT subtitle text into a browser-compatible WebVTT Blob URL.
 */
export function createSubtitleBlobUrl(rawText: string, fileName: string): string {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const isVtt =
    fileName.toLowerCase().endsWith('.vtt') || normalized.startsWith('WEBVTT');

  let vttContent: string;
  if (isVtt) {
    vttContent = normalized.startsWith('WEBVTT') ? normalized : `WEBVTT\n\n${normalized}`;
  } else {
    // Convert SRT timestamps (00:01:23,456 --> 00:01:26,789) to WebVTT (00:01:23.456 --> 00:01:26.789)
    const converted = normalized.replace(
      /(\d{2}:\d{2}:\d{2}),(\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}),(\d{3})/g,
      '$1.$2 --> $3.$4',
    );
    vttContent = `WEBVTT\n\n${converted}`;
  }

  const blob = new Blob([vttContent], { type: 'text/vtt;charset=utf-8' });
  return URL.createObjectURL(blob);
}
