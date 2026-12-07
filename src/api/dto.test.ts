import { describe, expect, it } from 'vitest';
import type {
  BiochemicalIndicatorFeedResponseDto,
  BiochemicalIndicatorResponseDto,
  FeedSessionResponseDto,
  PaginatedBiochemicalIndicatorResponseDto,
} from './generated/biochemicalIndicatorApi';
import {
  toDraft,
  toFeedCard,
  toFeedSession,
  toIndicator,
  toPaginatedIndicators,
} from './dto';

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

describe('toPaginatedIndicators', () => {
  it('переносит страницу и метаданные пагинации', () => {
    const page = toPaginatedIndicators({
      data: [dto({ indicatorId: 100018 }), dto({ indicatorId: 100017 })],
      total: 100006,
      page: 3,
      limit: 20,
      totalPages: 5001,
    } as unknown as PaginatedBiochemicalIndicatorResponseDto);

    expect(page.total).toBe(100006);
    expect(page.page).toBe(3);
    expect(page.limit).toBe(20);
    expect(page.totalPages).toBe(5001);
    expect(page.data.map((item) => item.indicatorId)).toEqual([100018, 100017]);
  });
});

describe('toFeedCard', () => {
  it('добавляет порядковый номер и номер ленты', () => {
    const card = toFeedCard({
      ...dto(),
      feedPosition: 37,
      feedTotal: 100,
      feedBatch: 2,
    } as unknown as BiochemicalIndicatorFeedResponseDto);

    expect(card.indicatorId).toBe(7);
    expect(card.feedPosition).toBe(37);
    expect(card.feedTotal).toBe(100);
    expect(card.feedBatch).toBe(2);
  });
});

describe('toFeedSession', () => {
  it('переносит набор 100 карточек с порядковыми номерами', () => {
    const session = toFeedSession({
      ownerType: 'guest',
      batch: 1,
      cursor: 4,
      total: 100,
      cards: [
        { position: 1, indicatorId: 31163 },
        { position: 2, indicatorId: 12805 },
      ],
    } as unknown as FeedSessionResponseDto);

    expect(session.ownerType).toBe('guest');
    expect(session.batch).toBe(1);
    expect(session.cursor).toBe(4);
    expect(session.total).toBe(100);
    expect(session.cards).toEqual([
      { position: 1, indicatorId: 31163 },
      { position: 2, indicatorId: 12805 },
    ]);
  });
});
