import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Sidebar from './components/Sidebar.jsx';
import SearchBar from './components/SearchBar.jsx';
import FilterPanel from './components/FilterPanel.jsx';
import CompanyResults from './components/CompanyResults.jsx';
import CompanyDetails from './components/CompanyDetails.jsx';
import CompanyComparison from './components/CompanyComparison.jsx';
import {
  CSV_HEADERS,
  parseCompaniesCsv,
  searchCompanies,
  getCloseSuggestions,
  classifySearchIntent,
  getDuplicateNameSummary,
  filterResults,
  sortResults,
  getFilterOptions,
  buildCsv,
  downloadCsv,
  sanitizeFilenamePart,
} from './utils/companySearch.js';

const RECENT_SEARCHES_KEY = 'filesure_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;
const MAX_COMPARE_COMPANIES = 3;

function loadRecentSearches() {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === 'string' && item.trim()).slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [records, setRecords] = useState([]);
  const [csvHeaders, setCsvHeaders] = useState(CSV_HEADERS);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [query, setQuery] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [userPickedSort, setUserPickedSort] = useState(false);

  const [activeNav, setActiveNav] = useState('search');
  const [viewMode, setViewMode] = useState('cards');
  const [selectedCin, setSelectedCin] = useState('');
  const [compareCins, setCompareCins] = useState([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [expandedExplanationCin, setExpandedExplanationCin] = useState('');
  const [toast, setToast] = useState(null);
  const [recentSearches, setRecentSearches] = useState(loadRecentSearches);

  const searchInputRef = useRef(null);
  const stateSelectRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchDataset = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const response = await fetch('/companies.csv', { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`Could not retrieve companies.csv (HTTP ${response.status}).`);
      }
      const csvText = await response.text();
      const parsed = parseCompaniesCsv(csvText);
      setRecords(parsed.records);
      setCsvHeaders(parsed.headers);
    } catch (err) {
      setLoadError(
        err?.message || 'An unexpected error occurred while reading the company dataset.'
      );
      setRecords([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDataset();
  }, [fetchDataset]);

  const hasQuery = Boolean(query.trim());
  const hasFilters = Boolean(selectedState || selectedStatus);
  const hasActiveState = hasQuery || hasFilters || Boolean(selectedCin);

  const effectiveSort = hasQuery
    ? userPickedSort
      ? sortBy
      : 'relevance'
    : sortBy === 'relevance'
      ? 'name-asc'
      : sortBy;

  const filterOptions = useMemo(() => getFilterOptions(records), [records]);

  const datasetStats = useMemo(() => {
    let activeCount = 0;
    let previousNameCount = 0;
    for (let i = 0; i < records.length; i++) {
      if (records[i].status === 'Active') activeCount++;
      if (records[i].old_name && records[i].old_name.trim()) previousNameCount++;
    }
    return {
      totalCompanies: records.length,
      uniqueStates: filterOptions.states.length,
      statusCount: filterOptions.statuses.length,
      activeCount,
      previousNameCount,
    };
  }, [records, filterOptions]);

  const searchMatches = useMemo(
    () => searchCompanies(records, query),
    [records, query]
  );

  const searchIntent = useMemo(
    () => classifySearchIntent(query, searchMatches),
    [query, searchMatches]
  );

  const duplicateSummary = useMemo(
    () => getDuplicateNameSummary(records),
    [records]
  );

  const comparedCompanies = useMemo(() => {
    if (compareCins.length === 0) return [];
    const byCin = new Map(records.map((r) => [r.company_number, r]));
    return compareCins.map((cin) => byCin.get(cin)).filter(Boolean);
  }, [records, compareCins]);

  const filteredMatches = useMemo(
    () =>
      filterResults(searchMatches, {
        state: selectedState,
        status: selectedStatus,
      }),
    [searchMatches, selectedState, selectedStatus]
  );

  const displayedResults = useMemo(
    () => sortResults(filteredMatches, effectiveSort, hasQuery),
    [filteredMatches, effectiveSort, hasQuery]
  );

  const liveSuggestions = useMemo(() => {
    if (query.trim().length < 2) return [];
    return searchMatches.slice(0, 6);
  }, [searchMatches, query]);

  const closeSuggestions = useMemo(() => {
    if (!hasQuery || displayedResults.length > 0) return [];
    return getCloseSuggestions(records, query, 5);
  }, [hasQuery, displayedResults.length, records, query]);

  // Keep selected company strictly synchronized with displayed results
  const selectedItem = useMemo(() => {
    if (!selectedCin) return null;
    return (
      displayedResults.find((item) => item.company.company_number === selectedCin) || null
    );
  }, [displayedResults, selectedCin]);

  useEffect(() => {
    if (selectedCin && !selectedItem && !isLoading) {
      setSelectedCin('');
    }
  }, [selectedCin, selectedItem, isLoading]);

  // Collapse stale explanation panels when query changes
  useEffect(() => {
    setExpandedExplanationCin('');
  }, [query]);

  // Remove any compare CINs that no longer exist in the loaded dataset
  useEffect(() => {
    if (isLoading || compareCins.length === 0) return;
    const validSet = new Set(records.map((r) => r.company_number));
    const next = compareCins.filter((cin) => validSet.has(cin));
    if (next.length !== compareCins.length) {
      setCompareCins(next);
    }
  }, [records, isLoading, compareCins]);

  function handleToggleCompare(cin) {
    setCompareCins((prev) => {
      if (prev.includes(cin)) {
        return prev.filter((item) => item !== cin);
      }
      if (prev.length >= MAX_COMPARE_COMPANIES) {
        showToast(
          `You can compare up to ${MAX_COMPARE_COMPANIES} companies at a time. Remove one to add another.`,
          'error'
        );
        return prev;
      }
      return [...prev, cin];
    });
  }

  function handleClearCompare() {
    setCompareCins([]);
    setIsCompareOpen(false);
  }

  function handleToggleExplanation(cin) {
    setExpandedExplanationCin((prev) => (prev === cin ? '' : cin));
  }

  function handleApplyCorrection(term) {
    setQuery(term);
    setUserPickedSort(false);
    saveRecentSearch(term);
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  }

  function handleOpenDuplicateExample() {
    if (!duplicateSummary.exampleName) return;
    setSelectedState('');
    setSelectedStatus('');
    setQuery(duplicateSummary.exampleName);
    setUserPickedSort(false);
    saveRecentSearch(duplicateSummary.exampleName);
    window.setTimeout(() => {
      document.querySelector('.discovery-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  const saveRecentSearch = useCallback((rawTerm) => {
    const cleaned = rawTerm.trim();
    if (cleaned.length < 2) return;
    setRecentSearches((prev) => {
      const next = [
        cleaned,
        ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  function handleClearRecentSearches() {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function handleQueryChange(nextQuery) {
    setQuery(nextQuery);
    if (!nextQuery.trim() && sortBy === 'relevance') {
      setSortBy('name-asc');
      setUserPickedSort(false);
    }
  }

  function handleCommitSearch(term) {
    const cleaned = term.trim();
    if (cleaned) {
      saveRecentSearch(cleaned);
    }
    if (activeNav === 'exports') {
      setActiveNav('search');
    }
  }

  function handleSelectSuggestion(item) {
    const c = item.company;
    const term = item.matchedField === 'old_name' && c.old_name ? c.old_name : c.name;
    setQuery(term);
    setSelectedCin(c.company_number);
    saveRecentSearch(term);
    if (activeNav === 'exports') {
      setActiveNav('search');
    }
  }

  function handleSelectCloseSuggestion(item) {
    const c = item.company;
    if (
      (selectedState && c.state !== selectedState) ||
      (selectedStatus && c.status !== selectedStatus)
    ) {
      setSelectedState('');
      setSelectedStatus('');
    }
    const term = item.matchedField === 'old_name' && c.old_name ? c.old_name : c.name;
    setQuery(term);
    setSelectedCin(c.company_number);
    saveRecentSearch(term);
  }

  function handleClearFilters() {
    setSelectedState('');
    setSelectedStatus('');
  }

  function handleNewSearch() {
    setQuery('');
    setSelectedState('');
    setSelectedStatus('');
    setSortBy('name-asc');
    setUserPickedSort(false);
    setSelectedCin('');
    setActiveNav('search');
    setViewMode('cards');
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  }

  function handleSortChange(nextSort) {
    setSortBy(nextSort);
    setUserPickedSort(nextSort !== 'relevance');
  }

  function handleSelectNav(navId) {
    setActiveNav(navId);
  }

  function handleApplyRecentSearch(term) {
    setQuery(term);
    setActiveNav('search');
    setUserPickedSort(false);
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  }

  function buildExportFilename(scopeLabel) {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const parts = ['filesure', scopeLabel];
    if (scopeLabel === 'search-results') {
      if (query.trim()) parts.push(sanitizeFilenamePart(query));
      if (selectedState) parts.push(sanitizeFilenamePart(selectedState));
      if (selectedStatus) parts.push(sanitizeFilenamePart(selectedStatus));
    }
    parts.push(dateStamp);
    return `${parts.filter(Boolean).join('-')}.csv`;
  }

  function handleExportFiltered() {
    if (displayedResults.length === 0) {
      showToast('No matching records available to export.', 'error');
      return;
    }
    const companiesToExport = displayedResults.map((item) => item.company);
    const csv = buildCsv(companiesToExport, csvHeaders);
    const filename = buildExportFilename('search-results');
    downloadCsv(csv, filename);
    showToast(
      `Exported ${companiesToExport.length} ${companiesToExport.length === 1 ? 'record' : 'records'} to ${filename}.`
    );
  }

  function handleExportAll() {
    if (records.length === 0) {
      showToast('No records loaded to export.', 'error');
      return;
    }
    const csv = buildCsv(records, csvHeaders);
    const filename = buildExportFilename('all-companies');
    downloadCsv(csv, filename);
    showToast(`Exported all ${records.length} records to ${filename}.`);
  }

  const isLoaded = !isLoading && !loadError;

  return (
    <div className="app-shell">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        onNewSearch={handleNewSearch}
        totalCount={records.length}
        filteredCount={displayedResults.length}
        isLoaded={isLoaded}
        isLoading={isLoading}
        loadError={Boolean(loadError)}
        hasActiveState={hasActiveState}
      />

      <main className="main-content" id="main-content">
        {/* ==================== EXPORTS VIEW ==================== */}
        {activeNav === 'exports' ? (
          <section className="page-container exports-view" aria-label="Export workspace">
            <div className="view-header">
              <span className="eyebrow">DATA EXPORTS</span>
              <h1 className="view-title">Export company data</h1>
              <p className="view-subtitle">
                Download verified records as RFC 4180 CSV with full escaping for commas, quotes, and string-preserved CINs.
              </p>
            </div>

            {loadError ? (
              <div className="state-card state-card--error" role="alert">
                <div className="state-card__icon state-card__icon--error" aria-hidden="true">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8v4m0 4h.01" />
                  </svg>
                </div>
                <h2 className="state-card__title">Dataset unavailable</h2>
                <p className="state-card__text">{loadError}</p>
                <button type="button" className="btn-primary" onClick={fetchDataset}>
                  Retry loading
                </button>
              </div>
            ) : (
              <>
                <div className="export-grid">
                  <article className="export-card export-card--featured">
                    <div className="export-card__icon" aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="7" />
                        <path d="M21 21l-4.35-4.35" />
                      </svg>
                    </div>
                    <div className="export-card__body">
                      <h2 className="export-card__title">Export search results</h2>
                      <p className="export-card__desc">
                        Downloads the records currently displayed after your active search query, filters, and sort order.
                      </p>
                      <div className="export-card__meta">
                        <span className="export-meta-pill">
                          {isLoading ? 'Loading...' : `${displayedResults.length} ${displayedResults.length === 1 ? 'record' : 'records'}`}
                        </span>
                        {query.trim() && (
                          <span className="export-meta-note">Query: “{query.trim()}”</span>
                        )}
                        {selectedState && (
                          <span className="export-meta-note">State: {selectedState}</span>
                        )}
                        {selectedStatus && (
                          <span className="export-meta-note">Status: {selectedStatus}</span>
                        )}
                      </div>
                      {isLoaded && displayedResults.length === 0 && (
                        <p className="export-meta-note" role="status">
                          No matching records to export. Adjust your search or clear active filters.
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn-primary btn-lg"
                      onClick={handleExportFiltered}
                      disabled={!isLoaded || displayedResults.length === 0}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
                        <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                      </svg>
                      <span>Export {displayedResults.length} {displayedResults.length === 1 ? 'record' : 'records'}</span>
                    </button>
                  </article>

                  <article className="export-card">
                    <div className="export-card__icon export-card__icon--soft" aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <ellipse cx="12" cy="5" rx="8" ry="3" />
                        <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
                        <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
                      </svg>
                    </div>
                    <div className="export-card__body">
                      <h2 className="export-card__title">Export full dataset</h2>
                      <p className="export-card__desc">
                        Downloads all successfully loaded company records directly from <code>companies.csv</code> regardless of active filters.
                      </p>
                      <div className="export-card__meta">
                        <span className="export-meta-pill export-meta-pill--soft">
                          {isLoading ? 'Loading...' : `${records.length} records`}
                        </span>
                        <span className="export-meta-note">Original source column order</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary btn-lg"
                      onClick={handleExportAll}
                      disabled={!isLoaded || records.length === 0}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
                        <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                      </svg>
                      <span>Export all {records.length} records</span>
                    </button>
                  </article>
                </div>

                <div className="schema-card">
                  <div className="schema-card__label">Included CSV columns</div>
                  <div className="schema-card__tags">
                    {csvHeaders.map((h) => (
                      <code key={h} className="column-tag">{h}</code>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        ) : (
          <>
            {/* ==================== SEARCH HERO SECTION ==================== */}
            <section className="search-hero" aria-label="Company search">
              <div className="search-hero__bg" aria-hidden="true">
                <div className="search-hero__glow search-hero__glow--left" />
                <div className="search-hero__glow search-hero__glow--right" />
              </div>

              <div className="search-hero__inner">
                <span className="eyebrow">FILESURE COMPANY INTELLIGENCE</span>
                <h1 className="hero-title">
                  Find the right company.{' '}
                  <span className="hero-title__accent">Instantly.</span>
                </h1>
                <p className="hero-subtitle">
                  Search registered companies by name, previous name, or company identification number.
                </p>

                <SearchBar
                  query={query}
                  onQueryChange={handleQueryChange}
                  onCommitSearch={handleCommitSearch}
                  onClear={() => handleQueryChange('')}
                  suggestions={liveSuggestions}
                  onSelectSuggestion={handleSelectSuggestion}
                  onApplyCorrection={handleApplyCorrection}
                  searchIntent={searchIntent}
                  inputRef={searchInputRef}
                  disabled={!isLoaded}
                  error={Boolean(loadError)}
                />

                {recentSearches.length > 0 && (
                  <div className="recent-strip" aria-label="Recent searches">
                    <span className="recent-strip__label">Recent:</span>
                    <div className="recent-strip__items">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          className="recent-chip"
                          onClick={() => handleApplyRecentSearch(term)}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 8v4l3 2" />
                            <circle cx="12" cy="12" r="9" />
                          </svg>
                          <span>{term}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        className="recent-clear-btn"
                        onClick={handleClearRecentSearches}
                        aria-label="Clear recent searches"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* ==================== DATASET STATS STRIP ==================== */}
            {isLoaded && (
              <section className="stats-section" aria-label="Dataset overview">
                <div className="stats-grid">
                  <div className="stat-card">
                    <span className="stat-card__icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="4" y="3" width="16" height="18" rx="2" />
                        <path d="M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-3h4v3" />
                      </svg>
                    </span>
                    <div className="stat-card__content">
                      <span className="stat-card__value">{datasetStats.totalCompanies}</span>
                      <span className="stat-card__label">Total companies</span>
                    </div>
                  </div>

                  <div className="stat-card">
                    <span className="stat-card__icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </svg>
                    </span>
                    <div className="stat-card__content">
                      <span className="stat-card__value">{datasetStats.uniqueStates}</span>
                      <span className="stat-card__label">Unique states</span>
                    </div>
                  </div>

                  <div className="stat-card">
                    <span className="stat-card__icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 12l2 2 4-4" />
                      </svg>
                    </span>
                    <div className="stat-card__content">
                      <span className="stat-card__value">{datasetStats.statusCount}</span>
                      <span className="stat-card__label">
                        Company statuses · {datasetStats.activeCount} active
                      </span>
                    </div>
                  </div>

                  <div className="stat-card">
                    <span className="stat-card__icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="7" />
                        <path d="M21 21l-4.35-4.35" />
                      </svg>
                    </span>
                    <div className="stat-card__content">
                      <span className="stat-card__value">{datasetStats.totalCompanies}</span>
                      <span className="stat-card__label">
                        Searchable · {datasetStats.previousNameCount} with old name
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ==================== FILESURE INTELLIGENCE STRIP ==================== */}
            {isLoaded && (
              <section className="intelligence-section" aria-label="FileSure Intelligence">
                <div className="intelligence-strip">
                  <div className="intelligence-strip__intro">
                    <span className="intelligence-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
                        <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
                      </svg>
                    </span>
                    <div>
                      <h2 className="intelligence-strip__title">FileSure Intelligence</h2>
                      <p className="intelligence-strip__desc">
                        Discover companies smarter with explainable matching, intelligent suggestions, and company comparison.
                      </p>
                    </div>
                  </div>

                  <div className="intelligence-strip__actions">
                    <div className="intel-chip">
                      <span className="intel-chip__label">Search insights</span>
                      <span className="intel-chip__value">
                        {searchIntent
                          ? searchIntent.label
                          : 'Click “Why this match?” on results'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="intel-chip intel-chip--interactive"
                      onClick={() => {
                        if (compareCins.length >= 2) {
                          setIsCompareOpen(true);
                        } else if (duplicateSummary.exampleName) {
                          handleOpenDuplicateExample();
                        }
                      }}
                    >
                      <span className="intel-chip__label">Similar comparison</span>
                      <span className="intel-chip__value">
                        {compareCins.length >= 2
                          ? `Compare ${compareCins.length} selected →`
                          : compareCins.length === 1
                            ? '1 of 3 selected · pick 1 more'
                            : `${duplicateSummary.duplicateGroupCount} duplicate names · inspect`}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="intel-chip intel-chip--interactive"
                      onClick={() => {
                        if (searchIntent?.correction) {
                          handleApplyCorrection(searchIntent.correction.suggestedTerm);
                        } else {
                          handleApplyRecentSearch('Everline Foods');
                        }
                      }}
                    >
                      <span className="intel-chip__label">Smart suggestions</span>
                      <span className="intel-chip__value">
                        {searchIntent?.correction
                          ? `Try “${searchIntent.correction.suggestedTerm}”`
                          : 'Try old name: “Everline Foods”'}
                      </span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* ==================== DISCOVERY WORKSPACE ==================== */}
            <section className="discovery-section" aria-label="Explore companies">
              <div className="discovery-header">
                <div className="discovery-header__text">
                  <h2 className="discovery-title">Explore companies</h2>
                  <p className="discovery-subtitle">
                    Search, discover, and inspect registered companies from the available dataset.
                  </p>
                </div>

                <div className="discovery-actions">
                  {isLoaded && (
                    <span className="result-count-pill" aria-live="polite">
                      {displayedResults.length === records.length
                        ? `${records.length} ${records.length === 1 ? 'company' : 'companies'}`
                        : `${displayedResults.length} of ${records.length} shown`}
                    </span>
                  )}

                  <div className="view-toggle" role="group" aria-label="Result view mode">
                    <button
                      type="button"
                      className={`view-toggle__btn ${viewMode === 'cards' ? 'view-toggle__btn--active' : ''}`}
                      onClick={() => setViewMode('cards')}
                      aria-pressed={viewMode === 'cards'}
                      title="Card grid view"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="7" height="7" rx="1.5" />
                        <rect x="14" y="3" width="7" height="7" rx="1.5" />
                        <rect x="3" y="14" width="7" height="7" rx="1.5" />
                        <rect x="14" y="14" width="7" height="7" rx="1.5" />
                      </svg>
                      <span>Cards</span>
                    </button>
                    <button
                      type="button"
                      className={`view-toggle__btn ${viewMode === 'table' ? 'view-toggle__btn--active' : ''}`}
                      onClick={() => setViewMode('table')}
                      aria-pressed={viewMode === 'table'}
                      title="Table view"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="16" rx="2" />
                        <path d="M3 10h18M9 10v10" />
                      </svg>
                      <span>Table</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn-export"
                    onClick={handleExportFiltered}
                    disabled={!isLoaded || displayedResults.length === 0}
                    title={
                      displayedResults.length === 0
                        ? 'No matching records to export'
                        : `Export ${displayedResults.length} displayed records to CSV`
                    }
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
                      <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                    </svg>
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              <FilterPanel
                states={filterOptions.states}
                statuses={filterOptions.statuses}
                selectedState={selectedState}
                selectedStatus={selectedStatus}
                sortBy={effectiveSort}
                hasQuery={hasQuery}
                onStateChange={setSelectedState}
                onStatusChange={setSelectedStatus}
                onSortChange={handleSortChange}
                onClearFilters={handleClearFilters}
                stateSelectRef={stateSelectRef}
                disabled={!isLoaded}
              />

              <CompanyResults
                results={displayedResults}
                totalCount={records.length}
                isLoading={isLoading}
                error={loadError}
                onRetry={fetchDataset}
                query={query}
                hasFilters={hasFilters}
                viewMode={viewMode}
                selectedCin={selectedCin}
                onSelectCompany={setSelectedCin}
                compareCins={compareCins}
                onToggleCompare={handleToggleCompare}
                expandedExplanationCin={expandedExplanationCin}
                onToggleExplanation={handleToggleExplanation}
                suggestions={closeSuggestions}
                unfilteredMatchCount={searchMatches.length}
                onClearFilters={handleClearFilters}
                onClearAll={handleNewSearch}
                onSelectSuggestion={handleSelectCloseSuggestion}
              />
            </section>
          </>
        )}
      </main>

      {compareCins.length > 0 && (
        <div className="compare-dock" role="region" aria-label="Company comparison selection">
          <div className="compare-dock__info">
            <span className="compare-dock__count">
              {compareCins.length} of {MAX_COMPARE_COMPANIES} companies selected
            </span>
            <div className="compare-dock__pills">
              {comparedCompanies.map((c) => (
                <span key={c.company_number} className="compare-dock__pill">
                  <span className="compare-dock__pill-name">{c.name}</span>
                  <button
                    type="button"
                    className="compare-dock__pill-remove"
                    onClick={() => handleToggleCompare(c.company_number)}
                    aria-label={`Remove ${c.name} (${c.company_number}) from comparison`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="compare-dock__actions">
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleClearCompare}
            >
              Clear selection
            </button>
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={compareCins.length < 2}
              onClick={() => setIsCompareOpen(true)}
            >
              Compare companies
            </button>
          </div>
        </div>
      )}

      <CompanyComparison
        isOpen={isCompareOpen}
        companies={comparedCompanies}
        onClose={() => setIsCompareOpen(false)}
        onRemoveCompany={handleToggleCompare}
        onClearSelection={handleClearCompare}
        onInspectCompany={(cin) => {
          const inDisplayed = displayedResults.some((item) => item.company.company_number === cin);
          if (!inDisplayed) {
            setSelectedState('');
            setSelectedStatus('');
            setQuery(cin);
          }
          setSelectedCin(cin);
          setActiveNav('search');
        }}
      />

      <CompanyDetails
        selectedItem={selectedItem}
        onClose={() => setSelectedCin('')}
      />

      {toast && (
        <div
          className={`toast toast--${toast.tone}`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === 'success' ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v4m0 4h.01" />
            </svg>
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
