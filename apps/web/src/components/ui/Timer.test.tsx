import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Timer, timerTone } from './Timer';

describe('Timer', () => {
  it('cambia de tono: accent > 10 s, warning ≤ 10 s, danger ≤ 5 s', () => {
    expect(timerTone(30)).toBe('accent');
    expect(timerTone(11)).toBe('accent');
    expect(timerTone(10)).toBe('warning');
    expect(timerTone(6)).toBe('warning');
    expect(timerTone(5)).toBe('danger');
    expect(timerTone(0)).toBe('danger');
    expect(timerTone(null)).toBe('accent');
  });

  it('expone rol timer, valor y tono', () => {
    render(<Timer seconds={4} total={60} label="Tiempo" />);
    const el = screen.getByRole('timer', { name: 'Tiempo' });
    expect(el).toHaveAttribute('data-tone', 'danger');
    expect(screen.getByTestId('timer-value')).toHaveTextContent('4');
  });

  it('muestra ∞ sin límite', () => {
    render(<Timer seconds={null} total={null} label="t" />);
    expect(screen.getByTestId('timer-value')).toHaveTextContent('∞');
  });
});
