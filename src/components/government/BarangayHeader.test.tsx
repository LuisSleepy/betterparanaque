import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { BarangayHeader } from './BarangayHeader';

it('links each barangay number and keeps its display format', () => {
  const trunkline = ['(02) 8833-7469', '(02) 8822-1592'];
  render(
    <BarangayHeader barangay={{ barangay_name: 'MERVILLE', trunkline }} />
  );

  expect(screen.getByRole('link', { name: trunkline[0] })).toHaveAttribute(
    'href',
    'tel:0288337469'
  );
  expect(screen.getByRole('link', { name: trunkline[1] })).toHaveAttribute(
    'href',
    'tel:0288221592'
  );
});
