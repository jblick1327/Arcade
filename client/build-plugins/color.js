// color.js - colour helpers for the accent colour build step (see settings-css.js)
// Author: Reachnid Group
// Centennial College - Fall 2026

// Colours are turned into OKLCH (lightness, chroma, hue), where changing the hue keeps how light
// a colour looks - so white text on a purple button stays just as readable on a blue one.

//=============================================================
//                       sRGB <-> OKLCH
//=============================================================

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// { r, g, b } in 0-255 -> { l, c, h } (h in degrees)
export function rgbToOklch({ r, g, b }) {
  const [lr, lg, lb] = [r, g, b].map((v) => toLinear(v / 255));
  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

// { l, c, h } -> linear [r, g, b] (may fall outside 0-1)
function oklchToLinear({ l, c, h }) {
  const rad = (h * Math.PI) / 180;
  const A = c * Math.cos(rad);
  const B = c * Math.sin(rad);
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

const inGamut = (rgb) => rgb.every((v) => v >= -0.0001 && v <= 1.0001);

// { l, c, h } -> { r, g, b } in 0-255; colours a screen can't show lose chroma until they fit
export function oklchToRgb(color) {
  let { c } = color;
  if (!inGamut(oklchToLinear(color))) {
    let lo = 0;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + c) / 2;
      if (inGamut(oklchToLinear({ ...color, c: mid }))) lo = mid;
      else c = mid;
    }
    c = lo;
  }
  const [r, g, b] = oklchToLinear({ ...color, c }).map((v) =>
    Math.round(Math.min(1, Math.max(0, fromLinear(v))) * 255),
  );
  return { r, g, b };
}

//=============================================================
//                        PARSE & PRINT
//=============================================================

// matches #rgb, #rrggbb, rgb(r, g, b) and rgba(r, g, b, a) as written in our stylesheets
export const COLOR_PATTERN =
  /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/g;

// a matched colour -> { r, g, b, a } (a is null when the colour had no alpha)
export function parseColor(text) {
  if (text[0] === '#') {
    const hex = text.length === 4 ? [...text.slice(1)].map((d) => d + d).join('') : text.slice(1);
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: null,
    };
  }
  const [r, g, b, a] = text.match(/[\d.]+/g).map(Number);
  return { r, g, b, a: a ?? null };
}

// { r, g, b, a } -> '#rrggbb' or 'rgba(r, g, b, a)'
export function printColor({ r, g, b, a }) {
  if (a !== null) return `rgba(${r}, ${g}, ${b}, ${a})`;
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}
