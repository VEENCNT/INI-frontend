import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  fetchIndicators,
  removeIndicator,
  setFilterValue,
  toggleIndicatorLike,
} from '../features/indicators/indicatorsSlice';
import {
  selectAllIndicators,
  selectFilterValue,
  selectListLoading,
} from '../features/indicators/selectors';
import BiochemicalIndicatorGridCard from '../components/BiochemicalIndicatorGridCard';
import IndicatorFilterCard from '../components/IndicatorFilterCard';
import LoadingOverlay from '../components/LoadingOverlay';
import { Button } from 'react-bootstrap';

const BiochemicalIndicatorGridPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const indicators = useAppSelector(selectAllIndicators);
  const loading = useAppSelector(selectListLoading);
  const filterValue = useAppSelector(selectFilterValue);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const [sliderValue, setSliderValue] = useState<number>(filterValue ?? 5000);

  useEffect(() => {
    dispatch(fetchIndicators({ indicatorConcentration: filterValue ?? undefined }));
  }, [dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = () => {
    dispatch(setFilterValue(sliderValue));
    // Фильтр добавляется в запрос к бэкенду (?indicatorConcentration=)
    dispatch(fetchIndicators({ indicatorConcentration: sliderValue }));
  };

  return (
    <div className="grid-container p-3 h-100 overflow-auto pb-5 mb-4 position-relative">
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

      {/* Адаптивная сетка: 1 колонка на телефоне, 2 на планшете, 3 на десктопе */}
      <div className="indicator-grid">
        {indicators.map((indicator) => (
          <BiochemicalIndicatorGridCard
            key={indicator.indicatorId}
            indicator={indicator}
            isLiked={indicator.isLiked}
            canInteract={isAuthenticated}
            canDelete={isAuthenticated && indicator.isOwner}
            onLike={(id) => dispatch(toggleIndicatorLike(id))}
            onDelete={(id) => dispatch(removeIndicator(id))}
          />
        ))}
      </div>
    </div>
  );
};

export default BiochemicalIndicatorGridPage;
