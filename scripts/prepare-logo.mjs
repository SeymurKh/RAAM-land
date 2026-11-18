#!/usr/bin/env node

/**
 * Подготовка ассетов логотипа RAAM из мастер-файла.
 *
 * Источник: take/raam_logo_wht_pdf@3x.png (3600x3600, белые глифы, прозрачный фон,
 * логотип занимает узкую полосу по центру квадрата).
 *
 * Что делает:
 *   1. Считает bbox непрозрачных пикселей (по альфа-каналу) и вырезает контент.
 *   2. Ресайзит ТОЛЬКО альфа-канал (RGB заливается чистым белым) — при обычном
 *      resize RGBA прозрачные пиксели (0,0,0,0) подмешивают серый в сглаженные
 *      края букв и появляется тёмная кайма.
 *   3. Кладёт контент строго по центру холстов, размеры которых совпадают
 *      с прежними ассетами — вёрстка (Hero/PageIntro/Header) не сдвигается.
 *
 * Габариты холстов и ширина контента взяты у предыдущих файлов,
 * поэтому все CSS-размеры остаются валидными.
 *
 * Использование: node scripts/prepare-logo.mjs
 */

import { fileURLToPath } from "url";
import { dirname, join, resolve } from "path";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "take", "raam_logo_wht_pdf@3x.png");

/** Ширина контента в прежних ассетах (logo.png / logoheader.png). */
const CONTENT_WIDTH = 3194;

/** Целевые холсты: те же, что у текущих файлов. */
const TARGETS = [
  { out: "public/assets/images/logo.png", width: 3600, height: 1382 },
  { out: "public/assets/images/logoheader.png", width: 3600, height: 558 },
];

/** bbox непрозрачной части по альфа-каналу (alpha > threshold). */
async function alphaBox(file, threshold = 0) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > threshold) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }

  if (right < 0) throw new Error(`Пустое изображение: ${file}`);

  return {
    left,
    top,
    width: right - left + 1,
    height: bottom - top + 1,
    canvasWidth: width,
    canvasHeight: height,
  };
}

/** Контент в формате RGBA: белый RGB + ресайзнутая альфа (без каймы). */
async function buildContent(file, box, targetWidth) {
  const targetHeight = Math.round((box.height * targetWidth) / box.width);

  const { data: alpha, info: alphaInfo } = await sharp(file)
    .extract({
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
    })
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (alphaInfo.channels !== 1) {
    throw new Error(`Ожидался одноканальный alpha, получено ${alphaInfo.channels}`);
  }

  const resizedAlpha = await sharp(alpha, {
    raw: { width: alphaInfo.width, height: alphaInfo.height, channels: 1 },
  })
    .resize(targetWidth, targetHeight, { kernel: "lanczos3", fit: "fill" })
    // resize одноканального raw-изображения возвращает 3 канала (b-w → sRGB),
    // поэтому явно оставляем только яркостный канал
    .extractChannel(0)
    .raw()
    .toBuffer();

  if (resizedAlpha.length !== targetWidth * targetHeight) {
    throw new Error(
      `Неожиданный размер alpha: ${resizedAlpha.length} ≠ ${targetWidth * targetHeight}`,
    );
  }

  // Собираем RGBA вручную: RGB = чистый белый, A = альфа логотипа.
  const rgba = Buffer.alloc(targetWidth * targetHeight * 4);
  for (let i = 0, p = 0; i < resizedAlpha.length; i++, p += 4) {
    rgba[p] = 255;
    rgba[p + 1] = 255;
    rgba[p + 2] = 255;
    rgba[p + 3] = resizedAlpha[i];
  }

  const content = await sharp(rgba, {
    raw: { width: targetWidth, height: targetHeight, channels: 4 },
  })
    .png()
    .toBuffer();

  return { content, width: targetWidth, height: targetHeight };
}

/** Проверка результата: габариты, bbox и симметрия отступов. */
async function verify(file, expected) {
  const meta = await sharp(file).metadata();
  const box = await alphaBox(file);

  const left = box.left;
  const right = meta.width - 1 - (box.left + box.width - 1);
  const top = box.top;
  const bottom = meta.height - 1 - (box.top + box.height - 1);

  const problems = [];
  if (meta.width !== expected.width || meta.height !== expected.height) {
    problems.push(`холст ${meta.width}x${meta.height} ≠ ${expected.width}x${expected.height}`);
  }
  if (box.width !== expected.contentWidth || box.height !== expected.contentHeight) {
    problems.push(
      `контент ${box.width}x${box.height} ≠ ${expected.contentWidth}x${expected.contentHeight}`,
    );
  }
  if (left !== right) problems.push(`горизонтальные отступы не равны: ${left} / ${right}`);
  if (top !== bottom) problems.push(`вертикальные отступы не равны: ${top} / ${bottom}`);

  return { meta, box, left, right, top, bottom, problems };
}

const source = await alphaBox(SRC);
const sourceStrict = await alphaBox(SRC, 8);

console.log("Источник:", SRC);
console.log(
  `  холст ${source.canvasWidth}x${source.canvasHeight} · контент ${source.width}x${source.height}` +
    ` (строгий bbox ${sourceStrict.width}x${sourceStrict.height})`,
);
console.log(
  `  отступы L/R ${source.left} / ${source.canvasWidth - 1 - (source.left + source.width - 1)}` +
    ` · T/B ${source.top} / ${source.canvasHeight - 1 - (source.top + source.height - 1)}`,
);

const { content, width: contentWidth, height: contentHeight } = await buildContent(
  SRC,
  source,
  CONTENT_WIDTH,
);

console.log(`\nКонтент после нормализации: ${contentWidth}x${contentHeight}`);

for (const target of TARGETS) {
  const padX = Math.floor((target.width - contentWidth) / 2);
  const padY = Math.floor((target.height - contentHeight) / 2);
  const outPath = join(ROOT, target.out);

  await sharp(content)
    .extend({
      left: padX,
      right: target.width - contentWidth - padX,
      top: padY,
      bottom: target.height - contentHeight - padY,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toFile(outPath);

  const result = await verify(outPath, {
    width: target.width,
    height: target.height,
    contentWidth,
    contentHeight,
  });

  console.log(
    `\n${target.out}\n  холст ${result.meta.width}x${result.meta.height}` +
      ` · контент ${result.box.width}x${result.box.height}` +
      ` · отступы L/R ${result.left}/${result.right} · T/B ${result.top}/${result.bottom}`,
  );

  if (result.problems.length > 0) {
    console.error("  ❌ " + result.problems.join("; "));
    process.exitCode = 1;
  } else {
    console.log("  ✓ симметрия и габариты совпадают с прежними ассетами");
  }
}
