import { MemoryRouter } from 'react-router-dom';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { barangayShapes } from '@/lib/barangayMap';

import BarangayMapSection, { TOUR_INTERVAL_MS } from './BarangayMapSection';

const renderSection = () =>
  render(
    <MemoryRouter>
      <BarangayMapSection />
    </MemoryRouter>
  );

describe('BarangayMapSection', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('moves to the next barangay every 15 seconds', () => {
    renderSection();
    const [first, second] = barangayShapes;
    expect(
      screen
        .getByRole('link', { name: `Visit ${first.name}` })
        .getAttribute('href')
    ).toBe(`/government/barangays/${first.slug}`);

    act(() => vi.advanceTimersByTime(TOUR_INTERVAL_MS));
    expect(
      screen.getByRole('link', { name: `Visit ${second.name}` })
    ).toBeTruthy();
  });

  it('stops when paused and while the visitor is in the section', () => {
    const { container } = renderSection();
    const visit = () =>
      screen.getByRole('link', { name: new RegExp(`^Visit `) });
    const name = visit().textContent;

    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    act(() => vi.advanceTimersByTime(TOUR_INTERVAL_MS * 2));
    expect(visit().textContent).toBe(name);

    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    fireEvent.mouseEnter(container.querySelector('section')!);
    act(() => vi.advanceTimersByTime(TOUR_INTERVAL_MS * 2));
    expect(visit().textContent).toBe(name);
  });

  it('links every barangay in the list', () => {
    renderSection();
    const nav = screen.getByRole('navigation', { name: 'Barangays' });
    for (const b of barangayShapes) {
      expect(
        nav.querySelector(`a[href="/government/barangays/${b.slug}"]`),
        b.name
      ).not.toBeNull();
    }
  });

  it('steps with the previous and next buttons', () => {
    renderSection();
    const last = barangayShapes[barangayShapes.length - 1];
    fireEvent.click(screen.getByRole('button', { name: 'Previous barangay' }));
    expect(
      screen.getByRole('link', { name: `Visit ${last.name}` })
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 3, name: last.name })
    ).toBeTruthy();
  });
});
