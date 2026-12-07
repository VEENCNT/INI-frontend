import React, { useRef } from 'react';
import { Form, Button } from 'react-bootstrap';

interface MediaPickerProps {
  kind: 'image' | 'video';
  label: string;
  accept: string;
  /** Текст, показываемый вместо превью, пока файл не выбран */
  placeholder: string;
  previewUrl?: string;
  /** alt для превью-изображения; у видео его нет */
  alt?: string;
  onSelect: (file: File) => void;
}

/**
 * Блок загрузки одного медиафайла: превью, скрытый input и кнопка.
 *
 * Вынесен из страницы черновика, потому что блоки для изображения и видео
 * были побайтовыми копиями друг друга, различавшимися только типом файла.
 */
const MediaPicker: React.FC<MediaPickerProps> = ({
  kind,
  label,
  accept,
  placeholder,
  previewUrl,
  alt,
  onSelect,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onSelect(file);
    }
  };

  return (
    <Form.Group className="mb-3">
      <Form.Label className="fw-bold">{label}</Form.Label>
      <div className="media-box border rounded text-center d-flex justify-content-center align-items-center mb-2">
        {previewUrl ? (
          kind === 'image' ? (
            <img src={previewUrl} alt={alt} />
          ) : (
            <video src={previewUrl} controls autoPlay loop muted playsInline />
          )
        ) : (
          <span className="text-muted">{placeholder}</span>
        )}
      </div>
      <Form.Control
        ref={inputRef}
        type="file"
        accept={accept}
        className="d-none"
        onChange={handleChange}
      />
      <Button variant="purple" className="w-100 draft-btn" onClick={() => inputRef.current?.click()}>
        Загрузить ↓
      </Button>
    </Form.Group>
  );
};

export default MediaPicker;
