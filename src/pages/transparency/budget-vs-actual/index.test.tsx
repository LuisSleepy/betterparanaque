/// <reference types="@testing-library/jest-dom/vitest" />
import { MemoryRouter } from 'react-router-dom';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import BudgetVsActualPage from './index';

import {
  CoaYear,
  coaYear,
  coaYears,
} from '@/data/transparency/coaBudgetVsActual';

const latest = coaYears[coaYears.length - 1];

const renderPage = (years?: CoaYear[]) =>
  render(
    <MemoryRouter>
      <BudgetVsActualPage years={years} />
    </MemoryRouter>
  );

describe('Budget vs Actual page', () => {
  it('opens on the latest audited year', () => {
    renderPage();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Budget vs Actual' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Audit year')).toHaveValue(
      String(latest.year)
    );
    expect(screen.getByText(`Full year ${latest.year}`)).toBeInTheDocument();
  });

  it('switches year from the select', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Audit year'), {
      target: { value: '2024' },
    });
    expect(screen.getByText('Full year 2024')).toBeInTheDocument();
    // 2024 revenue: P10.64B of a P12.51B budget, 85%.
    expect(screen.getByText('₱10.64 B')).toBeInTheDocument();
    expect(screen.getByText('85% of the ₱12.51 B budget')).toBeInTheDocument();
  });

  it('flags property taxes as collected well under budget', () => {
    renderPage();
    const note = screen.getByRole('note');
    expect(within(note).getByText('Property taxes')).toBeInTheDocument();
    expect(note).toHaveTextContent(/every audited year \(2022 to 2025\)/);
  });

  it('lists the funds set aside by law apart from the sectors', () => {
    renderPage();
    const setAside = screen.getByRole('table', {
      name: `Funds set aside by law, budget and actual, ${latest.year}`,
    });
    expect(
      within(setAside).getByRole('rowheader', { name: /LDRRMF/ })
    ).toBeInTheDocument();
    const sectors = screen.getByRole('table', {
      name: `Spending by sector, budget and actual, ${latest.year}`,
    });
    expect(
      within(sectors).queryByRole('rowheader', { name: /LDRRMF/ })
    ).not.toBeInTheDocument();
  });

  it('compares the National Tax Allotment with BLGF', () => {
    renderPage();
    const table = screen.getByRole('table', {
      name: 'National Tax Allotment received, COA and BLGF, by year',
    });
    const row = (year: number) =>
      within(table).getByRole('rowheader', { name: String(year) })
        .parentElement!;
    expect(row(2024)).toHaveTextContent('Match');
    expect(row(2025)).toHaveTextContent(/COA is ₱18\.94 M higher/);
  });

  it('says when COA’s figures add up, and lists any that don’t', () => {
    const { unmount } = renderPage();
    expect(
      screen.getByText(/adds up\.$/, { selector: 'p' })
    ).toBeInTheDocument();
    unmount();

    const withCheck: CoaYear = {
      ...coaYear(2024)!,
      checks: [
        {
          where: 'Total Revenue and Receipts',
          issue: 'actual lines add up to 1.00, COA prints 2.00',
        },
      ],
    };
    renderPage([withCheck]);
    expect(screen.getByText(/don.t add up/)).toBeInTheDocument();
    expect(
      screen.getByText(/Total Revenue and Receipts: actual lines add up/)
    ).toBeInTheDocument();
  });

  it('links the year’s audit report and the quarterly BLGF figures', () => {
    renderPage();
    expect(
      screen.getByRole('link', {
        name: new RegExp(`${latest.year} Annual Audit Report`),
      })
    ).toHaveAttribute('href', latest.source.zip_url);
    expect(
      screen.getByRole('link', { name: /Quarterly income and spending/ })
    ).toHaveAttribute('href', '/transparency/financial');
  });
});
