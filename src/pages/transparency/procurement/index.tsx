import { useEffect, useState } from 'react';

import { Button } from '@bettergov/kapwa/button';
import {
  BarChart3,
  Briefcase,
  Building2,
  Download,
  ExternalLink,
  FileText,
  Search,
  Tags,
  TrendingUp,
} from 'lucide-react';

import { StatCard } from '@/components/ui/StatCard';
import { ModuleHeader } from '@/components/layout/PageLayouts';
import { Badge } from '@/components/ui/Badge';
import { CardGrid } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PaginationControls } from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';

import { formatPesoAdaptive } from '@/lib/format';
import { config } from '@/lib/lguConfig';
import { lguLabels } from '@/lib/lguLabels';
import { INDICES, PhilgepsDoc, client } from '@/lib/meilisearch';

/** Meilisearch stops counting and returning hits at this many. */
const MAX_HITS = 1000;
/** Meilisearch returns at most this many values for one facet. */
const MAX_FACET_VALUES = 100;

/** City-wide totals, precomputed per organization in the orgs index. */
interface AggregateStats {
  count: number;
  total: number;
  start_date?: string;
  end_date?: string;
}

/** Totals for the contracts matching a search. */
interface MatchStats {
  count: number;
  /** More contracts match than Meilisearch will count or return. */
  capped: boolean;
  /** Sum and number of the contracts fetched (at most MAX_HITS). */
  sum: number;
  fetched: number;
}

