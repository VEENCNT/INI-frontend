/**
 * Оптимизация медиа в public/.
 *
 * Изображения: PNG (2558×1438) -> WebP 1280 px по ширине.
 * Видео: 1080×1920 H.264 5–25 Мбит/с -> 720×1280 H.264 CRF 30 без звука
 * (в интерфейсе все видео воспроизводятся с атрибутом muted, дорожка не нужна).
 *
 * Запуск: npm run optimize:media
 * Требует devDependencies: sharp, @ffmpeg-installer/ffmpeg.
 *
 * Оригиналы остаются в истории git. Скрипт идемпотентен: готовые .webp
 * пропускаются, уже лёгкие видео (< 3 МБ) не перекодируются повторно.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, statSync, unlinkSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import sharp from 'sharp';

const IMAGES = ['albumin', 'cholesterol', 'lymphocytes'];
const VIDEOS = ['albumin', 'cholesterol', 'lymphocytes'];
const IMAGE_WIDTH = 1280;
const IMAGE_QUALITY = 80;
const VIDEO_WIDTH = 720;
const VIDEO_HEIGHT = 1280;
const VIDEO_CRF = 30;
const SKIP_VIDEO_BYTES = 3 * 1024 * 1024;

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} МБ`;

async function optimizeImages() {
  for (const name of IMAGES) {
    const source = join('public', 'images', `${name}.png`);
    const target = join('public', 'images', `${name}.webp`);
    if (!existsSync(source)) {
      console.log(`  ${name}: исходный PNG уже оптимизирован, пропуск`);
      continue;
    }
    const before = statSync(source).size;

    await sharp(source)
      .resize({ width: IMAGE_WIDTH, withoutEnlargement: true })
      .webp({ quality: IMAGE_QUALITY })
      .toFile(target);

    const after = statSync(target).size;
    unlinkSync(source);
    console.log(`  ${name}: ${mb(before)} -> ${mb(after)} (WebP ${IMAGE_WIDTH}px, q${IMAGE_QUALITY})`);
  }
}

function optimizeVideos() {
  for (const name of VIDEOS) {
    const source = join('public', 'videos', `${name}.mp4`);
    if (!existsSync(source)) {
      console.log(`  ${name}: файла нет, пропуск`);
      continue;
    }
    const before = statSync(source).size;
    if (before < SKIP_VIDEO_BYTES) {
      console.log(`  ${name}: ${mb(before)}, уже оптимизировано, пропуск`);
      continue;
    }

    const temp = `${source}.tmp.mp4`;
    execFileSync(
      ffmpeg.path,
      [
        '-hide_banner',
        '-loglevel', 'error',
        '-y',
        '-i', source,
        '-an',
        '-vf', `scale=${VIDEO_WIDTH}:${VIDEO_HEIGHT}:flags=lanczos`,
        '-c:v', 'libx264',
        '-preset', 'slow',
        '-crf', String(VIDEO_CRF),
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        temp,
      ],
      { stdio: 'inherit' },
    );

    const after = statSync(temp).size;
    unlinkSync(source);
    renameSync(temp, source);
    console.log(
      `  ${name}: ${mb(before)} -> ${mb(after)} (H.264 ${VIDEO_WIDTH}×${VIDEO_HEIGHT}, CRF ${VIDEO_CRF}, без звука)`,
    );
  }
}

console.log('Изображения:');
await optimizeImages();
console.log('Видео:');
optimizeVideos();
console.log('Готово.');
