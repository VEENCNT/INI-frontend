import React, { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  fetchFeedFirst,
  fetchFeedNext,
  fetchFeedSession,
  skipFeedToNextBatch,
  toggleIndicatorLike,
} from '../features/indicators/indicatorsSlice';
import {
  selectFeedBatch,
  selectFeedCard,
  selectFeedError,
  selectFeedLoading,
  selectFeedPosition,
  selectFeedSession,
  selectFeedSessionError,
  selectFeedSessionLoading,
  selectFeedTotal,
} from '../features/indicators/selectors';
import BiochemicalIndicatorFeedCard from '../components/BiochemicalIndicatorFeedCard';
import FeedRedisPanel from '../components/FeedRedisPanel';
import LoadingOverlay from '../components/LoadingOverlay';

/**
 * Страница «Лента».
 *
 * Карточки приходят из Redis-ленты бэкенда: для гостя набор из 100 случайных
 * неповторяющихся карточек формируется при первом обращении (то есть при
 * загрузке приложения), у каждой карточки есть порядковый номер. После
 * просмотра 100 карточек бэкенд формирует новую ленту.
 */
const BiochemicalIndicatorFeedPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const card = useAppSelector(selectFeedCard);
  const position = useAppSelector(selectFeedPosition);
  const total = useAppSelector(selectFeedTotal);
  const batch = useAppSelector(selectFeedBatch);
  const feedLoading = useAppSelector(selectFeedLoading);
  const feedError = useAppSelector(selectFeedError);
  const session = useAppSelector(selectFeedSession);
  const sessionLoading = useAppSelector(selectFeedSessionLoading);
  const sessionError = useAppSelector(selectFeedSessionError);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  // id показателя, чьё медиа уже готово к показу; при переключении сбрасывается
  const [mediaReadyId, setMediaReadyId] = useState<number | null>(null);
  const [showRedisPanel, setShowRedisPanel] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);

  // Если карточки нет (например, её удалили), а ошибки не было — загружаем ленту.
  useEffect(() => {
    if (!card && !feedLoading && !feedError) {
      dispatch(fetchFeedFirst());
    }
  }, [dispatch, card, feedLoading, feedError]);

  // После просмотра 100-й карточки бэкенд отдаёт первую карточку новой ленты.
  const previousBatchRef = useRef(batch);
  useEffect(() => {
    if (previousBatchRef.current !== 0 && batch > previousBatchRef.current) {
      setBatchNotice(`Сформирована новая лента №${batch}`);
      const timer = setTimeout(() => setBatchNotice(null), 5000);
      previousBatchRef.current = batch;
      return () => clearTimeout(timer);
    }
    previousBatchRef.current = batch;
  }, [batch]);

  const openRedisPanel = () => {
    setShowRedisPanel(true);
    dispatch(fetchFeedSession());
  };

  const handleSkipBatch = async () => {
    setSkipping(true);
    try {
      await dispatch(skipFeedToNextBatch()).unwrap();
      dispatch(fetchFeedSession());
    } catch {
      // Ошибка уже записана в состояние (feedError), панель покажет её.
    } finally {
      setSkipping(false);
    }
  };

  const handleLike = (id: number) => {
    dispatch(toggleIndicatorLike(id));
  };

  const toggleExpand = (id: number) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleNext = () => {
    dispatch(fetchFeedNext());
  };

  if (!card) {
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

  const isMediaReady = mediaReadyId === card.indicatorId;
  const progressPercent = total > 0 ? Math.round((position / total) * 100) : 0;

  return (
    <div className="feed-container" style={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
      {(feedLoading || !isMediaReady) && <LoadingOverlay />}

      <div className="feed-progress" aria-hidden="true">
        <div className="feed-progress-bar" style={{ width: `${progressPercent}%` }} />
      </div>

      <div className="feed-topbar">
        <div className="feed-batch-badge" title="Текущая лента и порядковый номер карточки">
          Лента №{batch} · № {position} / {total}
        </div>
        <button type="button" className="feed-redis-btn" onClick={openRedisPanel}>
          Redis · {total} карточек
        </button>
      </div>

      {batchNotice && <div className="feed-notice">{batchNotice}</div>}

      <BiochemicalIndicatorFeedCard
        key={card.indicatorId}
        indicator={card}
        isExpanded={expandedId === card.indicatorId}
        isLiked={card.isLiked}
        canInteract={isAuthenticated}
        onLike={handleLike}
        onToggleExpand={toggleExpand}
        onNext={handleNext}
        onMediaReady={() => setMediaReadyId(card.indicatorId)}
      />

      <FeedRedisPanel
        show={showRedisPanel}
        session={session}
        loading={sessionLoading}
        error={sessionError}
        currentPosition={position}
        onRefresh={() => dispatch(fetchFeedSession())}
        onSkipBatch={handleSkipBatch}
        skipping={skipping}
        onClose={() => setShowRedisPanel(false)}
      />
    </div>
  );
};

export default BiochemicalIndicatorFeedPage;
