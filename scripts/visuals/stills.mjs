#!/usr/bin/env node
// Builds the README's static visuals from the newest Detox recordings:
//
//   assets/hero-light.webp, assets/hero-dark.webp   overview grid (README hero)
//   docs/static/img/social-card.png                 Open Graph / social preview
//
// Needs ffmpeg and Google Chrome (or CHROME=/path/to/chromium). Run the Detox
// flows first (see scripts/generate-readme-gifs.sh), then:
//   node scripts/visuals/stills.mjs
// KEEP_PNG=1 also keeps the full-size PNG next to each WebP. ONLY=social
// builds just the social card.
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

// The social card (Open Graph image, GitHub's social preview): the pitch and
// every component's name on the left, a full iPhone and Android screen in
// drawn phone frames on the right. SOCIAL_SCREENS names the recording and
// the moment of each phone's screen.
const SOCIAL_SCREENS = {
  ios: { flow: 'Liquid Glass functionality', time: 12.0, label: 'iOS 26', sub: 'UIKit · Liquid Glass' },
  android: { flow: 'Theme functionality', time: 12.5, label: 'Android 15', sub: 'Material 3 Expressive' },
};

// All 25, in the order the docs list them
const COMPONENT_NAMES = [
  'TextField', 'SearchField', 'DatePicker', 'ContextMenu', 'ActionSheet', 'Popover', 'Dialog',
  'SelectionMenu', 'SegmentedControl', 'TabBar', 'NavigationRail', 'Button', 'ButtonGroup', 'Chip',
  'Switch', 'Checkbox', 'RadioGroup', 'RadioButton', 'FloatingActionButton', 'FloatingToolbar',
  'FormSection', 'GlassDisclosure', 'ProgressIndicator', 'ScrollEdgeBar', 'LiquidGlass',
];

