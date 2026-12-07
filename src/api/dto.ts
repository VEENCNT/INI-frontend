import type {
  BiochemicalIndicatorFeedResponseDto,
  BiochemicalIndicatorResponseDto,
  FeedSessionResponseDto,
  PaginatedBiochemicalIndicatorResponseDto,
} from './generated/biochemicalIndicatorApi';
import type {
  BiochemicalIndicator,
  BiochemicalIndicatorDraft,
  FeedCard,
  FeedSession,
  PaginatedIndicators,
} from '../types';

/** DTO сгенерированного клиента -> модель фронтенда */
export function toIndicator(dto: BiochemicalIndicatorResponseDto): BiochemicalIndicator {
  return {
    indicatorId: Number(dto.indicatorId ?? 0),
    title: dto.title,
    description: dto.description,
    lowerReferenceLimit: dto.lowerReferenceLimit,
    upperReferenceLimit: dto.upperReferenceLimit,
    imageUrl: dto.imageUrl || undefined,
    videoUrl: dto.videoUrl || undefined,
    likesCount: dto.likesCount ?? 0,
    isLiked: Boolean(dto.isLiked),
    isOwner: Boolean(dto.isOwner),
  };
}

/** DTO пагинированного списка -> модель фронтенда. */
export function toPaginatedIndicators(
  dto: PaginatedBiochemicalIndicatorResponseDto,
): PaginatedIndicators {
  return {
    data: (dto.data ?? []).map(toIndicator),
    total: Number(dto.total ?? 0),
    page: Number(dto.page ?? 1),
    limit: Number(dto.limit ?? 0),
    totalPages: Number(dto.totalPages ?? 0),
  };
}

/** DTO карточки ленты из Redis -> модель фронтенда (с порядковым номером). */
export function toFeedCard(dto: BiochemicalIndicatorFeedResponseDto): FeedCard {
  return {
    ...toIndicator(dto),
    feedPosition: Number(dto.feedPosition ?? 0),
    feedTotal: Number(dto.feedTotal ?? 0),
    feedBatch: Number(dto.feedBatch ?? 0),
  };
}

/** DTO набора 100 карточек ленты из Redis -> модель фронтенда. */
export function toFeedSession(dto: FeedSessionResponseDto): FeedSession {
  return {
    ownerType: dto.ownerType,
    batch: Number(dto.batch ?? 0),
    cursor: Number(dto.cursor ?? 0),
    total: Number(dto.total ?? 0),
    cards: (dto.cards ?? []).map((card) => ({
      position: Number(card.position ?? 0),
      indicatorId: Number(card.indicatorId ?? 0),
    })),
  };
}

/** DTO сгенерированного клиента -> черновик (null при отсутствии черновика) */
export function toDraft(dto: BiochemicalIndicatorResponseDto): BiochemicalIndicatorDraft {
  return {
    indicatorId: dto.indicatorId != null ? Number(dto.indicatorId) : null,
    title: dto.title ?? '',
    description: dto.description ?? '',
    lowerReferenceLimit: dto.lowerReferenceLimit ?? null,
    upperReferenceLimit: dto.upperReferenceLimit ?? null,
    imageUrl: dto.imageUrl || undefined,
    videoUrl: dto.videoUrl || undefined,
  };
}
