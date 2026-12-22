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
import { toIndicator } from './dto';
import type { BiochemicalIndicatorResponseDto } from './generated/biochemicalIndicatorApi';
import type { BiochemicalIndicator, IndicatorsQuery } from '../types';

/** Размер страницы по умолчанию — как у бэкенда (DEFAULT_PAGE_SIZE). */
export const DEFAULT_PAGE_SIZE = 20;
/** Ограничение количества на страницу в методе бэкенда (MAX_PAGE_SIZE). */
export const MAX_PAGE_SIZE = 100;
/** Варианты размера страницы для выбора в интерфейсе. */
export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

/**
 * Одна страница плитки. Бэкенд возвращает просто массив карточек — без
 * обёртки и метаданных пагинации, поэтому страница и limit остаются
 * параметрами запроса.
 */
export async function fetchIndicatorsPage(
  query: IndicatorsQuery = {},
): Promise<BiochemicalIndicator[]> {
  const response =
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemicalIndicatorsList({
      indicatorConcentration:
        query.indicatorConcentration !== undefined
          ? String(query.indicatorConcentration)
          : undefined,
      page: query.page,
      limit: query.limit,
    });

  // Сгенерированный клиент ещё описывает старый ответ-обёртку, поэтому
  // приводим фактический массив карточек к DTO-типу.
  const cards = response.data as unknown as BiochemicalIndicatorResponseDto[];
  return (Array.isArray(cards) ? cards : []).map(toIndicator);
}

/**
 * Одна карточка ленты из Redis.
 * next=false — текущая карточка (при первом запросе лента формируется),
 * next=true — следующая; после 100-й карточки бэкенд сам формирует новую ленту.
 */
let firstFeedRequest: Promise<BiochemicalIndicator> | null = null;

async function requestFeedCard(next: boolean): Promise<BiochemicalIndicator> {
  const response =
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemcialIndicatorFeed({
      next: next ? 'true' : undefined,
    });

  return toIndicator(response.data);
}

export function fetchFeedCard(next = false): Promise<BiochemicalIndicator> {
  if (next) {
    return requestFeedCard(true);
  }

  // Первую карточку ленты запрашивают и App, и страница «Лента». Без общего
  // промиса запросы уходят параллельно без cookie connect.sid, и бэкенд
  // создаёт под каждый из них отдельную гостевую сессию в Redis.
  if (!firstFeedRequest) {
    firstFeedRequest = requestFeedCard(false).finally(() => {
      firstFeedRequest = null;
    });
  }
  return firstFeedRequest;
}
