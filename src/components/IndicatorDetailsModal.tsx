import React from 'react';
import { Modal, Button } from 'react-bootstrap';
import type { BiochemicalIndicator } from '../types';
import { resolveMediaUrl } from '../utils/media';
import { assetUrl } from '../utils/asset';

interface IndicatorDetailsModalProps {
  show: boolean;
  indicator: BiochemicalIndicator | null;
  canInteract: boolean;
  onLike: (id: number) => void;
  onClose: () => void;
}

/**
 * Полноэкранный просмотр карточки из плитки.
 *
 * Раньше «Подробнее» открывало карточку в ленте по `?indicatorId=`, но лента
 * теперь формируется в Redis из 100 случайных карточек и не умеет прыгать
 * к произвольному показателю, поэтому детали показываются поверх плитки.
 */
const IndicatorDetailsModal: React.FC<IndicatorDetailsModalProps> = ({
  show,
  indicator,
  canInteract,
  onLike,
  onClose,
}) => {
  if (!indicator) return null;

  const videoUrl = resolveMediaUrl(indicator.videoUrl);
  const imageUrl = resolveMediaUrl(indicator.imageUrl);

  return (
    <Modal show={show} onHide={onClose} centered animation={false} contentClassName="details-modal-content">
      <Modal.Body className="p-0">
        <div className="details-media">
          {videoUrl ? (
            <video
              key={videoUrl}
              className="details-media-item"
              src={videoUrl}
              autoPlay
              loop
              muted
              playsInline
            />
          ) : (
            <img
              className="details-media-item"
              src={imageUrl || assetUrl('images/albumin.webp')}
              alt={indicator.title}
            />
          )}
        </div>

        <div className="p-3">
          <h2 className="details-title">{indicator.title}</h2>
          <p className="details-description">{indicator.description}</p>
          <div className="card-range">
            Показания: {indicator.lowerReferenceLimit}-{indicator.upperReferenceLimit} ед.
          </div>

          <div className="d-flex align-items-center gap-2 mt-3">
            {canInteract && (
              <Button
                className={`like-pill ${indicator.isLiked ? 'is-liked' : ''}`}
                onClick={() => onLike(indicator.indicatorId)}
              >
                <img
                  src={
                    indicator.isLiked
                      ? assetUrl('images/heart_colored.svg')
                      : assetUrl('images/heart.svg')
                  }
                  alt="Лайк"
                  className="like-icon"
                />
                <span className="like-count">{indicator.likesCount}</span>
              </Button>
            )}
            <Button variant="purple" className="btn-small flex-grow-1" onClick={onClose}>
              Закрыть
            </Button>
          </div>
        </div>
      </Modal.Body>
    </Modal>
  );
};

export default IndicatorDetailsModal;
