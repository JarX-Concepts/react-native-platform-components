#!/usr/bin/env node
// Builds the README's static visuals from the newest Detox recordings:
//
//   assets/hero-light.webp, assets/hero-dark.webp   overview grid (README hero)
//   assets/banner-light.webp, assets/banner-dark.webp  README banner
//   docs/static/img/social-card.png                 Open Graph / social preview
//
// The banner and the social card use the Showcase screenshots instead (e2e/showcase.test.ts,
// which runs with E2E_SHOWCASE=1).
//
// Needs ffmpeg and Google Chrome (or CHROME=/path/to/chromium). Run the Detox
// flows first (see scripts/generate-readme-gifs.sh), then:
//   node scripts/visuals/stills.mjs
// KEEP_PNG=1 also keeps the full-size PNG next to each WebP. ONLY=social
// builds just the banner and the social card.
import fs from 'node:fs';
import path from 'node:path';
import {
  ASSETS_DIR,
  DOCS_STATIC_DIR,
  FONT_STACK,
  extractFrame,
  ffmpeg,
  fileUrl,
  fmtBytes,
  makeTempDir,
  newestArtifact,
  newestRecording,
  renderHtml,
} from './lib.mjs';
import { COMPONENTS, THEME_DARK, byKey, flowOf } from './shots.mjs';

const work = makeTempDir('rnpc-stills-');
const frames = {};

function frame(key, platform, shot, flow) {
  const id = `${key}-${platform}`;
  if (frames[id]) return frames[id];
  const input = newestRecording(platform, flow);
  if (!input) throw new Error(`No ${platform} recording for "${flow}" under example/artifacts`);
  const out = path.join(work, `${id}.png`);
  extractFrame({ input, time: shot.time, crop: shot.crop, out });
  frames[id] = out;
  return out;
}

const THEMES = {
  light: {
    bg: '#f6f8fa',
    tile: '#ffffff',
    border: '#d8dee4',
    text: '#1f2328',
    muted: '#656d76',
    chip: '#eaeef2',
    chipText: '#57606a',
    iosBg: '#f1f8f9',
    androidBg: '#eef1ee',
  },
  dark: {
    bg: '#0d1117',
    tile: '#161b22',
    border: '#30363d',
    text: '#e6edf3',
    muted: '#8d96a0',
    chip: '#21262d',
    chipText: '#c9d1d9',
    iosBg: '#f1f8f9',
    androidBg: '#eef1ee',
  },
};

