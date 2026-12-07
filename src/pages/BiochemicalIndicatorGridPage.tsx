import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  fetchIndicators,
  removeIndicator,
  setFilterValue,
  toggleIndicatorLike,
} from '../features/indicators/indicatorsSlice';
import {
  selectFilterValue,
  selectHasNext,
  selectLastTiming,
  selectLimit,
  selectListError,
  selectListLoading,
  selectPage,
  selectPageIndicators,
} from '../features/indicators/selectors';
import BiochemicalIndicatorGridCard from '../components/BiochemicalIndicatorGridCard';
import IndicatorFilterCard from '../components/IndicatorFilterCard';
import LoadingOverlay from '../components/LoadingOverlay';
import Pagination from '../components/Pagination';
import { PAGE_SIZE_OPTIONS } from '../api/indicatorsApi';
import { formatMs } from '../utils/format';
import { ROUTES } from '../routes';
import { Button, Form } from 'react-bootstrap';

/**
 * Страница «Плитка»: пагинация + фильтрация по концентрации.
 *
 * Фронтенд использует из ответа списка только массив `data`; номер страницы
 * и размер страницы задаются в запросе, а наличие следующей страницы
 * определяется по длине полученной страницы.
 */
const BiochemicalIndicatorGridPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const indicators = useAppSelector(selectPageIndicators);
  const loading = useAppSelector(selectListLoading);
  const error = useAppSelector(selectListError);
  const filterValue = useAppSelector(selectFilterValue);
  const page = useAppSelector(selectPage);
  const limit = useAppSelector(selectLimit);
  const hasNext = useAppSelector(selectHasNext);
  const lastTiming = useAppSelector(selectLastTiming);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const [sliderValue, setSliderValue] = useState<number>(filterValue ?? 5000);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Фильтр и страница живут в Redux, поэтому при возврате на «Плитку»
  // запрашиваем именно их, а не сбрасываем список на первую страницу без фильтра.
  const initialQueryRef = useRef({
    indicatorConcentration: filterValue ?? undefined,
    page,
    limit,
  });

  useEffect(() => {
    dispatch(fetchIndicators(initialQueryRef.current));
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

  const handleLike = (id: number) => {
    dispatch(toggleIndicatorLike(id));
  };

  const handleDelete = (id: number) => {
    dispatch(removeIndicator(id));
  };

  // «Подробнее» открывает выбранный показатель на странице «Лента».
  const handleDetails = (indicatorId: number) => {
    navigate(`${ROUTES.feed}?indicatorId=${indicatorId}`);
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
          Найдено на странице: <b>{indicators.length}</b>
          {' · '}страница <b>{page}</b>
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
            onDetails={handleDetails}
          />
        ))}
      </div>

      <div className="pagination-row">
        <Pagination
          page={page}
          hasPrevious={page > 1}
          hasNext={hasNext}
          disabled={loading}
          onChange={(nextPage) => loadPage(nextPage)}
        />
      </div>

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
    </div>
  );
};

export default BiochemicalIndicatorGridPage;
