import React, { useState } from 'react';

interface Props {
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  step?: string;
  min?: string;
  required?: boolean;
  className?: string;
}

/**
 * A numeric input that tracks what the user is actually typing, so
 * in-progress entries like "0." or "0.50" aren't clobbered by re-deriving
 * the display string from the parsed number on every keystroke (which
 * collapses to "" the instant the partial input parses to 0).
 */
export const DecimalInput: React.FC<Props> = ({
  value,
  onChange,
  placeholder = '0',
  step = 'any',
  min = '0',
  required,
  className,
}) => {
  const [text, setText] = useState(value === 0 ? '' : String(value));
  const [lastPropValue, setLastPropValue] = useState(value);

  // Resync the displayed text when `value` changes for a reason other than
  // this input's own typing (external prefill, a "clear" button elsewhere,
  // etc). Adjusted during render rather than in an effect, so it doesn't
  // stomp on in-progress text like "0.50" that already parses to `value`.
  if (value !== lastPropValue) {
    setLastPropValue(value);
    const parsed = parseFloat(text);
    if ((isNaN(parsed) ? 0 : parsed) !== value) {
      setText(value === 0 ? '' : String(value));
    }
  }

  return (
    <input
      type="number"
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const parsed = parseFloat(raw);
        onChange(isNaN(parsed) ? 0 : parsed);
      }}
      placeholder={placeholder}
      step={step}
      min={min}
      required={required}
      className={className}
    />
  );
};
