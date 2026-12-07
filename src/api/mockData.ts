/**
 * Демонстрационные данные приложения.
 *
 * Раньше они лежали в двух местах — `src/data.tsx` (офлайн-fallback для гостя)
 * и в `./mockApi.ts` (стартовый набор демо-режима) — с разными наборами
 * показателей. Теперь оба набора описаны рядом, в одном модуле: дублирование
 * структуры убрано, а расхождение содержимого видно сразу.
 */
import type { BiochemicalIndicator } from '../types';
import { assetUrl } from '../utils/asset';

/** Показатель демо-набора: модель фронтенда + идентификатор автора. */
export interface MockIndicator extends BiochemicalIndicator {
  creatorId: number;
}

/**
 * Офлайн-fallback для неавторизованного пользователя: показывается, если
 * реальный бэкенд недоступен (см. thunk'и в indicatorsSlice).
 */
export const mockIndicators: BiochemicalIndicator[] = [
  {
    indicatorId: 1,
    title: 'Крайне низкий альбумин',
    description: 'Серьезный дефицит основного белка крови, может указывать на проблемы с печенью или почками.',
    lowerReferenceLimit: 35,
    upperReferenceLimit: 50,
    likesCount: 3,
    isLiked: false,
    isOwner: false,
  },
  {
    indicatorId: 2,
    title: 'Высокий холестерин',
    description: 'Повышенный уровень липидов, фактор риска сердечно-сосудистых заболеваний.',
    lowerReferenceLimit: 3.0,
    upperReferenceLimit: 5.2,
    imageUrl: assetUrl('images/cholesterol.webp'),
    videoUrl: assetUrl('videos/cholesterol.mp4'),
    likesCount: 5,
    isLiked: false,
    isOwner: false,
  },
  {
    indicatorId: 3,
    title: 'Нормальный уровень лимфоцитов',
    description: 'Показатель углеводного обмена в пределах нормы.',
    lowerReferenceLimit: 2000,
    upperReferenceLimit: 4800,
    imageUrl: assetUrl('images/lymphocytes.webp'),
    videoUrl: assetUrl('videos/lymphocytes.mp4'),
    likesCount: 12,
    isLiked: false,
    isOwner: false,
  },
];

/**
 * Стартовый набор демо-режима (?mock, GitHub Pages): с него начинается
 * состояние mock-бэкенда, если в localStorage ещё нет сохранённых данных.
 */
export function seedMockIndicators(): MockIndicator[] {
  const rows: Array<[string, number, number, number, string, string]> = [
    ['Нормальный Альбумин', 35, 50, 12, 'albumin.webp', 'albumin.mp4'],
    ['Высокий холестерин', 3, 5.2, 128, 'cholesterol.webp', 'cholesterol.mp4'],
    ['Нормальное число лимфоцитов', 2000, 4800, 7, 'lymphocytes.webp', 'lymphocytes.mp4'],
    ['Низкий Альбумин', 25, 35, 3, 'albumin.webp', 'albumin.mp4'],
    ['Нормальный холестерин', 3, 5.2, 42, 'cholesterol.webp', 'cholesterol.mp4'],
    ['Крайне низкий Альбумин', 10, 25, 0, 'lymphocytes.webp', 'lymphocytes.mp4'],
  ];
  return rows.map(([title, lower, upper, likes, image, video], index) => ({
    indicatorId: index + 1,
    title,
    description:
      'Показатель крови, используемый для оценки питания и расчёта индекса нутритивной недостаточности.',
    lowerReferenceLimit: lower,
    upperReferenceLimit: upper,
    imageUrl: assetUrl(`images/${image}`),
    videoUrl: assetUrl(`videos/${video}`),
    likesCount: likes,
    isLiked: index === 1,
    isOwner: false,
    creatorId: 2,
  }));
}
