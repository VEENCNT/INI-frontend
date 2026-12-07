import { describe, expect, it } from 'vitest';
import type { BiochemicalIndicatorResponseDto } from './generated/biochemicalIndicatorApi';
import { toDraft, toIndicator } from './dto';

// Сгенерированные типы описывают некоторые поля как object|null, поэтому
// фикстуры приводим явно: в тесте важно поведение маппинга, а не типы swagger.
const dto = (overrides: Record<string, unknown> = {}): BiochemicalIndicatorResponseDto =>
  ({
    indicatorId: 7,
    title: 'Название',
    description: 'Описание',
    lowerReferenceLimit: 1.5,
    upperReferenceLimit: 6.1,
    imageUrl: 'http://minio.local/img.png',
    videoUrl: '',
    creatorId: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    formedAt: null,
    isOwner: 1,
    isLiked: 0,
    likesCount: 5,
    ...overrides,
  }) as unknown as BiochemicalIndicatorResponseDto;

describe('toIndicator', () => {
  it('переносит поля показателя и приводит признаки к boolean', () => {
    const indicator = toIndicator(dto());

    expect(indicator.indicatorId).toBe(7);
    expect(indicator.title).toBe('Название');
    expect(indicator.lowerReferenceLimit).toBe(1.5);
    expect(indicator.upperReferenceLimit).toBe(6.1);
    expect(indicator.isOwner).toBe(true);
    expect(indicator.isLiked).toBe(false);
    expect(indicator.likesCount).toBe(5);
  });

  it('превращает пустые адреса медиа в undefined', () => {
    const indicator = toIndicator(dto({ imageUrl: '', videoUrl: '' }));

    expect(indicator.imageUrl).toBeUndefined();
    expect(indicator.videoUrl).toBeUndefined();
  });

  it('подставляет 0 для отсутствующих идентификатора и счётчика лайков', () => {
    const indicator = toIndicator(dto({ indicatorId: null, likesCount: null }));

    expect(indicator.indicatorId).toBe(0);
    expect(indicator.likesCount).toBe(0);
  });
});

describe('toDraft', () => {
  it('сохраняет null-идентификатор у пустого черновика', () => {
    const draft = toDraft(
      dto({
        indicatorId: null,
        title: null,
        description: null,
        lowerReferenceLimit: null,
        upperReferenceLimit: null,
      }),
    );

    expect(draft.indicatorId).toBeNull();
    expect(draft.title).toBe('');
    expect(draft.description).toBe('');
    expect(draft.lowerReferenceLimit).toBeNull();
    expect(draft.upperReferenceLimit).toBeNull();
  });

  it('переносит данные созданного черновика', () => {
    const draft = toDraft(dto({ indicatorId: 12, title: 'Черновик' }));

    expect(draft.indicatorId).toBe(12);
    expect(draft.title).toBe('Черновик');
    expect(draft.imageUrl).toBe('http://minio.local/img.png');
    expect(draft.videoUrl).toBeUndefined();
  });
});
