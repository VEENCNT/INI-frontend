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
import { indicatorsAdapter } from './indicatorsSlice';

const entitySelectors = indicatorsAdapter.getSelectors<RootState>((state) => state.indicators);

/** Все загруженные показатели в порядке плитки. */
export const selectAllIndicators = entitySelectors.selectAll;

export const selectFilterValue = (state: RootState) => state.indicators.filterValue;

export const selectListLoading = (state: RootState) => state.indicators.listStatus === 'loading';

export const selectFeedIndex = (state: RootState) => state.indicators.feedIndex;

export const selectFeedLoading = (state: RootState) => state.indicators.feedStatus === 'loading';

/**
 * Показатели ленты в порядке ленты. Данные общие с плиткой — здесь только
 * выборка по `feedIds`, поэтому копий одного показателя больше нет.
 */
export const selectFeedItems = createSelector(
  [(state: RootState) => state.indicators.entities, (state: RootState) => state.indicators.feedIds],
  (entities, feedIds) =>
    feedIds
      .map((indicatorId) => entities[indicatorId])
      .filter((indicator): indicator is BiochemicalIndicator => Boolean(indicator)),
);

export const selectDraft = (state: RootState) => state.indicators.draft;

export const selectDraftLoading = (state: RootState) => state.indicators.draftStatus === 'loading';

export const selectDraftError = (state: RootState) => state.indicators.draftError;
