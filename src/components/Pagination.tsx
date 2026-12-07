import React from 'react';

interface PaginationProps {
  /** Текущая страница (нумерация с 1) */
  page: number;
  /** Есть ли предыдущая страница */
  hasPrevious: boolean;
  /** Есть ли следующая страница */
  hasNext: boolean;
  /** Блокировать кнопки, пока идёт загрузка */
  disabled?: boolean;
  onChange: (page: number) => void;
}

/**
 * Пагинация плитки: номер текущей страницы и переходы назад/вперёд.
 * Общее количество страниц не показывается — только текущая позиция.
 */
const Pagination: React.FC<PaginationProps> = ({
  page,
  hasPrevious,
  hasNext,
  disabled = false,
  onChange,
}) => {
  return (
    <nav className="pagination" aria-label="Пагинация">
      <button
        type="button"
        className="page-btn"
        onClick={() => onChange(page - 1)}
        disabled={disabled || !hasPrevious}
        aria-label="Предыдущая страница"
      >
        ‹ Назад
      </button>

      <span className="page-current" aria-current="page">
        Страница {page}
      </span>

      <button
        type="button"
        className="page-btn"
        onClick={() => onChange(page + 1)}
        disabled={disabled || !hasNext}
        aria-label="Следующая страница"
      >
        Далее ›
      </button>
    </nav>
  );
};

export default Pagination;
