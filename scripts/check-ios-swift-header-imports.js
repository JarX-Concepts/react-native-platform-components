const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

// The iOS sources import the generated Swift header in one of two ways:
//
//   #if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
//   #import <PlatformComponents/PlatformComponents-Swift.h>   // frameworks
//   #else
//   #import "PlatformComponents-Swift.h"                      // static libs
//   #endif
//
// Only one branch is compiled in a given app, so anything else imported
// inside the block is missing from the other kind of build (#321). This
// check keeps the block to the Swift header alone.
//
// Run: node scripts/check-ios-swift-header-imports.js

const root = path.resolve(__dirname, '..');
const iosDir = path.join(root, 'ios');
const OPEN =
  '#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)';
const SWIFT_HEADER =
  /^#import\s+(<PlatformComponents\/PlatformComponents-Swift\.h>|"PlatformComponents-Swift\.h")$/;

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.(mm|m|h)$/.test(entry.name) ? [full] : [];
  });
}

const problems = [];
for (const file of sources(iosDir)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const rel = path.relative(root, file);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== OPEN) continue;
    let j = i + 1;
    for (; j < lines.length; j++) {
      const line = lines[j].trim();
      if (line === '#endif') break;
      if (line === '#else' || line === '' || line.startsWith('//')) continue;
      if (!SWIFT_HEADER.test(line)) {
        problems.push(
          `${rel}:${j + 1}: \`${line}\` is inside the Swift header #if/#else, ` +
            'so only one kind of build sees it; move it below the #endif'
        );
      }
    }
    if (j === lines.length) {
      problems.push(`${rel}:${i + 1}: Swift header #if has no #endif`);
    }
    i = j;
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Swift header imports OK');
