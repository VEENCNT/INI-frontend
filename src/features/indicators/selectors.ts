/**
 * Селекторы показателей.
 *
 * Компоненты читают состояние только через них, а не через
 * `state.indicators.<поле>`: благодаря этому форму хранилища можно менять
 * (как в этом рефакторинге), не трогая страницы.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { BiochemicalIndicator } from '../../types';

/**
 * Показатели именно текущей страницы плитки.
 *
 * Нельзя брать adapter.selectAll: карточка ленты тоже кладётся в общий
 * кэш entities и попадала бы в плитку. Порядок страницы хранится в `ids`.
 */
export const selectPageIndicators = createSelector(
  [
    (state: RootState) => state.indicators.entities,
    (state: RootState) => state.indicators.pageIds,
  ],
  (entities, ids): BiochemicalIndicator[] =>
    ids
      .map((indicatorId) => entities[indicatorId])
      .filter((indicator): indicator is BiochemicalIndicator => Boolean(indicator)),
);

export const selectFilterValue = (state: RootState) => state.indicators.filterValue;

export const selectListLoading = (state: RootState) => state.indicators.listStatus === 'loading';

export const selectListError = (state: RootState) => state.indicators.listError;

export const selectPage = (state: RootState) => state.indicators.page;

export const selectLimit = (state: RootState) => state.indicators.limit;

export const selectHasNext = (state: RootState) => state.indicators.hasNext;

/** Время последнего запроса к API (демонстрация эффекта индексов). */
export const selectLastTiming = (state: RootState) => state.indicators.lastTiming;

/**
 * Текущая карточка ленты: данные общие с плиткой — здесь только выборка
 * по `feedCardId`, поэтому копий одного показателя больше нет.
 */
export const selectFeedCard = (state: RootState) => {
  const feedCardId = state.indicators.feedCardId;
  return feedCardId === null ? null : state.indicators.entities[feedCardId] ?? null;
};

export const selectFeedLoading = (state: RootState) => state.indicators.feedStatus === 'loading';

export const selectFeedError = (state: RootState) => state.indicators.feedError;

export const selectDraft = (state: RootState) => state.indicators.draft;

export const selectDraftLoading = (state: RootState) => state.indicators.draftStatus === 'loading';

export const selectDraftError = (state: RootState) => state.indicators.draftError;
