import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Pagination from './Pagination';

describe('Pagination', () => {
  it('не рисуется, если страница одна', () => {
    const { container } = render(<Pagination page={1} totalPages={1} onChange={() => {}} />);

    expect(container.querySelector('nav')).toBeNull();
  });

  it('показывает первую, последнюю и окно вокруг текущей страницы', () => {
    render(<Pagination page={100} totalPages={5001} onChange={() => {}} />);

    expect(screen.getByRole('button', { name: 'Страница 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Страница 99' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Страница 100' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Страница 101' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Страница 5001' })).toBeInTheDocument();
    expect(document.querySelectorAll('.page-gap')).toHaveLength(2);
  });

  it('вызывает onChange при переходе вперёд, назад и в конец', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination page={100} totalPages={5001} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Следующая страница' }));
    await user.click(screen.getByRole('button', { name: 'Предыдущая страница' }));
    await user.click(screen.getByRole('button', { name: 'Последняя страница' }));
    await user.click(screen.getByRole('button', { name: 'Первая страница' }));
    await user.click(screen.getByRole('button', { name: 'Страница 101' }));

    expect(onChange.mock.calls).toEqual([[101], [99], [5001], [1], [101]]);
  });

  it('блокирует переходы за границы диапазона', () => {
    render(<Pagination page={1} totalPages={2} onChange={() => {}} />);

    expect(screen.getByRole('button', { name: 'Первая страница' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Предыдущая страница' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Следующая страница' })).not.toBeDisabled();
  });

  it('блокирует все кнопки во время загрузки', () => {
    render(<Pagination page={2} totalPages={5} disabled onChange={() => {}} />);

    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });
});