// The grid: 12 columns; rows carry their own height so every tile in a row
// lines up. `span` is in columns.
const HERO_WIDTH = 1400;
const PAD = 36;
const GAP = 18;
const HEADER = 34;
const ROWS = [
  {
    height: 400,
    tiles: [
      { key: 'datepicker', platform: 'ios', span: 3, fit: 'contain', position: 'center' },
      { key: 'datepicker', platform: 'android', span: 3, fit: 'contain', position: 'center' },
      { key: 'textfield', platform: 'ios', span: 3 },
      { key: 'textfield', platform: 'android', span: 3 },
    ],
  },
  {
    // The search fields, and the popovers kept popovers on the phone
    height: 380,
    tiles: [
      { key: 'searchfield', platform: 'ios', span: 3 },
      { key: 'searchfield', platform: 'android', span: 3 },
      { key: 'popover', platform: 'ios', span: 3 },
      { key: 'popover', platform: 'android', span: 3 },
    ],
  },
  {
    height: 430,
    tiles: [
      { key: 'segmentedcontrol', platform: 'ios', span: 3 },
      { key: 'segmentedcontrol', platform: 'android', span: 3 },
      { key: 'button', platform: 'ios', span: 3 },
      { key: 'button', platform: 'android', span: 3 },
    ],
  },
  {
    height: 300,
    tiles: [
      { key: 'tabbar', platform: 'ios', span: 6 },
      { key: 'tabbar', platform: 'android', span: 6 },
    ],
  },
  {
    height: 380,
    tiles: [
      { key: 'navigationrail', platform: 'ios', span: 3 },
      { key: 'navigationrail', platform: 'android', span: 3 },
      { key: 'floatingactionbutton', platform: 'ios', span: 3 },
      { key: 'floatingactionbutton', platform: 'android', span: 3 },
    ],
  },
  {
    height: 380,
    tiles: [
      { key: 'chip', platform: 'ios', span: 3 },
      { key: 'chip', platform: 'android', span: 3 },
      { key: 'dialog', platform: 'ios', span: 3, position: 'center' },
      { key: 'dialog', platform: 'android', span: 3, position: 'center' },
    ],
  },
  {
    height: 380,
    tiles: [
      { key: 'switch', platform: 'ios', span: 3 },
      { key: 'switch', platform: 'android', span: 3 },
      { key: 'checkbox', platform: 'ios', span: 3 },
      { key: 'checkbox', platform: 'android', span: 3 },
    ],
  },
  {
    // The radio groups sit at the bottom of their demo, so their tiles fit
    // the group whole on the page's color
    height: 380,
    tiles: [
      { key: 'radiogroup', platform: 'ios', span: 3, fit: 'contain', position: 'center' },
      { key: 'radiogroup', platform: 'android', span: 3, fit: 'contain', position: 'center' },
      { key: 'progressindicator', platform: 'ios', span: 3 },
      { key: 'progressindicator', platform: 'android', span: 3 },
    ],
  },
  {
    // What opens over the page: the two menus, the Material action sheet and
    // the GlassDisclosure panel (iOS only here: its Android card is a plain
    // Material surface, while iOS 26 morphs one glass shape)
    height: 430,
    tiles: [
      { key: 'contextmenu', platform: 'ios', span: 3, position: 'center' },
      { key: 'contextmenu', platform: 'android', span: 3, position: 'center' },
      { key: 'actionsheet', platform: 'android', span: 3, position: 'bottom left' },
      { key: 'glassdisclosure', platform: 'ios', span: 3 },
    ],
  },
  {
    // The capsules and the glass card are wide and short, so this row is
    // shallow; the toolbars are fitted whole on their screens' color
    height: 210,
    tiles: [
      { key: 'floatingtoolbar', platform: 'ios', span: 4, fit: 'contain', position: 'center' },
      { key: 'floatingtoolbar', platform: 'android', span: 4, fit: 'contain', position: 'center' },
      { key: 'liquidglass', platform: 'ios', span: 4, position: 'center' },
    ],
  },
  {
    height: 380,
    tiles: [
      { key: 'selectionmenu', platform: 'ios', span: 3 },
      { key: 'selectionmenu', platform: 'android', span: 3 },
      { key: 'theme-dark', platform: 'ios', span: 3, dark: true, label: 'Dark mode' },
      { key: 'theme-dark', platform: 'android', span: 3, dark: true, label: 'Dark mode' },
    ],
  },
];

function tileImage(tile) {
  if (tile.key === 'theme-dark') {
    return frame('theme-dark', tile.platform, THEME_DARK[tile.platform], flowOf(byKey.theme));
  }
  const c = byKey[tile.key];
  return frame(tile.key, tile.platform, c.still[tile.platform], flowOf(c));
}

function platformLabel(p) {
  return p === 'ios' ? 'iOS' : 'Android';
}

