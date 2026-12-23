import { Navigate, useLocation } from 'react-router-dom';

/**
 * Budget vs Actual became the City Budget page. Old links keep their query
 * and section anchor (#money-in and the rest are still on the page, under
 * "More detail").
 */
export default function BudgetVsActualRedirect() {
  const { search, hash } = useLocation();
  return (
    <Navigate
      to={{ pathname: '/transparency/city-budget', search, hash }}
      replace
    />
  );
}
