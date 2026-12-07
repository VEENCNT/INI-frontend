import React, { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  benchmarkIndicators,
  fetchIndicators,
  removeIndicator,
  setFilterValue,
  toggleIndicatorLike,
} from '../features/indicators/indicatorsSlice';
import {
  selectAllIndicators,
  selectBenchmarkError,
  selectBenchmarkHistory,
  selectBenchmarkLoading,
  selectFilterValue,
  selectLastTiming,
  selectLimit,
  selectListError,
  selectListLoading,
  selectPage,
  selectTotal,
  selectTotalPages,
} from '../features/indicators/selectors';
import BiochemicalIndicatorGridCard from '../components/BiochemicalIndicatorGridCard';
import IndicatorFilterCard from '../components/IndicatorFilterCard';
import IndicatorDetailsModal from '../components/IndicatorDetailsModal';
import LoadingOverlay from '../components/LoadingOverlay';
import Pagination from '../components/Pagination';
import QueryTimePanel from '../components/QueryTimePanel';
import { formatMs } from '../utils/format';
import { PAGE_SIZE_OPTIONS } from '../api/indicatorsApi';
import { Button, Form } from 'react-bootstrap';
import type { BiochemicalIndicator } from '../types';

/**
 * Страница «Плитка»: пагинация + фильтрация по концентрации.
 *
 * В БД больше 100 000 показателей, поэтому бэкенд отдаёт страницы
 * { data, total, page, limit, totalPages }. Здесь показаны сами страницы,
 * размер страницы (до 100 — ограничение метода бэкенда), время запроса
 * и замер медианы для демонстрации работы индексов.
 */
const BiochemicalIndicatorGridPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const indicators = useAppSelector(selectAllIndicators);
  const loading = useAppSelector(selectListLoading);
  const error = useAppSelector(selectListError);
  const filterValue = useAppSelector(selectFilterValue);
  const page = useAppSelector(selectPage);
  const limit = useAppSelector(selectLimit);
  const total = useAppSelector(selectTotal);
  const totalPages = useAppSelector(selectTotalPages);
  const lastTiming = useAppSelector(selectLastTiming);
  const benchmarkHistory = useAppSelector(selectBenchmarkHistory);
  const benchmarkLoading = useAppSelector(selectBenchmarkLoading);
  const benchmarkError = useAppSelector(selectBenchmarkError);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const [sliderValue, setSliderValue] = useState<number>(filterValue ?? 5000);
  const [details, setDetails] = useState<BiochemicalIndicator | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Первая страница при открытии. Фильтр в запрос не передаём: он хранится
  // в Redux отдельно и применяется кнопкой «Поиск».
  useEffect(() => {
    dispatch(fetchIndicators({}));
  }, [dispatch]);

  const scrollToTop = () => {
    scrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const loadPage = (nextPage: number, nextLimit: number = limit) => {
    dispatch(
      fetchIndicators({
        page: nextPage,
        limit: nextLimit,
        indicatorConcentration: filterValue ?? undefined,
      }),
    );
    scrollToTop();
  };

  const handleSearch = () => {
    dispatch(setFilterValue(sliderValue));
    // Новый фильтр — всегда с первой страницы, иначе можно попасть
    // на страницу, которой после фильтрации уже не существует.
    dispatch(fetchIndicators({ indicatorConcentration: sliderValue, page: 1, limit }));
    scrollToTop();
  };

  const handleLimitChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    loadPage(1, Number(event.target.value));
  };

  const handleMeasure = () => {
    dispatch(
      benchmarkIndicators({
        page,
        limit,
        indicatorConcentration: filterValue ?? undefined,
      }),
    );
  };

  const handleLike = (id: number) => {
    dispatch(toggleIndicatorLike(id));
  };

  const handleDelete = (id: number) => {
    dispatch(removeIndicator(id));
  };

  return (
    <div
      ref={scrollRef}
      className="grid-container p-3 h-100 overflow-auto pb-5 mb-4 position-relative"
    >
      {loading && <LoadingOverlay />}
      <h1 className="page-title mb-3">Биохимические показатели</h1>

      <IndicatorFilterCard value={sliderValue} onChange={setSliderValue} />

      <Button
        variant="purple"
        className="w-100 search-btn fw-bold mb-3"
        onClick={handleSearch}
        disabled={loading}
      >
        Поиск
      </Button>

      <div className="list-summary d-flex justify-content-between align-items-center gap-2 mb-2">
        <div className="list-summary-text">
          Найдено: <b>{total.toLocaleString('ru-RU')}</b>
          {totalPages > 0 && (
            <>
              {' · '}страница <b>{page}</b> из {totalPages.toLocaleString('ru-RU')}
            </>
          )}
          {filterValue !== null && (
            <div className="list-summary-filter">Фильтр: {filterValue} ед.</div>
          )}
        </div>
        {lastTiming && (
          <span
            className="query-time-badge"
            title={`Последний запрос: страница ${lastTiming.page}, ${lastTiming.limit} на странице`}
          >
            ⏱ {formatMs(lastTiming.durationMs)} мс
          </span>
        )}
      </div>

      {error && <div className="text-danger small mb-2">{error}</div>}

      {!loading && indicators.length === 0 && (
        <div className="grid-empty">
          Ничего не найдено. Попробуйте изменить значение фильтра.
        </div>
      )}

      {/* Адаптивная сетка: 1 колонка на телефоне, 2 на планшете, 3 на десктопе */}
      <div className="indicator-grid">
        {indicators.map((indicator) => (
          <BiochemicalIndicatorGridCard
            key={indicator.indicatorId}
            indicator={indicator}
            isLiked={indicator.isLiked}
            canInteract={isAuthenticated}
            canDelete={isAuthenticated && indicator.isOwner}
            onLike={handleLike}
            onDelete={handleDelete}
            onDetails={() => setDetails(indicator)}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="pagination-row">
          <Pagination
            page={page}
            totalPages={totalPages}
            disabled={loading}
            onChange={(nextPage) => loadPage(nextPage)}
          />
        </div>
      )}

      <div className="page-size-row d-flex align-items-center justify-content-end gap-2 mb-3">
        <span className="small text-muted">Карточек на странице:</span>
        <Form.Select
          size="sm"
          className="page-size-select"
          value={limit}
          onChange={handleLimitChange}
          disabled={loading}
          aria-label="Карточек на странице"
        >
          {PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </Form.Select>
      </div>

      <QueryTimePanel
        timing={lastTiming}
        history={benchmarkHistory}
        loading={benchmarkLoading}
        error={benchmarkError}
        onMeasure={handleMeasure}
      />

      <IndicatorDetailsModal
        show={details !== null}
        indicator={details}
        canInteract={isAuthenticated}
        onLike={handleLike}
        onClose={() => setDetails(null)}
      />
    </div>
  );
};

export default BiochemicalIndicatorGridPage;
