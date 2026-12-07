import React from 'react';
import { Card, Form } from 'react-bootstrap';

interface IndicatorFilterCardProps {
  value: number;
  onChange: (value: number) => void;
}

/** Карточка фильтра по содержанию вещества в крови. */
const IndicatorFilterCard: React.FC<IndicatorFilterCardProps> = ({ value, onChange }) => {
  return (
    <Card className="search-card mb-3 shadow-none">
      <Card.Body className="p-3">
        <div className="search-title mb-3 text-purple">Количество вещества в крови, ед.</div>
        <div className="slider-container">
          <span className="slider-label">0</span>
          <Form.Range
            min={0}
            max={5000}
            step={1}
            value={value}
            onChange={(event) => onChange(Number(event.target.value))}
            className="custom-slider"
          />
          <span className="slider-label">5000</span>
        </div>
        <div className="slider-value text-center text-purple fw-bold mt-3 mb-0">
          Выбрано: {value} ед.
        </div>
      </Card.Body>
    </Card>
  );
};

export default IndicatorFilterCard;
