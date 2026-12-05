import { useEffect } from 'react';

import { config } from '@/lib/lguConfig';

export default function Discord() {
  useEffect(function () {
    // No Discord invite configured: send visitors to the contact page instead.
    window.location.assign(config.portal.discordUrl || '/contact');
  }, []);
  return <h1>Redirecting to {config.portal.name} Discord Invite Link...</h1>;
}
