import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEFAULT_COLORS,
  HEX_COLOR,
  contrast,
  siteTheme,
} from "@/lib/utils/site-theme";

/** Every mix of these, so each run checks the same palettes. */
const COLORS = [
  "#000000", "#ffffff", "#808080", "#ff0000", "#00ff00", "#0000ff",
  "#ffff00", "#ff00ff", "#00ffff", "#0a0f1f", "#fff3b0", "#1a56db",
  "#7e3af2", "#a0240e", "#0e9f6e",
];
const PALETTES = COLORS.flatMap((primary) =>
  COLORS.flatMap((secondary) =>
    COLORS.map((accent) => ({ primary, secondary, accent }))
  )
);

function blend(a: string, b: string, amount: number) {
  const part = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(part(a, i) + (part(b, i) - part(a, i)) * amount)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

test("only #rrggbb counts as a colour", () => {
  for (const good of ["#1a56db", "#1A56DB", "#000000"]) {
    assert.ok(HEX_COLOR.test(good), good);
  }
  for (const bad of ["", "red", "#fff", "#1a56db\n", "#1a56dbff", "#1a56db;}body{", "url(x)"]) {
    assert.ok(!HEX_COLOR.test(bad), JSON.stringify(bad));
  }
});

test("a broken saved colour falls back to the default", () => {
  const broken = { primary: "red;}", secondary: "", accent: "#12" };
  assert.deepEqual(siteTheme(broken), siteTheme(DEFAULT_COLORS));
});

test("the default colours are used unchanged on buttons", () => {
  const theme = siteTheme(DEFAULT_COLORS);
  assert.equal(theme["--brand-from"], DEFAULT_COLORS.primary);
  assert.equal(theme["--brand-to"], DEFAULT_COLORS.secondary);
  assert.equal(theme["--brand-on"], "#ffffff");
});

test("text stays readable for every palette", () => {
  for (const palette of PALETTES) {
    const theme = siteTheme(palette);
    const check = (text: string, background: string, min: number, what: string) =>
      assert.ok(
        contrast(text, background) >= min,
        `${what} ${contrast(text, background)} ${JSON.stringify(palette)}`
      );

    for (let i = 0; i <= 20; i++) {
      const fill = blend(theme["--brand-from"], theme["--brand-to"], i / 20);
      check(theme["--brand-on"], fill, 4.5, "button");
    }

    const { primary, secondary } = palette;
    const light = [
      "#ffffff",
      "#fafafa",
      blend(blend("#ffffff", primary, 0.12), primary, 0.1),
    ];
    const dark = [
      "#09090b",
      "#18181b",
      blend(blend("#09090b", secondary, 0.18), primary, 0.1),
    ];
    for (const background of light) {
      check(theme["--brand-text-light"], background, 4.5, "light text");
      check(theme["--brand-accent-light"], background, 4.5, "light accent");
      check(theme["--brand-text-2-light"], background, 3, "light headline");
    }
    for (const background of dark) {
      check(theme["--brand-text-dark"], background, 4.5, "dark text");
      check(theme["--brand-accent-dark"], background, 4.5, "dark accent");
      check(theme["--brand-text-2-dark"], background, 3, "dark headline");
    }
  }
});
