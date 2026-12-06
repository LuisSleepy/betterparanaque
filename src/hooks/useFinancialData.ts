import { useMemo, useState } from 'react';

// Removed useEffect
import budgetData from '@/data/transparency/budgetData';

import { FinancialQuarter } from '@/types/budgetTypes';

const getYear = (period: string) => period.split('-')[1];
const getQuarter = (period: string) => period.split('-')[0];

export function useFinancialData() {
  // 1. Determine available years
  const years = useMemo(
    () => Array.from(new Set(budgetData.map(q => getYear(q.period)))).sort(),
    []
  );

  // 2. State
  const [selectedYear, setSelectedYear] = useState(years[years.length - 1]);
  const [viewMode, setViewMode] = useState<'quarter' | 'year'>('quarter');

  // 3. Filter data for selected year
  const quartersInYear = useMemo(
    () => budgetData.filter(q => getYear(q.period) === selectedYear),
    [selectedYear]
  );

  // 4. Selected Quarter State
  // Initialize with the last available quarter of the latest year
  const [selectedQuarter, setSelectedQuarter] = useState<FinancialQuarter>(
    quartersInYear[quartersInYear.length - 1] || budgetData[0]
  );

  /**
   * Smart Year Change Handler
   * Attempts to keep the same quarter (e.g. Q2) when switching years.
   * If Q2 doesn't exist in the new year, falls back to the latest available.
   */
  const changeYear = (newYear: string) => {
    setSelectedYear(newYear);

    // Find all quarters for the NEW year
    const newYearData = budgetData.filter(q => getYear(q.period) === newYear);

    // Get the currently selected quarter string (e.g., "Q2")
    const currentQStr = getQuarter(selectedQuarter.period);

    // Try to find "Q2" in the new year
    const matchingQuarter = newYearData.find(
      q => getQuarter(q.period) === currentQStr
    );

    if (matchingQuarter) {
      setSelectedQuarter(matchingQuarter);
    } else {
      // Fallback: Use the last available quarter for that year
      setSelectedQuarter(newYearData[newYearData.length - 1]);
    }
  };

  // 5. Pick the quarter to display.
  // BLGF's quarterly SRE figures are year to date (Q2 covers January to
  // June), so the annual view is the latest quarter of the year, not a sum.
  const latestInYear = quartersInYear[quartersInYear.length - 1];
  const displayedQuarter =
    viewMode === 'year' ? (latestInYear ?? selectedQuarter) : selectedQuarter;

  const displayedIncome = displayedQuarter.current_operating_income;
  const displayedExpenditure = displayedQuarter.current_operating_expenditures;
  const displayedFundSummary = displayedQuarter.fund_summary;

  // 6. Comparison Baseline logic
  const comparisonBaseline = useMemo(() => {
    const prevYear = (parseInt(selectedYear) - 1).toString();
    const prevYearData = budgetData.filter(q => getYear(q.period) === prevYear);

    if (prevYearData.length === 0) return undefined;

    // Compare like with like: the same year-to-date period a year earlier.
    const qStr = getQuarter(displayedQuarter.period);
    const match = prevYearData.find(q => getQuarter(q.period) === qStr);
    // If that quarter doesn't exist a year earlier, or either quarter's
    // figures carry a caveat, there is no comparison.
    if (!match || match.note || displayedQuarter.note) return undefined;

    return {
      totalIncome:
        match.current_operating_income.total_current_operating_income,
      totalExpenditure:
        match.current_operating_expenditures
          .total_current_operating_expenditures,
      netIncome: match.net_operating_income_loss_from_current_operations,
      fundCashEnd: match.fund_summary?.fund_cash_balance_end || 0,
    };
  }, [selectedYear, displayedQuarter]);

  return {
    years,
    selectedYear,
    setSelectedYear: changeYear, // Return our smart handler instead of the raw setter
    viewMode,
    setViewMode,
    quartersInYear,
    selectedQuarter,
    setSelectedQuarter,
    displayedQuarter,
    displayedIncome,
    displayedExpenditure,
    displayedFundSummary,
    comparisonBaseline,
    getQuarter,
  };
}