function socialHtml() {
  const screen = (platform) => {
    const { flow, time } = SOCIAL_SCREENS[platform];
    const input = newestRecording(platform, flow);
    if (!input) throw new Error(`No ${platform} recording for "${flow}" under example/artifacts`);
    const out = path.join(work, `social-${platform}.png`);
    extractFrame({ input, time, crop: {}, out });
    return out;
  };
  const phone = (platform) => {
    const s = SOCIAL_SCREENS[platform];
    return `
    <div class="device ${platform}">
      <div class="phone"><div class="screen"><img src="${fileUrl(screen(platform))}" alt="" /></div><div class="camera"></div></div>
      <div class="caption"><b>${s.label}</b><span>${s.sub}</span></div>
    </div>`;
  };
  const chips = COMPONENT_NAMES.map((n) => `<span>${n}</span>`).join('');
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1280px; height: 640px; overflow: hidden; }
  body {
    font-family: ${FONT_STACK}; color: #f5f7fa; -webkit-font-smoothing: antialiased;
    background:
      radial-gradient(620px 420px at 78% 18%, rgba(64, 140, 255, 0.34), transparent 70%),
      radial-gradient(560px 420px at 96% 92%, rgba(52, 199, 120, 0.30), transparent 70%),
      radial-gradient(700px 500px at 0% 100%, rgba(98, 76, 255, 0.16), transparent 70%),
      linear-gradient(160deg, #0d1220 0%, #090c14 100%);
    position: relative;
  }
  body::after { content: ''; position: absolute; inset: 0; pointer-events: none;
    background-image: radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px);
    background-size: 22px 22px; mask-image: linear-gradient(90deg, rgba(0,0,0,0.9), transparent 60%); }
  .copy { position: absolute; left: 64px; top: 58px; width: 612px; z-index: 1; }
  .eyebrow { display: inline-flex; align-items: center; gap: 10px; font: 600 15px/1 ui-monospace, "SF Mono", Menlo, monospace;
             color: #aab4c3; letter-spacing: 0.01em; }
  .eyebrow i { width: 8px; height: 8px; border-radius: 50%; background: #34c778; box-shadow: 0 0 12px #34c778; }
  h1 { margin: 20px 0 0; font-size: 58px; line-height: 1.02; letter-spacing: -0.035em; font-weight: 800; }
  h1 .glass { background: linear-gradient(92deg, #7cc4ff 0%, #4f8dff 55%, #a78bfa 100%);
              -webkit-background-clip: text; background-clip: text; color: transparent; }
  h1 .m3 { background: linear-gradient(92deg, #5ee69a 0%, #2fc47a 50%, #b9f26b 100%);
           -webkit-background-clip: text; background-clip: text; color: transparent; }
  h1 .dim { color: #f5f7fa; }
  .lede { margin: 22px 0 0; font-size: 21px; line-height: 1.38; color: #c3cbd6; font-weight: 500; letter-spacing: -0.005em; }
  .lede b { color: #ffffff; font-weight: 700; }
  .chips { margin-top: 22px; display: flex; flex-wrap: wrap; gap: 6px; }
  .chips span { font-size: 12.5px; font-weight: 600; color: #dbe2ea; padding: 5px 10px; border-radius: 999px;
                background: rgba(255,255,255,0.065); border: 1px solid rgba(255,255,255,0.11); letter-spacing: -0.005em; }
  .install { margin-top: 24px; display: inline-flex; align-items: center; gap: 12px; padding: 11px 16px;
             border-radius: 12px; background: rgba(0,0,0,0.35); border: 1px solid rgba(255,255,255,0.12);
             font: 600 15px/1 ui-monospace, "SF Mono", Menlo, monospace; color: #e8edf3; }
  .install em { font-style: normal; color: #6b7686; }
  .install .tags { font-family: ${FONT_STACK}; font-size: 13px; color: #8f9aaa; font-weight: 600; padding-left: 12px;
                   border-left: 1px solid rgba(255,255,255,0.14); }
  .devices { position: absolute; right: 54px; top: 0; bottom: 0; width: 520px; }
  .device { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 12px; }
  .device.ios { left: 0; top: 52px; z-index: 2; }
  .device.android { right: 0; top: 30px; z-index: 1; }
  .phone { position: relative; background: #05070b; padding: 7px;
           box-shadow: 0 0 0 1.5px #3a4150, 0 0 0 4px #161a22, 0 30px 70px rgba(0,0,0,0.55), 0 8px 24px rgba(0,0,0,0.4); }
  .ios .phone { width: 246px; height: 532px; border-radius: 46px; }
  .android .phone { width: 242px; height: 542px; border-radius: 36px; }
  .screen { width: 100%; height: 100%; overflow: hidden; position: relative; background: #000; }
  .ios .screen { border-radius: 39px; }
  .android .screen { border-radius: 29px; }
  .screen img { width: 100%; height: 100%; object-fit: cover; object-position: top center; display: block; }
  .ios .camera { position: absolute; top: 17px; left: 50%; transform: translateX(-50%); width: 74px; height: 21px;
                 border-radius: 12px; background: #000; }
  .android .camera { position: absolute; top: 17px; left: 50%; transform: translateX(-50%); width: 11px; height: 11px;
                     border-radius: 50%; background: #000; box-shadow: 0 0 0 2px rgba(255,255,255,0.06); }
  .caption { display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .caption b { font-size: 15px; font-weight: 700; color: #fff; }
  .caption span { font-size: 12.5px; font-weight: 600; }
  .ios .caption span { color: #8fc2ff; }
  .android .caption span { color: #7fe3a8; }
</style></head>
<body>
  <div class="copy">
    <div class="eyebrow"><i></i>react-native-platform-components</div>
    <h1><span class="glass">Liquid Glass</span> on iOS.<br><span class="m3">Material 3 Expressive</span><br>on Android.</h1>
    <p class="lede"><b>25 native UI components</b> for React Native. The real platform widgets, behind one typed API.</p>
    <div class="chips">${chips}</div>
    <div class="install"><span><em>$</em> npm i react-native-platform-components</span><span class="tags">Expo · TypeScript · Fabric</span></div>
  </div>
  <div class="devices">${phone('ios')}${phone('android')}</div>
</body></html>`;
}

function toWebp(png, out, quality = 90) {
  ffmpeg(['-i', png, '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(quality), '-compression_level', '6', out]);
}

console.log('=== README stills ===');
// ONLY=social builds just the social card (its recordings are all it needs)
for (const themeName of process.env.ONLY === 'social' ? [] : ['light', 'dark']) {
  const png = path.join(work, `hero-${themeName}.png`);
  const height = PAD * 2 + ROWS.reduce((s, r) => s + r.height, 0) + GAP * (ROWS.length - 1);
  renderHtml({ html: heroHtml(themeName), width: HERO_WIDTH, height, scale: 2, out: png, workDir: work });
  const webp = path.join(ASSETS_DIR, `hero-${themeName}.webp`);
  toWebp(png, webp);
  if (process.env.KEEP_PNG) fs.copyFileSync(png, path.join(ASSETS_DIR, `hero-${themeName}.png`));
  console.log(`  ${path.relative(process.cwd(), webp)} (${fmtBytes(fs.statSync(webp).size)}, ${HERO_WIDTH * 2}x${height * 2})`);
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
