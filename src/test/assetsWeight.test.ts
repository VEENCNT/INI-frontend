import { describe, expect, it } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Защита от повторного «разбухания» статики.
 *
 * До оптимизации public/ весил 68 МБ (одно видео — 31 МБ), из-за чего первая
 * загрузка была практически непригодной на мобильной сети. Тест не даёт
 * вернуть такие файлы незаметно для CI.
 */
const PUBLIC = 'public';
const MB = 1024 * 1024;

function filesIn(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    return entry.isDirectory() ? filesIn(fullPath) : [fullPath];
  });
}

describe('вес статики', () => {
  const files = filesIn(PUBLIC);
  const sizeOf = (file: string) => statSync(file).size;

  it('ни один файл не тяжелее 3 МБ', () => {
    const heavy = files
      .filter((file) => sizeOf(file) > 3 * MB)
      .map((file) => `${file}: ${(sizeOf(file) / MB).toFixed(1)} МБ`);

    expect(heavy).toEqual([]);
  });

  it('суммарный вес public не больше 8 МБ', () => {
    const total = files.reduce((sum, file) => sum + sizeOf(file), 0);

    expect(total).toBeLessThan(8 * MB);
  });

  it('изображения показателей поставляются в WebP', () => {
    const pngIndicators = files.filter(
      (file) => file.includes(join('images')) && file.endsWith('.png'),
    );

    expect(pngIndicators).toEqual([]);
  });
});
