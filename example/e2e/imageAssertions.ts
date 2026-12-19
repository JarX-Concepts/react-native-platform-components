import { readFile } from 'node:fs/promises';
import { expect as jestExpect } from '@jest/globals';
import { PNG } from 'pngjs';
import { imageColors } from './imageServer';
import { pause } from './testHelpers';

type Color = keyof typeof imageColors;

/** Check rendered pixels, not a callback or accessibility label for the image. */
export async function expectImageColors(
  screenshot: () => Promise<string>,
  present: Color[],
  absent: Color[] = []
) {
  let counts: Record<Color, number>;
  const deadline = Date.now() + 5000;
  do {
    const image = PNG.sync.read(await readFile(await screenshot()));
    counts = { blue: 0, orange: 0, green: 0, purple: 0 };
    for (let pixel = 0; pixel < image.data.length; pixel += 4) {
      for (const name of [...present, ...absent]) {
        if (
          imageColors[name].every(
            (channel, index) =>
              Math.abs(image.data[pixel + index]! - channel) <= 3
          )
        ) {
          counts[name] += 1;
        }
      }
    }
    if (
      present.every((name) => counts[name] > 100) &&
      absent.every((name) => counts[name] === 0)
    ) {
      return;
    }
    await pause(100);
  } while (Date.now() < deadline);
  for (const name of present) jestExpect(counts[name]).toBeGreaterThan(100);
  for (const name of absent) jestExpect(counts[name]).toBe(0);
}

/** A screenshot's pixels, decoded once for any number of colorShare calls. */
export async function readScreenshot(path: string): Promise<PNG> {
  return PNG.sync.read(await readFile(path));
}

/** A part of a screenshot, in points from its top left corner. */
export interface ImageRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The share of the pixels in `region` of a screenshot `pointsWide` points
 * wide within `tolerance` of `rgb` on every channel, and their count. With
 * the frames of the views on screen, a color check of those views.
 */
export function colorShare(
  image: PNG,
  rgb: readonly [number, number, number],
  tolerance = 4,
  region?: ImageRegion,
  pointsWide?: number
): { share: number; count: number } {
  const scale = pointsWide ? image.width / pointsWide : 1;
  const clamp = (value: number, size: number) =>
    Math.min(size, Math.max(0, Math.round(value * scale)));
  const x0 = region ? clamp(region.x, image.width) : 0;
  const x1 = region ? clamp(region.x + region.width, image.width) : image.width;
  const y0 = region ? clamp(region.y, image.height) : 0;
  const y1 = region
    ? clamp(region.y + region.height, image.height)
    : image.height;
  let count = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const pixel = (y * image.width + x) * 4;
      if (
        rgb.every(
          (channel, index) =>
            Math.abs(image.data[pixel + index]! - channel) <= tolerance
        )
      ) {
        count += 1;
      }
    }
  }
  const pixels = (x1 - x0) * (y1 - y0);
  return { share: pixels > 0 ? count / pixels : 0, count };
}

/**
 * The mean luminance (0 to 255, Rec. 709 weights) of `region` of a
 * screenshot `pointsWide` points wide: how light a translucent view such as
 * glass draws, whose exact colors depend on what is behind it.
 */
export function meanLuminance(
  image: PNG,
  region: ImageRegion,
  pointsWide: number
): number {
  const scale = image.width / pointsWide;
  const x0 = Math.max(0, Math.round(region.x * scale));
  const x1 = Math.min(
    image.width,
    Math.round((region.x + region.width) * scale)
  );
  const y0 = Math.max(0, Math.round(region.y * scale));
  const y1 = Math.min(
    image.height,
    Math.round((region.y + region.height) * scale)
  );
  let sum = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const pixel = (y * image.width + x) * 4;
      sum +=
        0.2126 * image.data[pixel]! +
        0.7152 * image.data[pixel + 1]! +
        0.0722 * image.data[pixel + 2]!;
    }
  }
  const pixels = (x1 - x0) * (y1 - y0);
  return pixels > 0 ? sum / pixels : 0;
}
