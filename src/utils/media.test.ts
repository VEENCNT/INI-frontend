import { describe, expect, it } from 'vitest';
import { resolveMediaUrl } from './media';

describe('resolveMediaUrl', () => {
  it('не трогает пустое значение', () => {
    expect(resolveMediaUrl(undefined)).toBeUndefined();
    expect(resolveMediaUrl('')).toBeUndefined();
  });

  it('переводит абсолютный адрес silo на прокси /s3', () => {
    expect(resolveMediaUrl('http://localhost:9000/bucket/photo.png')).toBe('/s3/bucket/photo.png');
  });

  it('оставляет относительные адреса как есть', () => {
    expect(resolveMediaUrl('/images/placeholder.png')).toBe('/images/placeholder.png');
    expect(resolveMediaUrl('blob:http://localhost/123')).toBe('blob:http://localhost/123');
  });

  it('возвращает исходную строку, если адрес не разбирается', () => {
    expect(resolveMediaUrl('http://')).toBe('http://');
  });
});
