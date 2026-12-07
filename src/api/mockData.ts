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
 *
 * Набор должен быть больше 100 карточек: в демо-режиме лента, как и в Redis
 * на бэкенде, состоит из 100 случайных неповторяющихся показателей, а плитка
 * показывает пагинацию по большому списку.
 */
const MOCK_NAMES = [
  'Альбумин',
  'Холестерин',
  'Лимфоциты',
  'Глюкоза',
  'Инсулин',
  'Тиреотропный гормон',
  'С-реактивный белок',
  'Ферритин',
  'Гемоглобин',
  'Эритроциты',
  'Лейкоциты',
  'Тромбоциты',
  'Креатинин',
  'Мочевина',
  'Билирубин',
  'АЛТ',
  'АСТ',
  'Амилаза',
  'Кальций',
  'Железо',
  'Магний',
  'Калий',
  'Натрий',
  'Витамин D',
];

const MOCK_LEVELS = [
  'Крайне низкий',
  'Низкий',
  'Нижняя граница нормы',
  'Нормальный',
  'Верхняя граница нормы',
];

const MOCK_MEDIA: Array<[string, string]> = [
  ['albumin.webp', 'albumin.mp4'],
  ['cholesterol.webp', 'cholesterol.mp4'],
  ['lymphocytes.webp', 'lymphocytes.mp4'],
];

export const MOCK_FEED_SIZE = 100;

export function seedMockIndicators(): MockIndicator[] {
  const count = MOCK_NAMES.length * MOCK_LEVELS.length; // 120 карточек
  return Array.from({ length: count }, (_, index) => {
    const name = MOCK_NAMES[index % MOCK_NAMES.length];
    const level = MOCK_LEVELS[Math.floor(index / MOCK_NAMES.length)];
    const lower = 100 + ((index * 137) % 4700);
    const upper = lower + 30 + ((index * 53) % 270);
    const [image, video] = MOCK_MEDIA[index % MOCK_MEDIA.length];

    return {
      indicatorId: index + 1,
      title: `${level} ${name} (${index + 1})`,
      description: `${name}: показатель крови, уровень — ${level.toLowerCase()}. Используется для оценки питания и расчёта индекса нутритивной недостаточности.`,
      lowerReferenceLimit: lower,
      upperReferenceLimit: upper,
      imageUrl: assetUrl(`images/${image}`),
      videoUrl: assetUrl(`videos/${video}`),
      likesCount: (index * 7) % 150,
      isLiked: index === 1,
      isOwner: false,
      creatorId: 2,
    };
  });
}
