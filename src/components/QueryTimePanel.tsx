import React from 'react';
import { Card, Button } from 'react-bootstrap';
import type { BenchmarkResult, QueryTiming } from '../types';
import { formatMs } from '../utils/format';

interface QueryTimePanelProps {
  /** Время последнего реального запроса плитки */
  timing: QueryTiming | null;
  /** История замеров (новые сверху) */
  history: BenchmarkResult[];
  loading: boolean;
  error: string | null;
  onMeasure: () => void;
}

function formatClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('ru-RU', { hour12: false });
}

function describeQuery(run: {
  page: number;
  limit: number;
  indicatorConcentration: number | null;
}): string {
  const parts = [`стр. ${run.page}`, `${run.limit} на странице`];
  if (run.indicatorConcentration !== null) {
    parts.push(`фильтр ${run.indicatorConcentration} ед.`);
  }
  return parts.join(' · ');
}

/**
 * Панель замера времени запроса к БД.
 *
 * Показывает время последнего запроса и медиану из 7 запросов. Сравнение
 * «с индексом / без индекса» получается в два шага: на бэкенде
 * `npm run indexes:drop`, затем снова «Замерить»; в истории остаются
 * оба замера с разницей.
 */
const QueryTimePanel: React.FC<QueryTimePanelProps> = ({
  timing,
  history,
  loading,
  error,
  onMeasure,
}) => {
  const latest = history[0] ?? null;

  return (
    <Card className="benchmark-card mb-3 shadow-none" data-testid="query-time-panel">
      <Card.Body className="p-3">
        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
          <div>
            <div className="benchmark-title">Время запроса к БД</div>
            <div className="benchmark-sub">Замер: 7 запросов, медиана</div>
          </div>
          <Button
            variant="purple"
            className="btn-small px-3"
            onClick={onMeasure}
            disabled={loading}
          >
            {loading ? 'Замер…' : 'Замерить'}
          </Button>
        </div>

        {timing ? (
          <div className="benchmark-line">
            Последний запрос: <b>{formatMs(timing.durationMs)} мс</b>
            <span className="benchmark-muted"> ({describeQuery(timing)})</span>
          </div>
        ) : (
          <div className="benchmark-muted">Запросов к серверу ещё не было</div>
        )}

        {latest && (
          <div className="benchmark-line">
            Медиана: <b>{formatMs(latest.medianMs)} мс</b>
            <span className="benchmark-muted">
              {' '}
              (мин. {formatMs(latest.minMs)}, макс. {formatMs(latest.maxMs)})
            </span>
          </div>
        )}

        {history.length > 0 && (
          <ul className="benchmark-history" aria-label="История замеров">
            {history.map((run, index) => {
              const older = history[index + 1];
              const runDelta = older ? run.medianMs - older.medianMs : null;
              return (
                <li key={`${run.at}-${run.medianMs}`} className="benchmark-history-row">
                  <span className="benchmark-history-time">{formatClock(run.at)}</span>
                  <span className="benchmark-history-query">{describeQuery(run)}</span>
                  <span className="benchmark-history-value">{formatMs(run.medianMs)} мс</span>
                  {runDelta !== null && (
                    <span
                      className={`benchmark-history-delta ${runDelta <= 0 ? 'is-faster' : 'is-slower'}`}
                    >
                      {runDelta <= 0 ? '−' : '+'}
                      {formatMs(Math.abs(runDelta))} мс
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {error && <div className="text-danger small mt-2">{error}</div>}

        <div className="benchmark-hint">
          Индекс можно включить и отключить на бэкенде: <code>npm run indexes:drop</code>, затем
          «Замерить», после — <code>npm run indexes:create</code>. Разница видна в истории замеров.
        </div>
      </Card.Body>
    </Card>
  );
};

export default QueryTimePanel;
