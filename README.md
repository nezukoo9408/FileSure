# FileSure Company Search

A responsive, client-side React web application for searching, filtering, sorting, inspecting, and exporting registered Indian company records from the supplied `companies.csv` dataset.

## Overview

FileSure Company Search loads the supplied CSV dataset directly in the browser and presents a modern, bright-lavender SaaS company intelligence workspace (`#FCFAFF` page background, `#FFFFFF` surfaces, `#F5EDFF` soft lilac tint, `#B47AFF`–`#9857EB` lavender accents, `#4B246B` deep plum, `#282235` main text, `#E9DDF4` borders, and `#F3A66B` warm accents).

The layout consists of four coordinated areas:
1. **Top navigation** (`Search`, `Exports`, contextual `New search`, live dataset record indicator, and collapsible mobile menu)
2. **Search hero section** with prominent search bar, live autocomplete suggestions, and genuine `localStorage`-persisted recent searches
3. **Dataset statistics strip** computed dynamically from the loaded CSV (total companies, unique states, status count, active count, searchable & old-name counts)
4. **Company discovery workspace** (responsive 3/2/1-column card grid, synchronised table view, compact filter/sort toolbar with removable chips, and dedicated Exports workspace) plus an **expandable right-side company details drawer** (with `Escape` to close and mobile full-width sheet)

All company counts, filter options, search results, suggestions, detail views, and CSV exports are derived strictly from the loaded `companies.csv` file. No fabricated records, backend services, or unsupported company attributes are introduced.

## Features

- **Multi-field company search**
  - Search by registered company name (`name`)
  - Search by previous company name (`old_name`) with clear visual attribution when matched via a former name
  - Search by company number / CIN (`company_number`) treated strictly as a string identifier (preserving leading zeros)
- **Normalised & typo-tolerant matching**
  - Case-, whitespace-, and punctuation-insensitive normalisation (e.g., parentheses in `(India)`)
  - Legal abbreviation equivalence (`Pvt` ↔ `Private`, `Ltd` ↔ `Limited`)
  - Exact, prefix, partial substring, word-order-insensitive token matching, and bounded optimal-string-alignment (Damerau–Levenshtein) fuzzy matching
  - Short-query safeguards (no fuzzy matching on 1–2 character tokens)
  - Deterministic ranking that places exact CIN matches first, followed by exact name, exact previous name, partial CIN, prefix, partial, token, and approximate matches
