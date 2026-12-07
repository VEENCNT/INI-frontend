import { describe, expect, it } from 'vitest';
import { assetUrl } from './asset';

describe('assetUrl', () => {
  it('добавляет базовый путь к относительному адресу', () => {
    expect(assetUrl('images/logo.svg')).toBe('/images/logo.svg');
  });

  it('не дублирует слэш', () => {
    expect(assetUrl('/images/logo.svg')).toBe('/images/logo.svg');
  });

  it('оставляет абсолютные адреса и data/blob без изменений', () => {
    expect(assetUrl('https://example.com/logo.svg')).toBe('https://example.com/logo.svg');
    expect(assetUrl('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    expect(assetUrl('blob:http://localhost/123')).toBe('blob:http://localhost/123');
  });
});
