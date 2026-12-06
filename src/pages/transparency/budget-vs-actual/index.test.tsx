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
    const summary = screen.getByRole('navigation', {
      name: 'Budget vs actual summary',
    });
    expect(within(summary).getByText('₱10.64 B')).toBeInTheDocument();
    expect(
      within(summary).getByText('Collected: 85% of the ₱12.51 B budget')
    ).toBeInTheDocument();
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
      screen.getByText(/adds up\.$/, { selector: 'span' })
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

describe('Budget vs Actual: how well the money was used', () => {
  it('says where the change in spending went', () => {
    renderPage();
    const table = screen.getByRole('table', {
      name: 'Actual spending by type, 2024 and 2025',
    });
    expect(
      within(table).getByRole('rowheader', { name: /Running costs \(MOOE\)/ })
    ).toBeInTheDocument();
    // 2024 to 2025: MOOE up about P1.00B; capital, both budgets, down.
    expect(
      screen.getByText(
        /The biggest change was in running costs \(MOOE\), up ₱1\.00 B/
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Projects and equipment, both budgets together, went down/
      )
    ).toBeInTheDocument();
  });

  it('has nothing to compare for the first audited year', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Audit year'), {
      target: { value: String(coaYears[0].year) },
    });
    expect(
      screen.getByText(/is the first audited year on this page/)
    ).toBeInTheDocument();
  });

  it('opens a sector on General Public Services, by class', () => {
    renderPage();
    expect(screen.getByLabelText('Sector')).toHaveValue(
      'general_public_services'
    );
    const table = screen.getByRole('table', {
      name: `General Public Services by expense class, budget and actual, ${latest.year}`,
    });
    expect(within(table).getAllByRole('rowheader')).toHaveLength(3);
    fireEvent.change(screen.getByLabelText('Sector'), {
      target: { value: 'health' },
    });
    expect(
      screen.getByRole('table', {
        name: new RegExp(`^Health, Nutrition .* by expense class`),
      })
    ).toBeInTheDocument();
  });

  it('shows unused budget, how BLGF builds the balance, and what it can’t tell', () => {
    renderPage();
    // 2025: P2.95B of this year's budget unused.
    expect(
      screen.getByText('2025 budget not used').nextSibling
    ).toHaveTextContent('₱2.95 B');
    const steps = screen.getByRole('table', {
      name: /How BLGF works out the Treasury Balance at the end of 2025/,
    });
    expect(
      within(steps).getByText('Treasury Balance, end of 2025')
    ).toBeInTheDocument();
    expect(within(steps).getByText('₱8.90 B')).toBeInTheDocument();
    expect(
      screen.getByText(/BLGF starts 2025 with ₱8\.88 B, not the ₱7\.86 B/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/What these figures can.t tell us/)
    ).toBeInTheDocument();
  });
});

describe('Budget vs Actual: structure', () => {
  it('answers money in, out and left, in order, with jump links', () => {
    renderPage();
    const sections = screen
      .getAllByRole('heading', { level: 2 })
      .map(h => h.textContent);
    expect(sections).toEqual([
      'How much the city collected, and from where',
      'How much was used, where, and when',
      'How much is left, and why it keeps growing',
      'Where the numbers come from',
    ]);
    const summary = screen.getByRole('navigation', {
      name: 'Budget vs actual summary',
    });
    const links = within(summary)
      .getAllByRole('link')
      .map(a => a.getAttribute('href'));
    expect(links).toEqual(['#money-in', '#money-out', '#money-left']);
    for (const id of ['money-in', 'money-out', 'money-left']) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });
});

describe('Budget vs Actual: when, paid, and the year-start gap', () => {
  it('shows each quarter’s cash, and Q4’s share against an even pace', () => {
    renderPage();
    const table = screen.getByRole('table', {
      name: 'Cash spent each quarter, 2025, from BLGF',
    });
    expect(within(table).getAllByRole('rowheader')).toHaveLength(4);
    expect(
      screen.getByText(/went out in October to December\. At an even pace/)
    ).toHaveTextContent('In 2025, 24% of the year');
  });

  it('merges Q3 into Q4 in 2022, and says why', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Audit year'), {
      target: { value: '2022' },
    });
    const table = screen.getByRole('table', {
      name: 'Cash spent each quarter, 2022, from BLGF',
    });
    expect(
      within(table).getByRole('rowheader', { name: 'July to December' })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/BLGF's file leaves this quarter's spending blank/)
        .length
    ).toBeGreaterThan(0);
  });

  it('compares what was committed with what was paid, by type', () => {
    renderPage();
    const table = screen.getByRole('table', {
      name: 'Committed (COA) and paid in cash (BLGF), by type, 2025',
    });
    expect(within(table).getAllByRole('rowheader')).toHaveLength(3);
    expect(screen.getByText(/Why not by sector\?/)).toBeInTheDocument();
    // 2025: P2.13B paid on earlier years' bills.
    expect(
      screen.getByText(/It also paid ₱2\.13 B on bills from earlier years/)
    ).toBeInTheDocument();
  });

  it('shows the year-start gap from 2014, and how much growth it explains', () => {
    renderPage();
    expect(
      screen.getByText(/Until 2013, each year started with the balance/)
    ).toHaveTextContent(/₱6\.33 B \(80%\) came from these gaps/);
    const table = screen.getByRole('table', {
      name: /balance at the start of each year/,
    });
    expect(
      within(table).getByRole('rowheader', { name: '2013' }).parentElement
    ).toHaveTextContent(/0$/);
  });
});
