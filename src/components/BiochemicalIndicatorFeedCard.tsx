import React, { useState } from 'react';
import type { BiochemicalIndicator } from '../types';
import { resolveMediaUrl } from '../utils/media';
import { assetUrl } from '../utils/asset';

interface BiochemicalIndicatorFeedCardProps {
  indicator: BiochemicalIndicator;
  isExpanded: boolean;
  isLiked: boolean;
  /** Лайк доступен только авторизованному пользователю */
  canInteract: boolean;
  onLike: (id: number) => void;
  onToggleExpand: (id: number) => void;
  onNext: () => void;
  /** Вызывается, когда видео или изображение готово к показу */
  onMediaReady?: () => void;
}

const BiochemicalIndicatorFeedCard: React.FC<BiochemicalIndicatorFeedCardProps> = ({
  indicator,
  isExpanded,
  isLiked,
  canInteract,
  onLike,
  onToggleExpand,
  onNext,
  onMediaReady,
}) => {
  const likesCount = indicator.likesCount;
  const videoUrl = resolveMediaUrl(indicator.videoUrl);
  const imageUrl = resolveMediaUrl(indicator.imageUrl);
  // Если видео не загрузилось (например, офлайн), показываем изображение.
  const [failedVideoUrl, setFailedVideoUrl] = useState<string | null>(null);
  const shouldShowVideo = Boolean(videoUrl) && failedVideoUrl !== videoUrl;
  const handleMediaReady = () => onMediaReady?.();
  const handleVideoPlaying = () => {
    // Скрываем оверлей только после отрисовки первого кадра, а не в момент события.
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(handleMediaReady));
    } else {
      handleMediaReady();
    }
  };
  const handleVideoError = () => {
    if (imageUrl) {
      setFailedVideoUrl(videoUrl ?? null);
    } else {
      // Нет даже fallback-изображения — не держим оверлей загрузки вечно.
      handleMediaReady();
    }
  };

  return (
    <div className="feed-slide">
      {shouldShowVideo ? (
        <video
          className="feed-bg"
          src={videoUrl}
          preload="auto"
          autoPlay
          loop
          muted
          playsInline
          onPlaying={handleVideoPlaying}
          onError={handleVideoError}
        />
      ) : imageUrl ? (
        <img
          className="feed-bg"
          src={imageUrl}
          alt={indicator.title}
          onLoad={handleMediaReady}
          onError={handleMediaReady}
        />
      ) : (
        <video
          className="feed-bg"
          src={assetUrl('videos/albumin.mp4')}
          preload="auto"
          autoPlay
          loop
          muted
          playsInline
          onPlaying={handleVideoPlaying}
          onError={handleMediaReady}
        />
      )}

      <div className="overlay-gradient"></div>

      <div className="feed-info">
        <h2 className="feed-title">{indicator.title}</h2>
        <p className={`feed-desc ${isExpanded ? 'expanded' : ''}`}>
          {indicator.description}
        </p>
        <button className="expand-btn" onClick={() => onToggleExpand(indicator.indicatorId)}>
          {isExpanded ? 'Свернуть' : 'Еще'}
        </button>
      </div>

      <div className="actions-column">
        <div className="action-item">
          <div className="action-btn"><span className="action-btn-text text-black">Макс.</span></div>
          <span className="action-text">{indicator.upperReferenceLimit} ед.</span>
        </div>
        <div className="action-item">
          <div className="action-btn"><span className="action-btn-text text-black">Мин.</span></div>
          <span className="action-text">{indicator.lowerReferenceLimit} ед.</span>
        </div>
        {canInteract && (
          <div className="action-item">
            <div className="action-btn" onClick={() => onLike(indicator.indicatorId)} style={{ cursor: 'pointer' }}>
              <img
                src={isLiked ? assetUrl('images/heart_colored.svg') : assetUrl('images/heart.svg')}
                alt="Сердце" width="24"
              />
            </div>
            <span className="action-text">{likesCount}</span>
          </div>
        )}

        <div className="action-item">
          <div className="action-btn" onClick={onNext} style={{ cursor: 'pointer' }}>
            <img src={assetUrl('images/next.svg')} alt="Следующий" width="24" />
          </div>
          <span className="action-text">Дальше</span>
        </div>
      </div>
    </div>
  );
};

export default BiochemicalIndicatorFeedCard;
