# Contributing to Better Parañaque

Thank you for your interest in contributing! We welcome developers, designers, writers, and anyone passionate about better government transparency for the City of Parañaque.

Better Parañaque is a fork of [BetterLB](https://github.com/BetterLosBanos/betterlb). Some pages still carry Los Baños data: see [Adaptation Status](README.md#adaptation-status) in the README.

---

## Quick Start

1. **Get the code**

   Team members with write access clone the repository directly:

   ```bash
   git clone https://github.com/LuisSleepy/betterparanaque
   cd betterparanaque
   npm install
   ```

   Everyone else forks it on GitHub first, then clones their fork.

2. **Create a branch from an up-to-date `main`**

   ```bash
   git switch main
   git pull --ff-only origin main
   git switch -c feature/your-feature-name
   ```

3. **Make Changes**
   - Follow the code patterns below
   - Test your changes
   - Start each commit message with a gitmoji (see Commit Messages below)

4. **Push and open a pull request**

   ```bash
   git push -u origin feature/your-feature-name
   ```

   - Target the `main` branch
   - Fill in the pull request template
   - Link related issues

---

## Branching and Merging

`main` is protected: nobody pushes to it directly, and every change goes through a pull request.

### Branch names

Use a prefix that matches the kind of change, then a short kebab-case description:

| Prefix      | Use for                                   |
| ----------- | ----------------------------------------- |
| `feature/`  | New pages, features or data sets          |
| `fix/`      | Bug fixes and data corrections            |
| `chore/`    | Tooling, dependencies, repository setup   |
| `docs/`     | Documentation only                        |
| `refactor/` | Code changes that don't change behavior   |

Example: `feature/barangay-budget-table`, `fix/mobile-menu-toggle`.

### Pull request rules

- Keep each pull request focused on one change. Smaller pull requests get reviewed faster.
- At least one approving review is required. Code owners (see `.github/CODEOWNERS`) are asked to review automatically.
- CI checks (code quality, tests, JSON schema validation) must pass.
- Your branch must be up to date with `main`. If `main` has moved on, update your branch:

  ```bash
  git fetch origin
  git rebase origin/main
  git push --force-with-lease
  ```

  Only force-push your own feature branches, never `main` or a branch someone else is working on.

- Resolve all review conversations before merging.
- Pull requests are **squash-merged**, so the pull request title becomes the single commit on `main`. Give it a gitmoji title too.
- The branch is deleted after merging. Start your next change from a fresh `main`.

### Before you start something big

Open an issue first, or comment on an existing one, so two people don't build the same thing.

---

## Code Conventions

### Commit Messages

Start the first line with a [gitmoji](https://gitmoji.dev) shortcode, a colon,
then a short lowercase description. Pull request titles use the same format.

```
:<gitmoji>:: <short description>

Common gitmojis:
:sparkles:          New feature
:bug:               Bug fix
:memo:              Documentation
:lipstick:          UI and style changes
:recycle:           Refactoring
:white_check_mark:  Adding or updating tests
:wrench:            Configuration
:arrow_up:          Dependency upgrades
:lock:              Security fixes

Examples:
:sparkles:: add search filter by category
:bug:: correct mobile menu toggle
:memo:: update setup instructions
```

commitlint checks this format when you commit (via Husky).

### Code Style

- **Prettier** auto-formats on commit (via Husky)
- **ESLint** enforces rules (max warnings = 0)
- **TypeScript** strict mode enabled

### Design System (Kapwa)

**Always use semantic tokens, never raw colors:**

```tsx
// ✅ Correct
<div className="bg-kapwa-surface text-kapwa-text-strong">

// ❌ Wrong
<div className="bg-blue-500 text-white">
```

### Component Guidelines

- **Keep components under 200 lines** - split if larger
- **Extract complex logic to hooks** - keeps components clean
- **Use barrel exports** - `index.ts` in component folders
- **Document exports** - JSDoc comments on public APIs

```tsx
// src/components/example/index.ts
export { Example } from './Example';
export type { ExampleProps };
```

---

## Development Workflow

### Setup

```bash
# Use correct Node version
nvm use  # or fnm use

# Install dependencies
npm install

# Prepare data files
python3 scripts/merge_services.py

# Start dev server
npm run dev
```

### Testing

```bash
# Run unit tests once (what CI runs)
npm run test -- --run

# Type-check
npx tsc --noEmit

# Run E2E tests
npm run test:e2e

# Run specific test file
npx playwright test services.spec.ts

# Run with debug mode
npx playwright test --debug

# Check linting
npm run lint

# Format code
npm run format
```

**Note:** E2E tests use Playwright with shared utilities in `e2e/utils/` for common testing patterns like semantic token validation.

### Pre-commit Hooks

Husky runs automatically:
- **Prettier** formats code
- **ESLint** checks quality
- **Kapwa token check** prevents raw colors in component files
- **commitlint** checks the gitmoji commit message format

Don't skip the hooks with `--no-verify`: CI runs the same checks and will fail the pull request.

### Testing Utilities

The project includes shared E2E testing utilities in `e2e/utils/`:

- **`kapwa.ts`** - Semantic token validation helper that enforces Kapwa design token usage
  - `assertKapwaTokens()` - Validates no raw Tailwind colors are used
  - Automatically excludes code examples from validation

These utilities help maintain design system consistency across the application.

---

## Project Patterns

### Data Fetching

```tsx
// Static data - direct import
import services from '@/data/services.json';

// Dynamic data - API endpoint
const response = await fetch('/api/legislation/documents');
```

### Custom Hooks

```tsx
// Extract complex logic to hooks
function useServiceData(slug: string) {
  const [data, setData] = useState(null);
  // ... logic
  return { data, loading, error };
}
```

### Page Structure

```tsx
// Standard page pattern
export default function PageName() {
  // 1. Hooks first
  const { data } = useData();

  // 2. Early returns
  if (!data) return <Loading />;

  // 3. Render
  return (
    <PageLayout>
      <PageHeader>...</PageHeader>
      <Content>...</Content>
    </PageLayout>
  );
}
```

---

## Common Tasks

### Adding a New Service

1. Update service data in `src/data/citizens-charter/`
2. Run `python3 scripts/merge_services.py`
3. Test the service detail page

### Adding a New Page

1. Create file in `src/pages/your-page/`
2. Add route in `src/App.tsx`
3. Add navigation link if needed
4. Add E2E test in `e2e/`

### Updating LGU Config

Edit `config/lgu.config.json` - changes apply automatically.

---

## Pull Request Guidelines

### Before Submitting

- [ ] Branch is up to date with `main`
- [ ] Unit tests pass (`npm run test -- --run`)
- [ ] E2E tests pass (`npm run test:e2e`)
- [ ] No type errors (`npx tsc --noEmit`)
- [ ] No linting errors (`npm run lint`)
- [ ] Code is formatted (`npm run format`)
- [ ] Commits and the PR title start with a gitmoji
- [ ] New or changed data links to its official source
- [ ] No secrets, API keys or personal data are committed

### PR Description

Opening a pull request on GitHub fills in the template from `.github/pull_request_template.md`. Fill in each section, and delete the ones that don't apply.

---

## Getting Help

- **Issues:** [github.com/LuisSleepy/betterparanaque/issues](https://github.com/LuisSleepy/betterparanaque/issues)
- **Upstream project:** [BetterLB](https://github.com/BetterLosBanos/betterlb), for questions about the shared codebase

---

## License

By contributing, you agree that your code will be released under the [Creative Commons CC0](https://creativecommons.org/publicdomain/zero/1.0/) license.

---

**Thank you for contributing to Better Parañaque!** 🇵🇭
