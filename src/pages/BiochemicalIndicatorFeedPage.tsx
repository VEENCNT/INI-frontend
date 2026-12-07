import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  fetchFeedFirst,
  fetchFeedNext,
  toggleIndicatorLike,
} from '../features/indicators/indicatorsSlice';
import {
  selectFeedCard,
  selectFeedError,
  selectFeedLoading,
} from '../features/indicators/selectors';
import BiochemicalIndicatorFeedCard from '../components/BiochemicalIndicatorFeedCard';
import LoadingOverlay from '../components/LoadingOverlay';

/**
 * Страница «Лента».
 *
 * Карточки приходят из Redis-ленты бэкенда: для гостя набор из 100 случайных
 * неповторяющихся карточек формируется при первом обращении (то есть при
 * загрузке приложения), после просмотра 100 карточек бэкенд формирует новую.
 *
 * Если в URL есть `?indicatorId=`, показывается выбранный в плитке показатель
 * (данные уже лежат в общем хранилище), а «Дальше» возвращает к обычной ленте.
 */
const BiochemicalIndicatorFeedPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const card = useAppSelector(selectFeedCard);
  const feedLoading = useAppSelector(selectFeedLoading);
  const feedError = useAppSelector(selectFeedError);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  // id показателя, чьё медиа уже готово к показу; при переключении сбрасывается
  const [mediaReadyId, setMediaReadyId] = useState<number | null>(null);

  const indicatorIdParam = searchParams.get('indicatorId');
  const requestedId = indicatorIdParam !== null ? Number(indicatorIdParam) : null;
  // Показатель из плитки берём из общего хранилища — отдельного запроса не нужно.
  const requestedIndicator = useAppSelector((state) =>
    requestedId !== null && !Number.isNaN(requestedId)
      ? state.indicators.entities[requestedId]
      : undefined,
  );

  const currentIndicator = requestedIndicator ?? card;

  // Если в ссылке ?indicatorId=, но показатель не загружен в хранилище
  // (например, страницу открыли после перезагрузки) — показываем обычную ленту.
  useEffect(() => {
    if (requestedId === null || Number.isNaN(requestedId)) return;
    if (requestedIndicator) return;
    if (feedLoading) return;
    navigate(location.pathname, { replace: true });
  }, [requestedId, requestedIndicator, feedLoading, navigate, location.pathname]);

  // Если карточки нет (например, её удалили), а ошибки не было — загружаем ленту.
  useEffect(() => {
    if (!currentIndicator && !feedLoading && !feedError) {
      dispatch(fetchFeedFirst());
    }
  }, [dispatch, currentIndicator, feedLoading, feedError]);

  const handleLike = (id: number) => {
    dispatch(toggleIndicatorLike(id));
  };

  const toggleExpand = (id: number) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleNext = () => {
    if (requestedId !== null) {
      // Дальше листаем уже обычную ленту из Redis.
      navigate(location.pathname, { replace: true });
    }
    dispatch(fetchFeedNext());
  };

  if (!currentIndicator) {
    return (
      <div className="p-3 text-center position-relative h-100">
        {feedLoading ? (
          <LoadingOverlay />
        ) : (
          <>
            <div className="mt-4">{feedError ?? 'Показатели не найдены'}</div>
            <button type="button" className="btn btn-small btn-purple mt-3" onClick={() => dispatch(fetchFeedFirst())}>
              Повторить
            </button>
          </>
        )}
      </div>
    );
  }

  const isMediaReady = mediaReadyId === currentIndicator.indicatorId;

  return (
    <div className="feed-container" style={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
      {(feedLoading || !isMediaReady) && <LoadingOverlay />}

      <BiochemicalIndicatorFeedCard
        key={currentIndicator.indicatorId}
        indicator={currentIndicator}
        isExpanded={expandedId === currentIndicator.indicatorId}
        isLiked={currentIndicator.isLiked}
        canInteract={isAuthenticated}
        onLike={handleLike}
        onToggleExpand={toggleExpand}
        onNext={handleNext}
        onMediaReady={() => setMediaReadyId(currentIndicator.indicatorId)}
      />
    </div>
  );
};

export default BiochemicalIndicatorFeedPage;
