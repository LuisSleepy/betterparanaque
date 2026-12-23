## About Better Parañaque

Better Parañaque is a community-built, open-source portal for the City of Parañaque. It aims to make the city government's services, officials, legislation and finances easier to find, read and check, especially on a phone.

It is a fork of [BetterLB](https://github.com/BetterLosBanos/betterlb), the Los Baños portal built on [BetterGov.ph](https://bettergov.ph), and is being adapted for Parañaque. See [Adaptation Status](README.md#adaptation-status) for what is done and what is still in progress.

## What it does

- A public services directory, being rebuilt from the city's own Citizen's Charter
- A government directory of city departments, barangays and elected officials, from paranaque.gov.ph
- A transparency portal: financial performance (BLGF), budget against actual spending (COA), full disclosure reports, procurement (PhilGEPS) and national infrastructure projects (DPWH)
- City statistics: population, area profile, competitiveness and income
- English and Filipino, and a mobile-first design

## How it's built

- React 19, TypeScript (strict mode) and Vite
- Tailwind CSS v4 with the Kapwa design system
- Cloudflare Pages and Pages Functions, with D1 for legislative data
- Meilisearch (BetterGov's shared instance) and Fuse.js for search
- Data scripts in Node.js and Python under `scripts/`

## What's next

- Rebuild the services directory from Parañaque's Citizen's Charter
- Connect the legislative portal to the City Council's own records
- Move deployment to this project's own Cloudflare account
