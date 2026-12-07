import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  fetchFeedFirst,
  fetchFeedIndicator,
  fetchFeedNext,
  setFeedIndex,
  toggleIndicatorLike,
} from '../features/indicators/indicatorsSlice';
import {
  selectFeedIndex,
  selectFeedItems,
  selectFeedLoading,
} from '../features/indicators/selectors';
import BiochemicalIndicatorFeedCard from '../components/BiochemicalIndicatorFeedCard';
import LoadingOverlay from '../components/LoadingOverlay';

const BiochemicalIndicatorFeedPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const feedItems = useAppSelector(selectFeedItems);
  const feedIndex = useAppSelector(selectFeedIndex);
  const feedLoading = useAppSelector(selectFeedLoading);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  // id показателя, чьё медиа уже готово к показу; при переключении сбрасывается
  const [mediaReadyId, setMediaReadyId] = useState<number | null>(null);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const targetFetchRef = useRef<number | null>(null);

  // Лента загружается своим эндпоинтом и не зависит от фильтра страницы «Плитка»
  useEffect(() => {
    if (feedItems.length === 0 && !searchParams.get('indicatorId')) {
      dispatch(fetchFeedFirst());
    }
  }, [dispatch, feedItems.length, searchParams]);

  // Позиционирование по ?indicatorId= (переход «Подробнее» из плитки)
  const indicatorIdParam = searchParams.get('indicatorId');
  const requestedId = indicatorIdParam ? Number(indicatorIdParam) : null;

  useEffect(() => {
    if (requestedId === null || Number.isNaN(requestedId)) return;

    const foundIndex = feedItems.findIndex((item) => item.indicatorId === requestedId);
    if (foundIndex !== -1) {
      if (feedIndex !== foundIndex) {
        dispatch(setFeedIndex(foundIndex));
      }
      // Параметр больше не нужен: иначе «Следующий» будет возвращать к выбранному.
      navigate(location.pathname, { replace: true });
      return;
    }

    if (targetFetchRef.current === requestedId) return;
    targetFetchRef.current = requestedId;
    dispatch(fetchFeedIndicator(requestedId))
      .unwrap()
      .catch(() => {
        // Если показатель не загрузился, возвращаемся к обычной ленте.
        if (feedItems.length === 0) {
          dispatch(fetchFeedFirst());
        }
        navigate(location.pathname, { replace: true });
      });
  }, [requestedId, feedItems, feedIndex, dispatch, navigate, location.pathname]);

  let currentIndex = feedIndex;
  if (indicatorIdParam) {
    const foundIndex = feedItems.findIndex(
      (indicator) => indicator.indicatorId === Number(indicatorIdParam),
    );
    if (foundIndex !== -1) {
      currentIndex = foundIndex;
    }
  }

  const currentIndicator = feedItems[currentIndex] || feedItems[0];
  const isMediaReady = Boolean(currentIndicator) && mediaReadyId === currentIndicator.indicatorId;

  const handleLike = (id: number) => {
    dispatch(toggleIndicatorLike(id));
  };

  const toggleExpand = (id: number) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleNext = () => {
    if (!currentIndicator) return;
    dispatch(fetchFeedNext(currentIndicator.indicatorId));
  };

  if (!currentIndicator) {
    return (
      <div className="p-3 text-center position-relative h-100">
        {feedLoading ? <LoadingOverlay /> : 'Показатели не найдены'}
      </div>
    );
  }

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
