/// <reference types="@testing-library/jest-dom/vitest" />
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import BudgetVsActualRedirect from './Redirect';
import { sourcesOfYear } from './format';
import CityBudgetPage from './index';

import {
  AuditedYear,
  cityBudget,
  cityBudgetYear,
} from '@/data/transparency/cityBudget';
import { centavos } from '@/data/transparency/fundForms';

const renderPage = (url = '/transparency/city-budget') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <CityBudgetPage />
    </MemoryRouter>
  );

const panel = () => screen.getByRole('tabpanel');

describe('City Budget page', () => {
  it('opens on the latest audited year, with a tab per year', () => {
    renderPage();
    expect(
      screen.getByRole('heading', { level: 1, name: 'City Budget' })
    ).toBeInTheDocument();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map(t => t.textContent)).toEqual([
      '2022',
      '2023',
      '2024',
      '2025',
      '2026so far',
    ]);
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent(
      '2025'
    );
    expect(within(panel()).getByText('Audited by COA')).toBeInTheDocument();
    expect(panel()).toHaveTextContent(
      'In 2025 the city had a budget of ₱13.71 B and used ₱10.76 B of it (79%).'
    );
  });

  it('switches year from the tabs, and from ?year=', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: '2024' }));
    expect(panel()).toHaveTextContent('In 2024 the city had a budget of');
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent(
      '2024'
    );
  });

  it('shows 2026 as not audited, with cash paid and no share used', () => {
    renderPage('/transparency/city-budget?year=2026');
    expect(
      within(panel()).getByText('Not audited yet · as reported by the city')
    ).toBeInTheDocument();
    expect(panel()).toHaveTextContent('January to September 2026');
    expect(
      screen.getByRole('heading', {
        name: 'Cash paid by service, January to September 2026',
      })
    ).toBeInTheDocument();
    expect(panel()).toHaveTextContent("COA hasn't audited 2026 yet");
    // No COA statement to fold in for an unaudited year.
    expect(screen.queryByText(/More detail/)).not.toBeInTheDocument();
  });

  it('opens a fund breakdown from the city form, and links its reports', () => {
    renderPage();
    const card = screen.getByRole('article', {
      name: 'Disaster fund (LDRRMF)',
    });
    expect(card).toHaveTextContent('₱548.13 M used of ₱617.10 M (89%)');
    fireEvent.click(within(card).getByText('How it was used'));
    expect(within(card).getByText('Quick response (30%)')).toBeVisible();
    const reports = within(card)
      .getAllByRole('link')
      .filter(a => a.getAttribute('href')?.includes('paranaque.gov.ph'));
    expect(reports.length).toBeGreaterThanOrEqual(4);
  });

  it('marks the SEF as part of Education, and the Special Health Fund as part of Health', () => {
    renderPage();
    const card = screen.getByRole('article', {
      name: 'Special Education Fund',
    });
    expect(within(card).getByText('Part of Education')).toBeInTheDocument();
    const health = screen.getByRole('article', { name: 'Special Health Fund' });
    expect(within(health).getByText('Part of Health')).toBeInTheDocument();
    expect(health).toHaveTextContent('₱19.13 M used of ₱37.22 M (51%)');
  });

  it("explains why the SEF card and the city's form give different totals", () => {
    renderPage();
    const card = screen.getByRole('article', {
      name: 'Special Education Fund',
    });
    expect(card).toHaveTextContent('₱1.18 B used of ₱1.33 B');
    fireEvent.click(within(card).getByText('How it was used'));
    expect(card).toHaveTextContent(
      '₱1.19 B came in during the year and ₱1.20 B was used, ₱14.67 M more than came in.'
    );
    expect(card).toHaveTextContent(
      "Of the ₱1.20 B used, ₱1.18 B was from the 2025 budget and ₱19.34 M from earlier years' budgets. COA's figure above counts only the 2025 budget, so it leaves out the ₱19.34 M; the rest is ₱0.02 apart"
    );
    expect(card).toHaveTextContent(
      "“Came in” is the fund's income for the year, mostly tax (the fund's share of property tax), not its budget of ₱1.33 B. The form calls it “available”."
    );
  });

  it("says collected minus used isn't money left, and links to Money left", () => {
    renderPage();
    const note = within(panel())
      .getAllByRole('note')
      .find(n => n.textContent?.includes("isn't money left over"))!;
    expect(note).toHaveTextContent(
      "COA also counts ₱74.67 M committed in 2025 against earlier years' budgets, which leaves a budget surplus of ₱425.05 M"
    );
    const detail = document.getElementById('more-detail') as HTMLDetailsElement;
    expect(detail.open).toBe(false);
    fireEvent.click(within(note).getByRole('link', { name: 'Money left' }));
    expect(detail.open).toBe(true);
  });

  it('calls a year with more committed than collected a deficit', () => {
    renderPage('/transparency/city-budget?year=2023');
    expect(panel()).toHaveTextContent('leaves a budget deficit of ₱206.23 M');
  });

  it('states what the figures cannot answer, where the reader meets them', () => {
    renderPage();
    expect(document.getElementById('services')).toHaveTextContent(
      "What these figures can't tell us: how much a single office or program spent, such as Ospital ng Parañaque, or how much went to cash aid (ayuda). COA reports spending by service only"
    );
    const disaster = screen.getByRole('article', {
      name: 'Disaster fund (LDRRMF)',
    });
    expect(disaster).toHaveTextContent(
      'which flood control or drainage projects the fund paid for, or where.'
    );
    expect(disaster).toHaveTextContent(
      '(₱79.67 M on flood control systems in 2025), not by project or place.'
    );
    expect(
      screen.getByRole('article', { name: 'Special Education Fund' })
    ).toHaveTextContent(
      "What these figures can't tell us: what each public school received."
    );
  });

  it('shows the 20% Development Fund projects by barangay, keeping unplaced ones apart', () => {
    renderPage('/transparency/city-budget?year=2024');
    const table = screen.getByRole('table', {
      name: /20% Development Fund projects by barangay, 2024/,
    });
    const rows = within(table).getAllByRole('row');
    // Header, 16 barangays, the unplaced row, the total.
    expect(rows).toHaveLength(19);
    expect(rows[1]).toHaveTextContent('San Antonio12₱57.32 M21%');
    expect(
      within(table).getByRole('rowheader', {
        name: 'Citywide, or no barangay named',
      }).parentElement
    ).toHaveTextContent('8₱67.15 M24%');
    expect(rows[18]).toHaveTextContent('All projects63₱279.24 M100%');
    expect(document.getElementById('projects')).toHaveTextContent(
      'Tambo and Vitalez have no project listed.'
    );
  });

  it('says why a so-far year has no SEF rate', () => {
    renderPage('/transparency/city-budget?year=2026');
    const sef = screen.getByRole('article', { name: 'Special Education Fund' });
    expect(sef).toHaveTextContent(
      "what share of its 2026 budget the fund has used, or what each public school received. The city's 2026 budget form covers the General Fund only"
    );
    expect(sef).not.toHaveTextContent(/^The 2026 budget form covers/);
    expect(document.getElementById('services')).toHaveTextContent(
      'BLGF reports spending by service only'
    );
  });

  it('says which special funds are already inside a service, with amounts', () => {
    renderPage();
    expect(document.getElementById('services')).toHaveTextContent(
      "Two funds the law sets aside are already counted inside a service, not on top of it: the Special Education Fund's ₱1.33 B budget is part of Education's ₱1.61 B and the Special Health Fund's ₱37.22 M budget is part of Health's ₱1.99 B."
    );
    fireEvent.click(screen.getByRole('tab', { name: '2022' }));
    expect(document.getElementById('services')).toHaveTextContent(
      "One fund the law sets aside is already counted inside a service, not on top of it: the Special Education Fund's"
    );
  });

  it('opens a service to its split by kind of spending', () => {
    renderPage();
    const services = document.getElementById('services')!;
    const button = within(services).getByRole('button', {
      name: 'City hall operations',
    });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(
      within(services).queryByRole('rowheader', {
        name: /City hall operations: Salaries and benefits/,
      })
    ).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    for (const kind of [
      'Salaries and benefits',
      'Running costs',
      'Buildings, equipment and projects',
    ]) {
      expect(
        within(services).getByRole('rowheader', {
          name: new RegExp(`City hall operations: ${kind}`),
        })
      ).toBeInTheDocument();
    }
  });

  it("explains why the disaster fund's form has more available than the budget", () => {
    renderPage('/transparency/city-budget?year=2026');
    const card = screen.getByRole('article', {
      name: 'Disaster fund (LDRRMF)',
    });
    expect(card).toHaveTextContent('₱353.19 M used so far of ₱675.00 M');
    fireEvent.click(within(card).getByText('How it was used'));
    expect(card).toHaveTextContent(
      "The ₱863.61 M available is more than the 2026 budget's ₱675.00 M because the form also counts money from earlier years: earlier years' money in the disaster trust fund (₱188.61 M)."
    );
    expect(card).toHaveTextContent(
      'All ₱353.19 M used came from the 2026 budget.'
    );
    expect(card).toHaveTextContent(
      'Budgeted in 2023 (₱3.53 M), 2024 (₱169.47 M) and 2025 (₱15.61 M)'
    );
  });

  it('shows 2022 and 2023 from COA, with the 2023 disaster fund form', () => {
    renderPage('/transparency/city-budget?year=2022');
    expect(within(panel()).getByText('Audited by COA')).toBeInTheDocument();
    expect(panel()).toHaveTextContent('In 2022 the city had a budget of');
    expect(
      screen.queryByRole('article', { name: 'Special Health Fund' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: '2023' }));
    const card = screen.getByRole('article', {
      name: 'Disaster fund (LDRRMF)',
    });
    fireEvent.click(within(card).getByText('How it was used'));
    expect(card).toHaveTextContent(
      'Of the ₱314.17 M used, ₱294.55 M came from the 2023 budget and ₱19.62 M came from the earlier budgets still open.'
    );
  });

  it('lists the 20% Development Fund projects by quarter, and the latest trust fund list', () => {
    renderPage();
    const projects = document.getElementById('projects')!;
    expect(projects).toHaveTextContent('1st quarter: 39 projects');
    expect(projects).toHaveTextContent('4th quarter: 25 projects');
    expect(projects).toHaveTextContent(
      'this is the latest one, 4th quarter 2025'
    );
    expect(projects).toHaveTextContent("not part of the city's own budget");
  });

  it('shows where sources agree and differ, and every source used', () => {
    renderPage();
    const checks = document.getElementById('checks')!;
    expect(checks).toHaveTextContent(
      "COA and the city's 4th quarter form both give ₱548,133,512.82."
    );
    const year = cityBudgetYear(2025)!;
    const sources = document.getElementById('sources')!;
    for (const id of sourcesOfYear(year)) {
      expect(sources).toHaveTextContent(cityBudget.sources[id].title);
    }
    expect(
      within(sources).getByRole('button', { name: /Download the data/ })
    ).toBeInTheDocument();
  });

  it('keeps the COA statement under More detail', () => {
    renderPage();
    const detail = document.getElementById('more-detail') as HTMLDetailsElement;
    expect(detail.open).toBe(false);
    expect(detail.querySelector('#money-in')).not.toBeNull();
    expect(detail.querySelector('#money-out')).not.toBeNull();
  });
});

describe('City Budget data as the page shows it', () => {
  it('services and the funds COA counts apart add up to the year’s total used', () => {
    for (const year of cityBudget.years) {
      if (year.status !== 'audited') continue;
      const y = year as AuditedYear;
      const services = y.services.reduce(
        (sum, s) => sum + centavos(s.used!.amount),
        0n
      );
      const funds = y.funds
        .filter(f => !f.included_in_service && f.used)
        .reduce((sum, f) => sum + centavos(f.used!.amount), 0n);
      expect(services + funds, String(y.year)).toBe(
        centavos(y.summary.used.amount)
      );
    }
  });
});

describe('Budget vs Actual redirect', () => {
  it('sends old links to City Budget, keeping the section', () => {
    let at = '';
    function Where() {
      const l = useLocation();
      at = l.pathname + l.hash;
      return null;
    }
    render(
      <MemoryRouter
        initialEntries={['/transparency/budget-vs-actual#money-out']}
      >
        <Routes>
          <Route
            path='/transparency/budget-vs-actual'
            element={<BudgetVsActualRedirect />}
          />
          <Route path='/transparency/city-budget' element={<Where />} />
        </Routes>
      </MemoryRouter>
    );
    expect(at).toBe('/transparency/city-budget#money-out');
  });
});
