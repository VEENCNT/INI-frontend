import React from 'react';
import { Modal, Button, Spinner } from 'react-bootstrap';
import type { FeedSession } from '../types';

interface FeedRedisPanelProps {
  show: boolean;
  /** Содержимое ленты из Redis (GET /feed/session) */
  session: FeedSession | null;
  loading: boolean;
  error: string | null;
  /** Порядковый номер карточки, которая сейчас показана в ленте */
  currentPosition: number;
  /** Перечитать набор из Redis */
  onRefresh: () => void;
  /** Промотать текущую ленту до конца и получить следующую */
  onSkipBatch: () => void;
  /** Идёт промотка (несколько последовательных запросов) */
  skipping: boolean;
  onClose: () => void;
}

/**
 * Набор 100 карточек текущей ленты из Redis.
 *
 * Бэкенд хранит ленту гостя/пользователя в Redis: ключ `...:cards` — список
 * из 100 indicator_id, `...:state` — номер ленты и текущий курсор. Панель
 * показывает этот набор с порядковыми номерами и позволяет убедиться, что
 * после 100 карточек формируется новая лента.
 */
const FeedRedisPanel: React.FC<FeedRedisPanelProps> = ({
  show,
  session,
  loading,
  error,
  currentPosition,
  onRefresh,
  onSkipBatch,
  skipping,
  onClose,
}) => {
  const ownerLabel = session?.ownerType === 'user' ? 'авторизованный пользователь' : 'гость';

  return (
    <Modal show={show} onHide={onClose} size="lg" scrollable centered animation={false}>
      <Modal.Header closeButton>
        <Modal.Title className="feed-redis-title">Лента в Redis: 100 карточек</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {loading && !session && (
          <div className="text-center py-4">
            <Spinner animation="border" className="loading-spinner" />
          </div>
        )}

        {error && <div className="text-danger small mb-2">{error}</div>}

        {session && (
          <>
            <div className="redis-meta">
              Владелец: <b>{ownerLabel}</b> · лента <b>№{session.batch}</b> · текущая позиция{' '}
              <b>{Math.min(session.cursor + 1, session.total)}</b> из <b>{session.total}</b>
            </div>

            <div className="redis-grid" aria-label="Карточки ленты из Redis">
              {session.cards.map((card) => (
                <div
                  key={card.position}
                  className={`redis-card-chip ${card.position === currentPosition ? 'is-current' : ''}`}
                  title={`Карточка №${card.position}, идентификатор ${card.indicatorId}`}
                >
                  <span className="redis-card-position">{card.position}</span>
                  <span className="redis-card-id">{card.indicatorId}</span>
                </div>
              ))}
            </div>

            <div className="redis-hint">
              Набор хранится в Redis (`biochemical:feed:&lt;владелец&gt;:cards`), порядковые номера
              карточек — это позиции в списке. После просмотра всех {session.total} карточек
              бэкенд формирует новую ленту.
            </div>
          </>
        )}
      </Modal.Body>

      <Modal.Footer className="d-flex flex-column gap-2">
        <Button
          variant="outline-purple"
          className="btn-small w-100"
          onClick={onSkipBatch}
          disabled={loading || skipping || !session}
        >
          {skipping ? 'Промотка до новой ленты…' : `Промотать до новой ленты (${session?.total ?? 100})`}
        </Button>
        <div className="d-flex gap-2 w-100">
          <Button
            variant="outline-purple"
            className="btn-small flex-grow-1"
            onClick={onRefresh}
            disabled={loading || skipping}
          >
            Обновить
          </Button>
          <Button variant="purple" className="btn-small flex-grow-1" onClick={onClose}>
            Закрыть
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default FeedRedisPanel;
