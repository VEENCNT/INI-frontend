import React from 'react';

interface PaginationProps {
  /** Текущая страница (нумерация с 1) */
  page: number;
  /** Всего страниц (0 — данных нет) */
  totalPages: number;
  /** Блокировать кнопки, пока идёт загрузка */
  disabled?: boolean;
  onChange: (page: number) => void;
}

type PageItem = number | 'gap-left' | 'gap-right';

/**
 * Какие страницы показать: первая, последняя и окно вокруг текущей.
 * Длинные диапазоны сворачиваются в многоточие, чтобы на узком экране
 * (402 px) не появлялась горизонтальная прокрутка.
 */
function buildPageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 0) return [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const windowSize = 3;
  let start = Math.max(1, page - 1);
  const end = Math.min(totalPages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);

  const items: PageItem[] = [];
  if (start > 1) {
    items.push(1);
    if (start > 2) items.push('gap-left');
  }
  for (let value = start; value <= end; value += 1) {
    items.push(value);
  }
  if (end < totalPages) {
    if (end < totalPages - 1) items.push('gap-right');
    items.push(totalPages);
  }
  return items;
}

/**
 * Пагинация: «в начало» / «назад» / номера страниц / «вперёд» / «в конец».
 * Используется для списка из >100 000 показателей на бэкенде.
 */
const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  disabled = false,
  onChange,
}) => {
  if (totalPages <= 1) return null;

  const items = buildPageItems(page, totalPages);
  const isFirst = page <= 1;
  const isLast = page >= totalPages;

  const go = (nextPage: number) => {
    if (disabled || nextPage === page || nextPage < 1 || nextPage > totalPages) return;
    onChange(nextPage);
  };

  return (
    <nav className="pagination" aria-label="Пагинация">
      <button
        type="button"
        className="page-btn page-btn-edge"
        onClick={() => go(1)}
        disabled={disabled || isFirst}
        aria-label="Первая страница"
      >
        «
      </button>
      <button
        type="button"
        className="page-btn page-btn-edge"
        onClick={() => go(page - 1)}
        disabled={disabled || isFirst}
        aria-label="Предыдущая страница"
      >
        ‹
      </button>

      {items.map((item) =>
        typeof item === 'number' ? (
          <button
            key={item}
            type="button"
            className={`page-btn ${item === page ? 'active' : ''}`}
            onClick={() => go(item)}
            disabled={disabled}
            aria-label={`Страница ${item}`}
            aria-current={item === page ? 'page' : undefined}
          >
            {item}
          </button>
        ) : (
          <span key={item} className="page-gap" aria-hidden="true">
            …
          </span>
        ),
      )}

      <button
        type="button"
        className="page-btn page-btn-edge"
        onClick={() => go(page + 1)}
        disabled={disabled || isLast}
        aria-label="Следующая страница"
      >
        ›
      </button>
      <button
        type="button"
        className="page-btn page-btn-edge"
        onClick={() => go(totalPages)}
        disabled={disabled || isLast}
        aria-label="Последняя страница"
      >
        »
      </button>
    </nav>
  );
};

export default Pagination;
