/// <reference types="@testing-library/jest-dom/vitest" />
import { MemoryRouter } from 'react-router-dom';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import FinancialPage from './index';

const renderPage = () =>
  render(
    <MemoryRouter>
      <FinancialPage />
    </MemoryRouter>
  );

const coveredMonths = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[data-covered="true"]')).map(
    el => el.querySelector('.sm\\:inline')?.textContent
  );

const chooseYear = (year: string) =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Year' }), {
    target: { value: year },
  });

describe('Financial Performance page', () => {
  it('says each quarter is a running total from January', () => {
    renderPage();
    expect(
      screen.getByText(/Each quarter is a running total from January/)
    ).toBeInTheDocument();
    expect(screen.getByText('Running total through')).toBeInTheDocument();
  });

  it('names the months each quarter button covers', () => {
    renderPage();
    chooseYear('2025');
    expect(
      screen.getByRole('button', { name: 'Q2, January to June' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Q4, the full year' })
    ).toBeInTheDocument();
  });

  it('fills the month strip from January to the end of the quarter', () => {
    const { container } = renderPage();
    chooseYear('2025');
    fireEvent.click(
      screen.getByRole('button', { name: 'Q2, January to June' })
    );
    expect(coveredMonths(container)).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
    ]);
    expect(
      screen.getByText('6 of 12 months: January to June 2025')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Q2, January to June' })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('marks quarters with no figures as not available', () => {
    renderPage();
    chooseYear('2026');
    expect(
      screen.getByRole('button', {
        name: 'Q1, January to March, not available',
      })
    ).toBeDisabled();
  });

  it('puts the period on both charts', () => {
    renderPage();
    chooseYear('2025');
    fireEvent.click(screen.getByRole('button', { name: 'Q4, the full year' }));
    // The header badge and the two chart headers.
    expect(screen.getAllByText('Full year 2025')).toHaveLength(3);
  });
});
