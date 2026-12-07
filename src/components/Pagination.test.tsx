import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Pagination from './Pagination';

describe('Pagination', () => {
  it('показывает номер текущей страницы и кнопки назад/вперёд', () => {
    render(
      <Pagination page={3} hasPrevious hasNext onChange={() => {}} />,
    );

    expect(screen.getByText('Страница 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Предыдущая страница' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Следующая страница' })).toBeInTheDocument();
  });

  it('вызывает onChange с соседними страницами', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination page={3} hasPrevious hasNext onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Предыдущая страница' }));
    await user.click(screen.getByRole('button', { name: 'Следующая страница' }));

    expect(onChange.mock.calls).toEqual([[2], [4]]);
  });

  it('блокирует переход за границы', () => {
    render(
      <Pagination page={1} hasPrevious={false} hasNext onChange={() => {}} />,
    );

    expect(screen.getByRole('button', { name: 'Предыдущая страница' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Следующая страница' })).not.toBeDisabled();
  });

  it('блокирует все кнопки во время загрузки', () => {
    render(<Pagination page={2} hasPrevious hasNext disabled onChange={() => {}} />);

    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });
});
