/**
 * Прикладной слой над сгенерированным Swagger-клиентом.
 *
 * Сгенерированный клиент называет методы по operationId контроллера
 * (`biochemicalIndicatorControllerGetBiochemicalIndicatorsList` и т.п.),
 * а его модели лежат в DTO-виде. Здесь собраны короткие имена и преобразование
 * ответов в модели фронтенда, поэтому остальной код не зависит от деталей
 * генератора: при следующей регенерации клиента меняется только этот файл.
 */
import { biochemicalIndicatorApi } from './generated/client';
import {
  toFeedCard,
  toFeedSession,
  toPaginatedIndicators,
} from './dto';
import type {
  FeedCard,
  FeedSession,
  IndicatorsQuery,
  PaginatedIndicators,
} from '../types';

/** Размер страницы по умолчанию — как у бэкенда (DEFAULT_PAGE_SIZE). */
export const DEFAULT_PAGE_SIZE = 20;
/** Ограничение количества на страницу в методе бэкенда (MAX_PAGE_SIZE). */
export const MAX_PAGE_SIZE = 100;
/** Варианты размера страницы для выбора в интерфейсе. */
export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

/** Одна страница плитки: GET /api/biochemical-indicators?page=&limit=&indicatorConcentration= */
export async function fetchIndicatorsPage(
  query: IndicatorsQuery = {},
): Promise<PaginatedIndicators> {
  const response =
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemicalIndicatorsList({
      indicatorConcentration:
        query.indicatorConcentration !== undefined
          ? String(query.indicatorConcentration)
          : undefined,
      page: query.page,
      limit: query.limit,
    });

  return toPaginatedIndicators(response.data);
}

/**
 * Одна карточка ленты из Redis.
 * next=false — текущая карточка (при первом запросе лента формируется),
 * next=true — следующая; после 100-й карточки бэкенд сам формирует новую ленту.
 */
export async function fetchFeedCard(next = false): Promise<FeedCard> {
  const response =
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemcialIndicatorFeed({
      next: next ? 'true' : undefined,
    });

  return toFeedCard(response.data);
}

/** Набор 100 карточек текущей ленты из Redis с порядковыми номерами. */
export async function fetchFeedSessionSnapshot(): Promise<FeedSession> {
  const response =
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemicalIndicatorFeedSession();

  return toFeedSession(response.data);
}