- **Autocomplete suggestions & no-results recovery**
  - Keyboard-navigable (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`) live suggestions derived from actual records
  - Helpful empty state showing whether active filters hid matching records (with one-click filter reset) or surfacing genuinely close candidates from the dataset
- **Filtering & sorting**
  - Dynamic **State** and **Company status** filters populated directly from unique values in `companies.csv`
  - Filters combine with active search queries without clearing either state
  - Active filter chips with individual remove actions and a **Clear filters** control
  - Non-mutating sorting across relevance, company name, CIN, incorporation date (actual UTC date comparison), paid-up capital (numeric INR comparison), state, and status
- **Dual result views & details panel**
  - Synchronised **Card** and **Table** views operating on the exact same filtered/sorted result set
  - Distinct cards/rows for companies sharing identical registered names (keyed by unique `company_number`)
  - Right-hand **Company details** panel displaying actual dataset fields, copy-to-clipboard CIN button, highlighted previous name when present, and automatic clearing if filtering removes the selected record
- **RFC 4180 CSV export**
  - One-click **Export CSV** for the currently displayed/filtered results (reflecting active search, filters, and sort order)
  - Dedicated **Exports** view offering both filtered-results export and full-dataset export
  - Proper quoting and escaping for commas, quotes, and line breaks with confirmation toast feedback
- **Navigation & responsiveness**
  - Working sidebar views (**Search**, **Companies** directory table view, **Filters** focus shortcut, **Exports** panel), **New Search** reset button, and `localStorage`-persisted **Recent searches** (empty until real searches are run)
  - Responsive desktop 3-panel layout, tablet slide-over details drawer, and mobile collapsible navigation drawer
  - Accessible semantic HTML, labels, ARIA states, and visible keyboard focus indicators

## Technology Stack

- **Framework**: React 18 (`react`, `react-dom`)
- **Build tool**: Vite 6 (`vite`, `@vitejs/plugin-react`)
- **Styling**: Plain CSS with custom design tokens (`src/index.css`)
- **Data parsing, search & export**: Native JavaScript (`src/utils/companySearch.js`) — no external CSV, fuzzy-search, icon, routing, or state-management libraries

## Project Structure

```text
FileSure/
├── public/
│   └── companies.csv          # Static copy served by Vite at /companies.csv
├── src/
│   ├── components/
│   │   ├── Sidebar.jsx            # Horizontal top navigation & collapsible mobile menu
│   │   ├── SearchBar.jsx          # Hero search bar, intent feedback, typo suggestions
│   │   ├── FilterPanel.jsx        # Compact icon-adorned filter/sort bar & removable chips
│   │   ├── CompanyResults.jsx     # Card grid, table view, Why this match?, Compare controls
│   │   ├── CompanyDetails.jsx     # Expandable right-side slide-over drawer + copy CIN
│   │   └── CompanyComparison.jsx  # Side-by-side comparison modal with diff highlighting
│   ├── utils/
│   │   └── companySearch.js   # CSV parser, normalisation, search/ranking, sort, export
│   ├── App.jsx                # Single-source-of-truth state coordinator
│   ├── main.jsx               # React entry point
│   └── index.css              # Design tokens, layout, components, responsive styles
├── companies.csv              # Original supplied dataset (preserved untouched)
├── index.html                 # HTML entry document
├── package.json
├── package-lock.json
├── vite.config.js
├── README.md
└── .gitignore
```

## Dataset

- **Filename**: `companies.csv` (copied verbatim to `public/companies.csv` for browser fetching and production builds)
- **Record count**: `600` companies (`601` lines including header row)
- **Columns**:
  - `company_number` — 21-character unique CIN identifier (600 unique values)
  - `name` — Registered company name (424 unique names; 132 duplicate names up to 5 companies sharing a name)
  - `old_name` — Optional previous company name (90 populated, 510 empty)
  - `state` — Indian state/UT (10 unique values: Delhi, Gujarat, Karnataka, Kerala, Maharashtra, Rajasthan, Tamil Nadu, Telangana, Uttar Pradesh, West Bengal)
  - `incorporated` — Incorporation date in ISO `YYYY-MM-DD` format (range: `1985-01-05` to `2024-12-17`)
  - `status` — Company status (4 unique values: Active, Amalgamated, Strike Off, Under Liquidation)
  - `paid_up_capital_inr` — Paid-up capital in INR (range: `200000` to `49900000`)
- **Loading & missing values**: Fetched once via `fetch('/companies.csv')` and parsed once with an RFC 4180 parser. Empty optional values (such as `old_name`) are handled cleanly as omitted sections or neutral `—` / `Not available` placeholders. Malformed rows are skipped with a console warning rather than corrupting valid records.

## Search Implementation

All search logic lives as pure, deterministic functions in `src/utils/companySearch.js`:

1. **Normalisation**: Lowercases text, trims and collapses whitespace, normalises punctuation (`(`, `)`, `.`, `,`, `-`, `_`, `/`, `&`), and computes a secondary legal-suffix-expanded form (`pvt` → `private`, `ltd` → `limited`). Original source values are preserved for display and export.
2. **Ranking tiers** (highest priority first):
   1. Exact company number (CIN)
   2. Exact registered name (normalised, then abbreviation-expanded)
   3. Exact previous name (normalised, then abbreviation-expanded)
   4. Partial CIN match (length ≥ 3 with digits/CIN shape) & registered name prefix match
   5. Previous name prefix match
   6. Registered name substring & multi-token match (word-order tolerant)
   7. Previous name substring & multi-token match
   8. Approximate/fuzzy registered name (or full-CIN) match using bounded optimal-string-alignment Levenshtein distance
   9. Approximate/fuzzy previous name match
3. **Tie-breaking**: Within equal tier and score, results sort deterministically by company name (A–Z) and then `company_number` (A–Z).
4. **Fuzzy guardrails**: Tokens of length ≤ 2 never fuzzy-match, and pure generic legal words (`private`, `limited`, `india`, etc.) do not trigger fuzzy floods.

## FileSure Intelligence

FileSure Intelligence extends the application with three algorithm-driven, deterministic client-side capabilities powered purely by JavaScript and `companies.csv` (no external AI APIs, LLMs, or backend services):

### Explainable Smart Search
- Every matched result exposes the actual match category, matched field (`Company number (CIN)`, `Registered company name`, or `Previous company name`), exact matched source value, plain-English explanation, and deterministic ranking tier note via `getMatchExplanation` in `src/utils/companySearch.js`.
- Click **Why this match?** on any matched card or table row to inspect its explanation without altering result order, counts, or exports. No fabricated similarity percentages are displayed.
- Supported match categories: `Exact company number`, `Exact registered name`, `Previous company name`, `Partial company number`, `Name prefix match`, `Partial name match`, `Token match`, `Approximate CIN match`, `Approximate match`, and `Approximate previous name`.

### Similar Company Comparison
- Select **2 to 3 companies** using the **Compare** control on cards or the leading checkbox column in Table view. Selections use unique `company_number` (CIN) identifiers, persist across Cards ↔ Table switches, prevent selecting a 4th company with clear feedback, and never alter search state or CSV exports.
- The **Compare selected companies** modal displays only actual dataset fields (`name`, `company_number`, `old_name`, `state`, `incorporated`, `status`, `paid_up_capital_inr`).
- Identical and differing rows are indicated with **both** subtle background tinting and explicit text/icon tags (`Same` / `Different`). Companies sharing an identical registered name (there are `132` duplicate-name groups across `600` records) display a clear CIN disambiguation badge.

### Intelligent Search Suggestions
- Deterministic intent classification (`classifySearchIntent`) surfaces a contextual search-type pill below the search field (`Searching by CIN`, `Searching by partial CIN`, `Searching previous company names`, `Looking for approximate matches`, or `Searching company names`).
- When a query triggers fuzzy-only matches, the interface offers a clickable **`Did you mean <term>?`** suggestion derived from the closest real words in the dataset without auto-replacing user input.
- Autocomplete highlights matching substrings, marks previous-name hits with `"Found through a previous company name."`, and preserves full keyboard accessibility (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`).

