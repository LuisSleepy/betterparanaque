import { ExternalLink } from 'lucide-react';

import { cn } from '@/lib/utils';
import { formatRetrievedAt, placecheck } from '@/lib/placecheck';

interface PlaceCheckSourceProps {
  /** What the figures above are, e.g. "PSA 2020 Census of Population and Housing" */
  primarySource?: string;
  className?: string;
  /** Show PlaceCheck's open-data licence (only true when every figure is from its CC BY files) */
  showLicense?: boolean;
}

/**
 * Attribution line required by PlaceCheck's CC BY 4.0 open data:
 * credits the original publisher and PlaceCheck for the conversion.
 */
export function PlaceCheckSource({
  primarySource = 'Philippine Statistics Authority (PSA), 2020 Census of Population and Housing',
  className,
  showLicense = true,
}: PlaceCheckSourceProps) {
  return (
    <p
      className={cn(
        'text-kapwa-text-disabled text-xs leading-relaxed',
        className
      )}
    >
      Source: {primarySource}, via{' '}
      <a
        href={placecheck.city.placecheckUrl}
        target='_blank'
        rel='noreferrer'
        className='text-kapwa-text-link inline-flex items-center gap-0.5 underline-offset-2 hover:underline'
      >
        PlaceCheck (BetterGov.PH)
        <ExternalLink aria-hidden='true' className='h-3 w-3' />
        <span className='sr-only'>(opens in a new tab)</span>
      </a>
      {showLicense && `, ${placecheck.meta.license}`}. Last updated{' '}
      {formatRetrievedAt()}.
    </p>
  );
}
