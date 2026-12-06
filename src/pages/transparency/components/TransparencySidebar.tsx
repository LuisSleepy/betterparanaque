import { CreditCard, FileCheck, Hammer, Scale, Truck } from 'lucide-react';

import {
  SidebarContainer,
  SidebarItem,
} from '@/components/navigation/SidebarNavigation';

const sections = [
  {
    name: 'Budget & Finances',
    slug: 'financial',
    icon: CreditCard,
  },
  {
    name: 'Budget vs Actual',
    slug: 'budget-vs-actual',
    icon: Scale,
  },
  {
    name: 'Full Disclosure',
    slug: 'disclosure',
    icon: FileCheck,
  },
  {
    name: 'Procurement',
    slug: 'procurement',
    icon: Hammer,
  },
  {
    name: 'DPWH Projects',
    slug: 'infrastructure',
    icon: Truck,
  },
];

export default function TransparencySidebar() {
  return (
    <SidebarContainer title='Transparency'>
      {sections.map(section => (
        <SidebarItem
          key={section.slug}
          label={section.name}
          icon={section.icon}
          path={`${section.slug}`}
        />
      ))}
    </SidebarContainer>
  );
}