function heroHtml(themeName) {
  const t = THEMES[themeName];
  const height = PAD * 2 + ROWS.reduce((s, r) => s + r.height, 0) + GAP * (ROWS.length - 1);
  const rowsHtml = ROWS.map((row) => {
    const tiles = row.tiles
      .map((tile) => {
        const img = tileImage(tile);
        const name = tile.label ?? byKey[tile.key].name;
        const dark = tile.dark ? ' dark' : '';
        const shot = tile.key === 'theme-dark' ? null : byKey[tile.key].still[tile.platform];
        const bg = shot?.bg ?? (tile.dark ? '#000000' : tile.platform === 'ios' ? t.iosBg : t.androidBg);
        const fit = tile.fit ?? 'cover';
        const position = tile.position ?? 'top center';
        return `
        <figure class="tile${dark}" style="grid-column: span ${tile.span}">
          <figcaption><span class="name">${name}</span><span class="chip">${platformLabel(tile.platform)}</span></figcaption>
          <div class="shot" style="background:${bg}"><img src="${fileUrl(img)}" alt="" style="object-fit:${fit};object-position:${position}" /></div>
        </figure>`;
      })
      .join('');
    return `<div class="row" style="height:${row.height}px">${tiles}</div>`;
  }).join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${HERO_WIDTH}px; height: ${height}px; background: ${t.bg}; }
  body { font-family: ${FONT_STACK}; color: ${t.text}; -webkit-font-smoothing: antialiased; }
  .grid { padding: ${PAD}px; display: flex; flex-direction: column; gap: ${GAP}px; }
  .row { display: grid; grid-template-columns: repeat(12, 1fr); gap: ${GAP}px; }
  .tile { margin: 0; border-radius: 16px; border: 1px solid ${t.border}; background: ${t.tile};
          overflow: hidden; display: flex; flex-direction: column; min-width: 0; }
  figcaption { height: ${HEADER}px; padding: 0 12px 0 14px; display: flex; align-items: center;
               justify-content: space-between; font-size: 13.5px; font-weight: 600;
               letter-spacing: -0.01em; }
  .chip { font-size: 11px; font-weight: 600; letter-spacing: 0.01em;
          color: ${t.chipText}; background: ${t.chip}; border-radius: 999px; padding: 3px 9px; }
  .shot { flex: 1; min-height: 0; position: relative; }
  .shot img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .tile.dark { background: #1c1c1e; border-color: ${themeName === 'dark' ? '#3a3a3c' : '#2c2c2e'}; color: #f2f2f7; }
  .tile.dark .chip { background: #2c2c2e; color: #d1d1d6; }
</style></head>
<body><div class="grid">${rowsHtml}</div></body></html>`;
}

// The social card (Open Graph image, GitHub's social preview): the pitch on
// the left, and on the right an iPhone and an Android phone, slightly
// angled, showing the example app's Showcase screen (ShowcaseDemo.tsx),
// light mode. The screens are the screenshots e2e/showcase.test.ts takes
// (E2E_SHOWCASE=1). Layout notes: LinkedIn crops 1.91:1 (about 30px off
// each side), clients round the corners, and X overlays the bottom left,
// so the phones keep about 40px from every edge and the bottom left stays
// empty.
const SHOWCASE_TEST = 'Showcase captures the showcase screen';

function showcaseShot(platform, mode = 'light') {
  const file = newestArtifact(platform, SHOWCASE_TEST, `showcase-${mode}.png`);
  if (!file) {
    throw new Error(
      `No ${platform} showcase screenshot under example/artifacts: run e2e/showcase.test.ts with E2E_SHOWCASE=1`
    );
  }
  return file;
}

// A phone frame of the given width around a full screenshot
function socialPhone({ img, platform, width, style, front = false }) {
  const ios = platform === 'ios';
  const aspect = ios ? 2868 / 1320 : 2424 / 1080;
  const pad = Math.round(width * 0.03);
  const screenW = width - pad * 2;
  const screenH = Math.round(screenW * aspect);
  const radius = ios ? width * 0.19 : width * 0.15;
  const camera = ios
    ? `top:${pad + screenW * 0.035}px;width:${screenW * 0.3}px;height:${screenW * 0.088}px;border-radius:999px`
    : `top:${pad + screenW * 0.04}px;width:${screenW * 0.045}px;height:${screenW * 0.045}px;border-radius:50%`;
  return `
    <div class="phone${front ? ' front' : ''}" style="width:${width}px;height:${screenH + pad * 2}px;padding:${pad}px;border-radius:${radius}px;${style}">
      <div class="screen" style="border-radius:${radius - pad}px"><img src="${fileUrl(img)}" alt="" /></div>
      <div class="camera" style="${camera}"></div>
    </div>`;
}

const PHONE_CSS = `
  .phone { position: absolute; background: #0a0c10;
           box-shadow: 0 0 0 1.5px #3a4150, 0 0 0 4px #15181f, 0 40px 90px rgba(0,0,0,0.45), 0 12px 28px rgba(0,0,0,0.3); }
  .phone.front { box-shadow: 0 0 0 1.5px #3a4150, 0 0 0 4px #15181f, 0 16px 48px rgba(0,0,0,0.55), 0 40px 90px rgba(0,0,0,0.45); }
  .screen { width: 100%; height: 100%; overflow: hidden; background: #000; }
  .screen img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .camera { position: absolute; left: 50%; transform: translateX(-50%); background: #000; }`;

// The README banner, with no text (the README says it): the Showcase screen
// on both platforms in light and dark mode, fanned out, on a page that
// matches GitHub's light or dark theme
const BANNER_WIDTH = 1280;
const BANNER_HEIGHT = 520;
const BANNER_BACKGROUNDS = {
  dark: `radial-gradient(560px 360px at 50% 70%, rgba(242, 162, 122, 0.20), transparent 70%),
    radial-gradient(520px 380px at 12% 10%, rgba(90, 140, 255, 0.14), transparent 70%),
    radial-gradient(520px 380px at 90% 20%, rgba(150, 120, 220, 0.12), transparent 70%), #0B0D14`,
  light: `radial-gradient(560px 360px at 50% 75%, rgba(232, 120, 80, 0.16), transparent 70%),
    radial-gradient(520px 380px at 10% 10%, rgba(90, 140, 255, 0.12), transparent 70%),
    radial-gradient(520px 380px at 92% 20%, rgba(150, 120, 220, 0.10), transparent 70%), #F3F1F4`,
};

function bannerHtml(themeName) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${BANNER_WIDTH}px; height: ${BANNER_HEIGHT}px; overflow: hidden; }
  body { position: relative; background: ${BANNER_BACKGROUNDS[themeName]}; }
  ${PHONE_CSS}
</style></head>
<body>
  ${socialPhone({ img: showcaseShot('android', 'dark'), platform: 'android', width: 200, style: 'left:238px;top:46px;z-index:1;transform:rotate(-9deg)' })}
  ${socialPhone({ img: showcaseShot('ios', 'dark'), platform: 'ios', width: 206, style: 'left:842px;top:44px;z-index:1;transform:rotate(9deg)' })}
  ${socialPhone({ img: showcaseShot('ios'), platform: 'ios', width: 218, style: 'left:424px;top:20px;z-index:2;transform:rotate(-3deg)', front: true })}
  ${socialPhone({ img: showcaseShot('android'), platform: 'android', width: 212, style: 'left:640px;top:20px;z-index:2;transform:rotate(3deg)', front: true })}
</body></html>`;
}

function socialHtml() {
  const mono = 'ui-monospace, "SF Mono", Menlo, monospace';
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1280px; height: 640px; overflow: hidden; }
  body {
    font-family: ${FONT_STACK}; color: #fff; -webkit-font-smoothing: antialiased; position: relative;
    background:
      radial-gradient(520px 520px at 76% 52%, rgba(242, 162, 122, 0.17), transparent 70%),
      radial-gradient(600px 500px at -5% 20%, rgba(90, 140, 255, 0.12), transparent 70%),
      #0B0D14;
  }
  .copy { position: absolute; left: 72px; top: 92px; width: 540px; }
  .eyebrow { font: 600 20px/1 ${mono}; color: #9AA1AC; }
  h1 { margin: 22px 0 0; font-size: 72px; line-height: 0.95; letter-spacing: -0.045em; font-weight: 800; }
  .sub { margin: 28px 0 0; font-size: 30px; line-height: 1.25; font-weight: 600; color: #e7ebf0; letter-spacing: -0.01em; }
  .ios { color: #7CC0FF; }
  .android { color: #FFB59A; }
  .meta { margin: 24px 0 0; font-size: 22px; line-height: 1.2; font-weight: 600; color: #B4BAC4; }
  ${PHONE_CSS}
</style></head>
<body>
  <div class="copy">
    <div class="eyebrow">react-native-platform-components</div>
    <h1>Real native UI<br>for React Native.</h1>
    <p class="sub">Text fields, pickers, menus, dialogs,<br>tabs and more, on <b class="ios">iOS</b> and <b class="android">Android</b>.</p>
    <p class="meta">25 components · TypeScript · New Architecture<br>Works with Expo and bare React Native</p>
  </div>
  ${socialPhone({ img: showcaseShot('android'), platform: 'android', width: 254, style: 'left:906px;top:34px;z-index:1;transform:rotate(4deg)' })}
  ${socialPhone({ img: showcaseShot('ios'), platform: 'ios', width: 263, style: 'left:676px;top:26px;z-index:2;transform:rotate(-4deg)', front: true })}
</body></html>`;
}

function toWebp(png, out, quality = 90) {
  ffmpeg(['-i', png, '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(quality), '-compression_level', '6', out]);
}

console.log('=== README stills ===');
// ONLY=social builds just the banner and the social card (the showcase
// screenshots are all they need)
for (const themeName of process.env.ONLY === 'social' ? [] : ['light', 'dark']) {
  const png = path.join(work, `hero-${themeName}.png`);
  const height = PAD * 2 + ROWS.reduce((s, r) => s + r.height, 0) + GAP * (ROWS.length - 1);
  renderHtml({ html: heroHtml(themeName), width: HERO_WIDTH, height, scale: 2, out: png, workDir: work });
  const webp = path.join(ASSETS_DIR, `hero-${themeName}.webp`);
  toWebp(png, webp);
  if (process.env.KEEP_PNG) fs.copyFileSync(png, path.join(ASSETS_DIR, `hero-${themeName}.png`));
  console.log(`  ${path.relative(process.cwd(), webp)} (${fmtBytes(fs.statSync(webp).size)}, ${HERO_WIDTH * 2}x${height * 2})`);
}

for (const themeName of ['light', 'dark']) {
  const png = path.join(work, `banner-${themeName}.png`);
  renderHtml({ html: bannerHtml(themeName), width: BANNER_WIDTH, height: BANNER_HEIGHT, scale: 2, out: png, workDir: work });
  const webp = path.join(ASSETS_DIR, `banner-${themeName}.webp`);
  toWebp(png, webp);
  console.log(`  ${path.relative(process.cwd(), webp)} (${fmtBytes(fs.statSync(webp).size)})`);
}

{
  const png = path.join(work, 'social-card.png');
  renderHtml({ html: socialHtml(), width: 1280, height: 640, scale: 1.5, out: png, workDir: work });
  const imgDir = path.join(DOCS_STATIC_DIR, 'img');
  fs.mkdirSync(imgDir, { recursive: true });
  const out = path.join(imgDir, 'social-card.png');
  // 256 colors with error diffusion: about a third of Chrome's PNG, with no
  // visible loss on the screens or banding in the background, and well under
  // GitHub's 1 MB limit for a repository's social preview
  ffmpeg([
    '-i', png,
    '-vf', 'split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a',
    out,
  ]);
  console.log(`  ${path.relative(process.cwd(), out)} (${fmtBytes(fs.statSync(out).size)})`);
}

if (process.env.KEEP_WORK) console.log(`  work dir: ${work}`);
else fs.rmSync(work, { recursive: true, force: true });
