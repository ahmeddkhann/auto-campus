/**
 * Turns the three saved brand colours into CSS variables for the public site.
 * An admin can pick any colour, so every variable used for text (or behind
 * text) is darkened or lightened just enough to stay readable.
 *
 * No server imports: the editor preview can use it in the browser.
 */

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export const DEFAULT_COLORS = {
  primary: "#1a56db",
  secondary: "#7e3af2",
  accent: "#0e9f6e",
};

export type SiteColors = typeof DEFAULT_COLORS;

const WHITE = "#ffffff";
const BLACK = "#000000";
/** zinc-50 and zinc-900: the hardest untinted backgrounds in each mode. */
const LIGHT_SURFACE = "#fafafa";
const DARK_SURFACE = "#18181b";

/** WCAG AA contrast for normal text, and for large headings. */
const TEXT = 4.5;
const LARGE_TEXT = 3;

function channels(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** `amount` of `b` over `a`: 0 is all `a`, 1 is all `b`. */
function mix(a: string, b: string, amount: number) {
  const to = channels(b);
  return `#${channels(a)
    .map((from, i) =>
      Math.round(from + (to[i] - from) * amount)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** Moves `color` towards `target` in small steps until `isReadable` passes. */
function adjust(
  color: string,
  target: string,
  isReadable: (color: string) => boolean
) {
  for (let step = 0; step < 50; step++) {
    const candidate = mix(color, target, step / 50);
    if (isReadable(candidate)) return candidate;
  }
  return target;
}

/** Lowest contrast of `text` anywhere on the gradient between two colours. */
function gradientContrast(from: string, to: string, text: string) {
  let lowest = Infinity;
  for (let i = 0; i <= 40; i++) {
    lowest = Math.min(lowest, contrast(mix(from, to, i / 40), text));
  }
  return lowest;
}

/** Button and banner gradient, with one text colour that works across it. */
function fill(primary: string, secondary: string) {
  const onWhite = gradientContrast(primary, secondary, WHITE);
  const onBlack = gradientContrast(primary, secondary, BLACK);
  const text = onWhite >= TEXT || onWhite >= onBlack ? WHITE : BLACK;
  const shade = text === WHITE ? BLACK : WHITE;

  const readable = (color: string) => contrast(color, text) >= TEXT;
  let from = adjust(primary, shade, readable);
  let to = adjust(secondary, shade, readable);
  // Two readable ends can still have a darker middle, e.g. red to green.
  while (gradientContrast(from, to, text) < TEXT) {
    from = mix(from, shade, 0.05);
    to = mix(to, shade, 0.05);
  }
  return { from, to, text, shade };
}

export function siteTheme(colors: SiteColors) {
  const pick = (key: keyof SiteColors) =>
    HEX_COLOR.test(colors[key]) ? colors[key] : DEFAULT_COLORS[key];
  const primary = pick("primary");
  const secondary = pick("secondary");
  const accent = pick("accent");

  const { from, to, text, shade } = fill(primary, secondary);

  // Worst-case backgrounds: a plain surface, or the hero glow with the tagline pill on top.
  // Keep in step with the tints used on the home page.
  const light = [
    LIGHT_SURFACE,
    mix(mix(WHITE, primary, 0.12), primary, 0.1),
  ];
  const dark = [
    DARK_SURFACE,
    mix(mix(DARK_SURFACE, secondary, 0.18), primary, 0.1),
  ];
  const onLight = (color: string, min: number) =>
    adjust(color, BLACK, (c) => light.every((bg) => contrast(c, bg) >= min));
  const onDark = (color: string, min: number) =>
    adjust(color, WHITE, (c) => dark.every((bg) => contrast(c, bg) >= min));

  return {
    "--brand-primary": primary,
    "--brand-secondary": secondary,
    "--brand-from": from,
    "--brand-to": to,
    "--brand-on": text,
    "--brand-shade": shade,
    "--brand-text-light": onLight(primary, TEXT),
    "--brand-text-dark": onDark(primary, TEXT),
    "--brand-text-2-light": onLight(secondary, LARGE_TEXT),
    "--brand-text-2-dark": onDark(secondary, LARGE_TEXT),
    "--brand-accent-light": onLight(accent, TEXT),
    "--brand-accent-dark": onDark(accent, TEXT),
  };
}