const quote = (v: string) =>
  `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/**
 * The number of distinct business categories among the contracts matching a
 * search. Meilisearch returns at most 100 values for a facet, so ask again,
 * leaving out the values already seen, until a page comes back short.
 */
async function countCategories(query: string, filter: string) {
  const index = client.index(INDICES.PHILGEPS);
  const seen = new Set<string>();
  for (let page = 0; page < 20; page++) {
    const exclude = seen.size
      ? ` AND business_category NOT IN [${[...seen].map(quote).join(', ')}]`
      : '';
    const res = await index.search(query, {
      filter: filter + exclude,
      limit: 0,
      facets: ['business_category'],
    });
    const values = Object.keys(res.facetDistribution?.business_category ?? {});
    values.forEach(v => seen.add(v));
    if (values.length < MAX_FACET_VALUES) break;
  }
  return seen.size;
}

const monthYear = (date?: string) =>
  date
    ? new Date(date).toLocaleDateString('en-PH', {
        month: 'short',
        year: 'numeric',
      })
    : null;

export default function ProcurementPage() {
  // --- State (Aligned with EnhancedSearchInterface) ---
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PhilgepsDoc[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [loading, setLoading] = useState(true);

  // Pagination: Meilisearch pages the results; it serves the first 1,000.
  const [resultsPerPage, setResultsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.ceil(Math.min(totalHits, MAX_HITS) / resultsPerPage);

  // Statistics
  const [cityStats, setCityStats] = useState<AggregateStats | null>(null);
  const [matchStats, setMatchStats] = useState<MatchStats | null>(null);
  const [categories, setCategories] = useState<number | null>(null);

  // Constants
  const ORG_NAME = config.transparency.procurement.organizationName;
  const ORG_FILTER = `organization_name = "${ORG_NAME}"`;
  const orgDashboardUrl = `${config.transparency.procurement.externalDashboard}${encodeURIComponent(ORG_NAME)}`;

  // Helper function to get badge variant based on award status
  const getAwardStatusBadgeVariant = (
    status: string | undefined
  ): 'success' | 'warning' | 'error' | 'slate' | 'primary' => {
    switch (status) {
      case 'Awarded':
        return 'success';
      case 'Failed':
      case 'Cancelled':
      case 'Disapproved':
      case 'Declined':
        return 'error';
      case 'Pending':
      case 'Under Review':
      case 'Published':
        return 'warning';
      default:
        return 'slate';
    }
  };

  // Helper function to get badge variant based on business category
  const getBusinessCategoryBadgeVariant = (
    category: string | undefined
  ): 'primary' | 'secondary' | 'warning' | 'success' => {
    if (!category) return 'slate';
    const cat = category.toLowerCase();
    if (
      cat.includes('construction') ||
      cat.includes('infrastructure') ||
      cat.includes('building')
    )
      return 'primary';
    if (
      cat.includes('service') ||
      cat.includes('consultancy') ||
      cat.includes('professional')
    )
      return 'secondary';
    if (
      cat.includes('supply') ||
      cat.includes('material') ||
      cat.includes('equipment')
    )
      return 'success';
    if (
      cat.includes('maintenance') ||
      cat.includes('repair') ||
      cat.includes('contract')
    )
      return 'warning';
    return 'primary';
  };

  // --- Data Loading ---
  // One page of results
  useEffect(() => {
    let cancelled = false;
    const fetchPage = async () => {
      setLoading(true);
      try {
        const res = await client.index(INDICES.PHILGEPS).search(query, {
          filter: ORG_FILTER,
          sort: ['award_date:desc'],
          limit: resultsPerPage,
          offset: (currentPage - 1) * resultsPerPage,
        });
        if (cancelled) return;
        setResults(res.hits as unknown as PhilgepsDoc[]);
        setTotalHits(res.estimatedTotalHits ?? res.hits.length);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const timer = setTimeout(fetchPage, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, currentPage, resultsPerPage]); // eslint-disable-line react-hooks/exhaustive-deps -- ORG_FILTER is config-derived

  // City-wide totals, once
  useEffect(() => {
    client
      .index(INDICES.PHILGEPS_ORGS)
      .search(ORG_NAME, { limit: 1 })
      .then(res => {
        if (res.hits.length > 0) {
          setCityStats(res.hits[0] as unknown as AggregateStats);
        }
      })
      .catch(err => console.error('Stats error:', err));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- ORG_NAME is config-derived

  // Category count and, while searching, totals for the matches
  useEffect(() => {
    let cancelled = false;
    setCategories(null);
    setMatchStats(null);
    const fetchStats = async () => {
      try {
        const [count, matches] = await Promise.all([
          countCategories(query, ORG_FILTER),
          query
            ? client.index(INDICES.PHILGEPS).search(query, {
                filter: ORG_FILTER,
                attributesToRetrieve: ['contract_amount'],
                limit: MAX_HITS,
              })
            : null,
        ]);
        if (cancelled) return;
        setCategories(count);
        if (matches) {
          const total = matches.estimatedTotalHits ?? matches.hits.length;
          setMatchStats({
            count: total,
            capped: total >= MAX_HITS,
            sum: matches.hits.reduce(
              (sum, hit) => sum + Number(hit.contract_amount || 0),
              0
            ),
            fetched: matches.hits.length,
          });
        }
      } catch (err) {
        console.error('Stats error:', err);
      }
    };
    const timer = setTimeout(fetchStats, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps -- ORG_FILTER is config-derived

  // --- Derived Statistics ---
  const searching = query.trim() !== '';
  const period = [
    monthYear(cityStats?.start_date),
    monthYear(cityStats?.end_date),
  ]
    .filter(Boolean)
    .join(' – ');
  const stats = searching
    ? matchStats && {
        count: matchStats.capped
          ? `${MAX_HITS.toLocaleString()}+`
          : matchStats.count.toLocaleString(),
        total: matchStats.sum,
        average: matchStats.fetched ? matchStats.sum / matchStats.fetched : 0,
        totalNote: matchStats.capped
          ? `Sum of the first ${MAX_HITS.toLocaleString()} matching contracts`
          : 'Matching contracts',
        averageNote: 'Per matching contract',
        countNote: matchStats.capped
          ? `More than ${MAX_HITS.toLocaleString()} contracts match`
          : 'Matching contracts',
      }
    : cityStats && {
        count: cityStats.count.toLocaleString(),
        total: cityStats.total,
        average: cityStats.count ? cityStats.total / cityStats.count : 0,
        totalNote: period ? `Awarded ${period}` : 'All contracts on PhilGEPS',
        averageNote: 'Per contract',
        countNote: 'Contracts on PhilGEPS',
      };
  const pending = '…';

  // Meilisearch lists the first 1,000 matches; say so when there are more.
  const allMatches = searching ? totalHits : (cityStats?.count ?? totalHits);
  const listLabel =
    searching && totalHits >= MAX_HITS
      ? `${MAX_HITS.toLocaleString()}+ (first ${MAX_HITS.toLocaleString()} listed)`
      : allMatches > MAX_HITS
        ? `${allMatches.toLocaleString()} (newest ${MAX_HITS.toLocaleString()} listed)`
        : undefined;

  // --- Helpers ---
  const formatDate = (dateStr: string) =>
    dateStr
      ? new Date(dateStr).toLocaleDateString('en-PH', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : '-';

  const downloadCSV = () => {
    const headers = [
      'Reference',
      'Title',
      'Awardee',
      'Amount',
      'Date',
      'Status',
    ];
    const rows = results.map(r => [
      r.reference_id,
      `"${r.notice_title?.replace(/"/g, '""')}"`,
      `"${r.awardee_name?.replace(/"/g, '""')}"`,
      r.contract_amount,
      r.award_date,
      r.award_status,
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `philgeps-search-results.csv`;
    a.click();
  };

  return (
    <div className='animate-in fade-in mx-auto max-w-full space-y-8 px-4 pb-20 duration-500 md:px-8'>
      <ModuleHeader
        title='Procurement Transparency'
        description={`Real-time database of bids and awards from the ${lguLabels.fullName}.`}
      >
        <div className='flex w-full flex-col items-center gap-4 md:w-auto md:flex-row'>
          <SearchInput
            value={query}
            onChangeValue={value => {
              setQuery(value);
              setCurrentPage(1);
            }}
            placeholder='Search contracts...'
            className='w-full md:w-80'
          />
          <div className='flex shrink-0 gap-2'>
            <Button
              variant='outline'
              onClick={downloadCSV}
              className='h-11 px-3'
              title='Download CSV'
            >
              <Download className='h-4 w-4' />
            </Button>
          </div>
        </div>
      </ModuleHeader>

      {/* --- STATS GRID --- */}
      <CardGrid columns={4}>
        <StatCard
          icon={Tags}
          label='Categories'
          value={categories === null ? pending : categories.toLocaleString()}
          subtext={
            searching
              ? 'Business categories among matches'
              : 'Business categories'
          }
          iconBg='bg-kapwa-bg-surface-raised text-kapwa-text-strong'
        />

        <StatCard
          icon={Briefcase}
          label='Total Value'
          value={stats ? formatPesoAdaptive(stats.total).fullString : pending}
          subtext={stats?.totalNote}
          iconBg='bg-kapwa-green-50 text-kapwa-green-600'
        />

        <StatCard
          icon={TrendingUp}
          label='Average'
          value={stats ? formatPesoAdaptive(stats.average).fullString : pending}
          subtext={stats?.averageNote}
          iconBg='bg-kapwa-bg-brand-weak text-kapwa-text-brand'
        />

        <StatCard
          icon={FileText}
          label='Contracts'
          value={stats ? stats.count : pending}
          subtext={stats?.countNote}
          iconBg='bg-kapwa-bg-surface-raised text-kapwa-text-strong'
        />
      </CardGrid>

      {/* --- RESULTS TABLE --- */}
      {loading ? (
        <div className='space-y-4'>
          {[1, 2, 3, 4, 5].map(i => (
            <div
              key={i}
              className='bg-kapwa-bg-surface-raised h-16 animate-pulse rounded-xl'
            />
          ))}
        </div>
      ) : results.length === 0 ? (
        <EmptyState
          title='No Records Found'
          message='Try adjusting your search terms.'
          icon={Search}
        />
      ) : (
        <div className='border-kapwa-border-weak bg-kapwa-bg-surface overflow-hidden rounded-xl border shadow-sm'>
          <div className='overflow-x-auto'>
            <table className='w-full text-left text-sm'>
              <thead className='border-kapwa-border-weak bg-kapwa-bg-surface-raised text-kapwa-text-disabled border-b text-xs font-bold tracking-wider uppercase'>
                <tr>
                  <th className='hidden w-32 px-3 py-3 md:table-cell md:px-6 md:py-4'>
                    Ref ID
                  </th>
                  <th className='px-3 py-3 sm:px-6 sm:py-4'>Contract Title</th>
                  <th className='px-3 py-3 text-right sm:px-6 sm:py-4'>
                    Amount
                  </th>
                  <th className='hidden px-3 py-3 md:table-cell md:px-6 md:py-4'>
                    Date
                  </th>
                  <th className='px-3 py-3 text-center sm:px-6 sm:py-4'>
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className='divide-y divide-kapwa-border-weak'>
                {results.map(row => (
                  <tr
                    key={row.id}
                    className='group hover:bg-kapwa-bg-surface-raised/50 transition-colors'
                  >
                    <td className='group-hover:text-kapwa-text-brand text-kapwa-text-disabled hidden px-3 py-3 font-mono text-xs transition-colors md:table-cell md:px-6 md:py-4'>
                      {row.reference_id}
                    </td>
                    <td className='px-3 py-3 sm:px-6 sm:py-4'>
                      <p
                        className='text-kapwa-text-strong line-clamp-2 leading-snug font-bold'
                        title={row.notice_title}
                      >
                        {row.notice_title}
                      </p>
                      <div className='mt-1 flex flex-wrap items-center gap-2'>
                        <Badge
                          variant={getBusinessCategoryBadgeVariant(
                            row.business_category
                          )}
                          className='max-w-full text-[9px] sm:h-4 sm:px-1.5 sm:py-0'
                        >
                          <span className='truncate max-w-[100px] sm:max-w-[150px]'>
                            {row.business_category}
                          </span>
                        </Badge>
                        {row.awardee_name && (
                          <span
                            className='text-kapwa-text-disabled max-w-[150px] truncate text-xs sm:max-w-[200px]'
                            title={row.awardee_name}
                          >
                            • {row.awardee_name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className='text-kapwa-text-strong px-3 py-3 text-right font-mono font-bold sm:px-6 sm:py-4'>
                      {formatPesoAdaptive(row.contract_amount).fullString}
                    </td>
                    <td className='text-kapwa-text-support hidden px-3 py-3 text-xs whitespace-nowrap md:table-cell md:px-6 md:py-4'>
                      {formatDate(row.award_date)}
                    </td>
                    <td className='px-3 py-4 text-center sm:px-6'>
                      <Badge
                        variant={getAwardStatusBadgeVariant(row.award_status)}
                        className='max-w-full text-[10px]'
                      >
                        <span className='truncate max-w-[80px] sm:max-w-[120px] inline-block align-bottom'>
                          {row.award_status}
                        </span>
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            resultsPerPage={resultsPerPage}
            totalItems={Math.min(totalHits, MAX_HITS)}
            totalLabel={listLabel}
            onPageChange={setCurrentPage}
            onResultsPerPageChange={limit => {
              setResultsPerPage(limit);
              setCurrentPage(1);
            }}
          />
        </div>
      )}

      {/* --- EXTERNAL LINKS FOOTER --- */}
      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        {/* Link 1: Local Analytics */}
        <div className='hover:border-kapwa-border-brand border-kapwa-border-weak bg-kapwa-bg-surface flex h-full flex-col justify-between rounded-xl border p-6 shadow-sm transition-all'>
          <div className='mb-4 flex items-start gap-4'>
            <div className='bg-kapwa-blue-50 text-kapwa-blue-600 shrink-0 rounded-xl p-3'>
              <BarChart3 className='h-6 w-6' />
            </div>
            <div>
              <h4 className='text-kapwa-text-strong mb-1 font-bold'>
                Advanced Analytics
              </h4>
              <p className='text-kapwa-text-disabled text-xs leading-relaxed'>
                View detailed spending charts, top supplier breakdowns, and
                historical procurement trends for {lguLabels.name}.
              </p>
            </div>
          </div>
          <a
            href={orgDashboardUrl}
            target='_blank'
            rel='noreferrer'
            className='text-kapwa-text-inverse bg-kapwa-brand-600 hover:bg-kapwa-brand-700 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-colors'
          >
            View {lguLabels.name} Charts <ExternalLink className='h-3 w-3' />
          </a>
        </div>

        {/* Link 2: National Comparison */}
        <div className='hover:border-kapwa-border-brand border-kapwa-border-weak bg-kapwa-bg-surface flex h-full flex-col justify-between rounded-xl border p-6 shadow-sm transition-all'>
          <div className='mb-4 flex items-start gap-4'>
            <div className='text-kapwa-text-inverse bg-kapwa-brand-600 shrink-0 rounded-xl p-3'>
              <Building2 className='h-6 w-6' />
            </div>
            <div>
              <h4 className='text-kapwa-text-strong mb-1 font-bold'>
                Transparency Dashboard
              </h4>
              <p className='text-kapwa-text-disabled text-xs leading-relaxed'>
                Access the full Philippine procurement database to compare local
                spending against national averages.
              </p>
            </div>
          </div>
          <a
            href='https://transparency.bettergov.ph/procurement'
            target='_blank'
            rel='noreferrer'
            className='text-kapwa-text-inverse bg-kapwa-brand-600 hover:bg-kapwa-brand-700 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-colors'
          >
            View Dashboard <ExternalLink className='h-3 w-3' />
          </a>
        </div>
      </div>
    </div>
  );
}
