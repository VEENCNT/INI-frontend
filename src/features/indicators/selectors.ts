/**
 * Селекторы показателей.
 *
 * Компоненты читают состояние только через них, а не через
 * `state.indicators.<поле>`: благодаря этому форму хранилища можно менять
 * (как в этом рефакторинге), не трогая страницы.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { FeedCard } from '../../types';
import { indicatorsAdapter } from './indicatorsSlice';

const entitySelectors = indicatorsAdapter.getSelectors<RootState>((state) => state.indicators);

/** Все загруженные показатели в порядке плитки (только текущая страница). */
export const selectAllIndicators = entitySelectors.selectAll;

export const selectFilterValue = (state: RootState) => state.indicators.filterValue;

export const selectListLoading = (state: RootState) => state.indicators.listStatus === 'loading';

export const selectListError = (state: RootState) => state.indicators.listError;

export const selectPage = (state: RootState) => state.indicators.page;

export const selectLimit = (state: RootState) => state.indicators.limit;

export const selectTotal = (state: RootState) => state.indicators.total;

export const selectTotalPages = (state: RootState) => state.indicators.totalPages;

/** Время последнего запроса к API (демонстрация эффекта индексов). */
export const selectLastTiming = (state: RootState) => state.indicators.lastTiming;

export const selectBenchmarkHistory = (state: RootState) => state.indicators.benchmarkHistory;

export const selectBenchmarkLoading = (state: RootState) =>
  state.indicators.benchmarkStatus === 'loading';

export const selectBenchmarkError = (state: RootState) => state.indicators.benchmarkError;

/**
 * Текущая карточка ленты: данные общие с плиткой — здесь только выборка
 * по `feedCardId`, поэтому копий одного показателя больше нет.
 */
export const selectFeedCard = createSelector(
  [
    (state: RootState) => state.indicators.entities,
    (state: RootState) => state.indicators.feedCardId,
    (state: RootState) => state.indicators.feedPosition,
    (state: RootState) => state.indicators.feedTotal,
    (state: RootState) => state.indicators.feedBatch,
  ],
  (entities, feedCardId, feedPosition, feedTotal, feedBatch): FeedCard | null => {
    if (feedCardId === null) return null;
    const indicator = entities[feedCardId];
    if (!indicator) return null;
    return { ...indicator, feedPosition, feedTotal, feedBatch };
  },
);

export const selectFeedPosition = (state: RootState) => state.indicators.feedPosition;

export const selectFeedTotal = (state: RootState) => state.indicators.feedTotal;

export const selectFeedBatch = (state: RootState) => state.indicators.feedBatch;

export const selectFeedLoading = (state: RootState) => state.indicators.feedStatus === 'loading';

export const selectFeedError = (state: RootState) => state.indicators.feedError;

/** Набор 100 карточек текущей ленты из Redis. */
export const selectFeedSession = (state: RootState) => state.indicators.feedSession;

export const selectFeedSessionLoading = (state: RootState) =>
  state.indicators.feedSessionStatus === 'loading';

export const selectFeedSessionError = (state: RootState) => state.indicators.feedSessionError;

export const selectDraft = (state: RootState) => state.indicators.draft;

export const selectDraftLoading = (state: RootState) => state.indicators.draftStatus === 'loading';

export const selectDraftError = (state: RootState) => state.indicators.draftError;
