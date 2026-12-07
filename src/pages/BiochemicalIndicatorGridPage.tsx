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
import LoadingOverlay from '../components/LoadingOverlay';
import { Card, Button, Form } from 'react-bootstrap';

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

      <Card className="search-card mb-3 shadow-none">
        <Card.Body className="p-3">
          <div className="search-title mb-3 text-purple">Количество вещества в крови, ед.</div>
          <div className="slider-container">
            <span className="slider-label">0</span>
            <Form.Range
              min={0} max={5000} step={1} value={sliderValue}
              onChange={(e) => setSliderValue(Number(e.target.value))}
              className="custom-slider"
            />
            <span className="slider-label">5000</span>
          </div>
          <div className="slider-value text-center text-purple fw-bold mt-3 mb-0">Выбрано: {sliderValue} ед.</div>
        </Card.Body>
      </Card>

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
