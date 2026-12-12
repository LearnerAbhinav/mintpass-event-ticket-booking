import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventFilters } from './EventFilters';

describe('EventFilters', () => {
  it('submits search fields including currency and resets active chips', () => {
    const onApply = vi.fn();
    const onReset = vi.fn();

    const { rerender } = render(
      <EventFilters filters={{}} loading={false} onApply={onApply} onReset={onReset} />
    );

    fireEvent.change(screen.getByLabelText(/event name/i), {
      target: { value: 'Summit' },
    });
    fireEvent.change(screen.getByLabelText(/venue/i), {
      target: { value: 'Bengaluru' },
    });
    fireEvent.click(screen.getByRole('button', { name: /ranges/i }));
    fireEvent.change(screen.getByLabelText(/currency/i), {
      target: { value: 'INR' },
    });

    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(onApply).toHaveBeenCalledWith({
      name: 'Summit',
      venue: 'Bengaluru',
      currency: 'INR',
    });

    rerender(
      <EventFilters
        filters={{ name: 'Summit', currency: 'INR' }}
        loading={false}
        onApply={onApply}
        onReset={onReset}
      />
    );

    expect(screen.getByText('Name: Summit')).toBeInTheDocument();
    expect(screen.getByText('Currency: INR')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /reset all/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
