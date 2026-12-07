export interface BiochemicalIndicator {
  indicatorId: number;
  title: string;
  description: string;
  lowerReferenceLimit: number;
  upperReferenceLimit: number;
  imageUrl?: string;
  videoUrl?: string;
  /** Количество лайков (контракт бэкенда) */
  likesCount: number;
  /** Лайк текущего пользователя (контракт бэкенда) */
  isLiked: boolean;
  /** Текущий пользователь — создатель показателя (признак бэкенда) */
  isOwner: boolean;
}

export interface AuthUser {
  userId: number;
  login: string;
}

export interface BiochemicalIndicatorFilter {
  /** Значение содержания вещества в крови — должно попадать в диапазон показателя (indicatorConcentration на бэкенде) */
  indicatorConcentration?: number;
}

/** Параметры запроса страницы плитки: фильтр + пагинация. */
export interface IndicatorsQuery {
  indicatorConcentration?: number;
  page?: number;
  limit?: number;
}

/**
 * Ответ GET /api/biochemical-indicators после перехода бэкенда на пагинацию:
 * вместо массива приходит объект с текущей страницей и общим количеством.
 */
export interface PaginatedIndicators {
  data: BiochemicalIndicator[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Карточка ленты из Redis: показатель + его порядковый номер в текущей ленте. */
export interface FeedCard extends BiochemicalIndicator {
  /** Порядковый номер карточки в текущей ленте (1..feedTotal) */
  feedPosition: number;
  /** Сколько карточек в текущей ленте (100) */
  feedTotal: number;
  /** Номер ленты: после 100 карточек начинается следующая */
  feedBatch: number;
}

/** Одна карточка из набора 100, который хранится в Redis (GET /feed/session). */
export interface FeedSessionCard {
  position: number;
  indicatorId: number;
}

/** Содержимое текущей ленты в Redis (GET /feed/session). */
export interface FeedSession {
  ownerType: 'guest' | 'user';
  batch: number;
  cursor: number;
  total: number;
  cards: FeedSessionCard[];
}

/** Время одного запроса к API показателей (для демонстрации индексов). */
export interface QueryTiming {
  /** Длительность запроса в миллисекундах (округлена до 0,1) */
  durationMs: number;
  /** ISO-время замера */
  at: string;
  page: number;
  limit: number;
  indicatorConcentration: number | null;
  total: number;
}

/** Результат замера из нескольких запросов: медиана, минимум и максимум. */
export interface BenchmarkResult {
  at: string;
  /** Сколько запросов вошло в замер */
  runs: number;
  medianMs: number;
  minMs: number;
  maxMs: number;
  page: number;
  limit: number;
  indicatorConcentration: number | null;
  total: number;
}

/** Черновик показателя (контракт GET /api/biochemical-indicators/draft) */
export interface BiochemicalIndicatorDraft {
  indicatorId: number | null;
  title: string;
  description: string;
  lowerReferenceLimit: number | null;
  upperReferenceLimit: number | null;
  imageUrl?: string;
  videoUrl?: string;
}

/** Шаг 1: создание черновика — POST multipart (только title, image, video) */
export interface DraftMediaForm {
  title: string;
  imageFile?: File;
  videoFile?: File;
}

/** Шаг 2: публикация черновика — PUT (только description и границы) */
export interface DraftPublishForm {
  description: string;
  lowerReferenceLimit: number;
  upperReferenceLimit: number;
}