## CSV Export

- Uses the exact original dataset column order (`company_number`, `name`, `old_name`, `state`, `incorporated`, `status`, `paid_up_capital_inr`).
- Escapes commas, double quotes, and newlines per RFC 4180.
- Preserves original string values including CINs.
- Filenames include the export scope, sanitized active query/filter terms (when exporting filtered results), and current date (e.g., `filesure-search-results-bluepeak-maharashtra-2026-12-30.csv`).
- Disabled when the displayed result list is empty.

## Installation

```bash
npm install
```

## Running Locally

```bash
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

## Building for Production

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Usage

1. Type a registered name, previous name, CIN, partial fragment, or slightly misspelled name into the main search bar.
2. Use the live suggestions dropdown (mouse or arrow keys + Enter) to jump directly to a matching company.
3. Combine **State** and **Company status** filters with your search query, and change **Sort by** as needed.
4. Switch between **Cards** and **Table** views using the toolbar toggle inside the unified Search workspace.
5. Click any company to open its full dataset record in the **Company details** panel and optionally copy its CIN.
6. Click **Export CSV** in the results toolbar (or open **Exports** in the sidebar) to download matching results or the full dataset.
7. Click **New Search** in the sidebar to reset the query, filters, sort order, and selection.

## Deployment

This is a static Vite frontend compatible with Vercel, Netlify, or any static host:

- **Framework preset**: Vite
- **Build command**: `npm run build`
- **Output directory**: `dist`

`public/companies.csv` is automatically copied into `dist/companies.csv` during build and served from `/companies.csv`.

*(No live deployment URL has been created yet — add the verified URL here after deploying.)*

## Known Limitations

- The dataset is static and loaded client-side from `companies.csv`; there is no backend database or live government registry sync.
- Automated visual/browser E2E tests (e.g., Playwright/Cypress) were not added to keep dependencies minimal; core data parsing, search ranking, filtering, sorting, and CSV export logic were verified via Node.js assertions, and production serving was smoke-tested via `vite preview`.
- Git repository initialization, GitHub push, public deployment, and genuine AI transcript exports into `ai-chats/` remain to be completed externally.
