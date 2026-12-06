import { MapPinned, Trophy, Users, Wallet } from 'lucide-react';

import {
  SidebarContainer,
  SidebarItem,
} from '@/components/navigation/SidebarNavigation';

import { lguLabels } from '@/lib/lguLabels';

export default function StatisticsSidebar() {
  const sections = [
    {
      path: '/statistics',
      label: 'Demographics',
      icon: Users,
      description: 'Population by barangay',
    },
    {
      path: '/statistics/area-profile',
      label: 'Area Profile',
      icon: MapPinned,
      description: 'Schools, health, air, housing',
    },
    {
      path: '/statistics/competitiveness',
      label: 'Competitiveness',
      icon: Trophy,
      description: 'CMCI Index & rankings',
    },
    {
      path: '/statistics/municipal-income',
      label: `${lguLabels.adjective} Income`,
      icon: Wallet,
      description: 'Revenue sources',
    },
  ];

  return (
    <SidebarContainer title='City Statistics'>
      <ul className='space-y-1'>
        {sections.map(section => (
          <SidebarItem key={section.path} {...section} />
        ))}
      </ul>
    </SidebarContainer>
  );
}
