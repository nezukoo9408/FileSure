import React from 'react';
import {
  formatDate,
  formatINR,
  getMatchExplanation,
  getStatusModifier,
} from '../utils/companySearch.js';

function getMatchTone(item) {
  if (!item.matchLabel) return 'neutral';
  if (item.matchedField === 'old_name') return 'old';
  if (item.matchType.startsWith('exact')) return 'exact';
  if (item.matchType.startsWith('fuzzy')) return 'fuzzy';
  return 'partial';
}

/**
 * Derive compact 1-2 character initials from the actual registered company name.
 * Never fabricates logos.
 */
function getCompanyInitials(name) {
  if (!name) return '?';
  const words = name
    .replace(/[().,\-_/&]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['private', 'limited', 'pvt', 'ltd', 'india', 'the', 'and', 'of'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const fallback = words[0] || name.trim();
  return fallback.slice(0, 2).toUpperCase();
}

export default function CompanyResults({
  results,
  totalCount,
  isLoading,
  error,
  onRetry,
  query,
  hasFilters,
  viewMode,
  selectedCin,
  onSelectCompany,
  compareCins = [],
  onToggleCompare,
  expandedExplanationCin,
  onToggleExplanation,
  suggestions,
  unfilteredMatchCount,
  onClearFilters,
  onClearAll,
  onSelectSuggestion,
}) {
  const hasQuery = Boolean(query.trim());
  const compareSet = new Set(compareCins);

  if (isLoading) {
    return (
      <div className="card-grid" aria-live="polite" aria-busy="true" aria-label="Loading companies">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="skeleton-card">
            <div className="skeleton-card__top">
              <div className="skeleton-avatar" />
              <div className="skeleton-pill" />
            </div>
            <div className="skeleton-line skeleton-line--title" />
            <div className="skeleton-line skeleton-line--cin" />
            <div className="skeleton-line skeleton-line--meta" />
            <div className="skeleton-card__bottom">
              <div className="skeleton-line skeleton-line--cap" />
              <div className="skeleton-line skeleton-line--link" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <section className="state-card state-card--error" role="alert">
        <div className="state-card__icon state-card__icon--error" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4m0 4h.01" />
          </svg>
        </div>
        <h3 className="state-card__title">Unable to load company dataset</h3>
        <p className="state-card__text">{error}</p>
        <button type="button" className="btn-primary" onClick={onRetry}>
          Retry loading
        </button>
      </section>
    );
  }

  if (results.length === 0) {
    return (
      <div className="state-card" role="status">
        <div className="state-card__icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
            <path d="M8.5 11h5" />
          </svg>
        </div>
        <h3 className="state-card__title">No matching companies found.</h3>
        <p className="state-card__text">
          {hasQuery
            ? `No records matched “${query.trim()}”`
            : 'No records match your currently selected filters'}
          {hasFilters
            ? ' with the active filters.'
            : '. Check the spelling, try fewer words, or search by CIN.'}
        </p>

        <div className="state-card__actions">
          {hasFilters && unfilteredMatchCount > 0 && (
            <button type="button" className="btn-primary" onClick={onClearFilters}>
              Clear filters ({unfilteredMatchCount} {unfilteredMatchCount === 1 ? 'match' : 'matches'} available)
            </button>
          )}
          {hasFilters && unfilteredMatchCount === 0 && (
            <button type="button" className="btn-secondary" onClick={onClearFilters}>
              Clear filters
            </button>
          )}
          {(hasQuery || hasFilters) && (
            <button type="button" className="btn-secondary" onClick={onClearAll}>
              Reset search
            </button>
          )}
        </div>

        {suggestions && suggestions.length > 0 && (
          <div className="close-suggestions">
            <div className="close-suggestions__heading">
              Closest matches from the dataset
            </div>
            <ul className="close-suggestions__list">
              {suggestions.map((item) => (
                <li key={item.company.company_number}>
                  <button
                    type="button"
                    className="close-suggestion-btn"
                    onClick={() => onSelectSuggestion(item)}
                  >
                    <span className="close-suggestion-btn__main">
                      <span className="close-suggestion-btn__name">{item.company.name}</span>
                      <span className="close-suggestion-btn__meta">
                        <span className="mono">{item.company.company_number}</span>
                        {item.company.state ? ` · ${item.company.state}` : ''}
                        {item.matchedField === 'old_name' && item.company.old_name
                          ? ` · Formerly: ${item.company.old_name}`
                          : ''}
                      </span>
                    </span>
                    <span className={`status-pill status-pill--${getStatusModifier(item.company.status)}`}>
                      <span className="status-dot" aria-hidden="true" />
                      {item.company.status || 'Unknown'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  if (viewMode === 'table') {
    return (
      <div className="table-wrapper" role="region" aria-label={`Company directory table (${results.length} of ${totalCount})`}>
        <table className="company-table">
          <thead>
            <tr>
              <th scope="col" className="table-compare-col">Compare</th>
              <th scope="col">Company</th>
              <th scope="col">CIN</th>
              <th scope="col">Previous name</th>
              <th scope="col">State</th>
              <th scope="col">Incorporated</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-right">Paid-up capital</th>
            </tr>
          </thead>
          <tbody>
            {results.map((item) => {
              const c = item.company;
              const isSelected = c.company_number === selectedCin;
              const isCompared = compareSet.has(c.company_number);
              const statusMod = getStatusModifier(c.status);
              const explanation = item.matchType !== 'none' ? getMatchExplanation(item, query) : null;
              const isExplanationOpen = expandedExplanationCin === c.company_number && Boolean(explanation);

              return (
                <React.Fragment key={c.company_number}>
                  <tr
                    className={`company-table__row ${isSelected ? 'company-table__row--selected' : ''} ${isCompared ? 'company-table__row--compared' : ''}`}
                    onClick={() => onSelectCompany(c.company_number)}
                  >
                    <td className="table-compare-cell" onClick={(e) => e.stopPropagation()}>
                      <label className={`compare-check ${isCompared ? 'compare-check--checked' : ''}`}>
                        <input
                          type="checkbox"
                          checked={isCompared}
                          onChange={() => onToggleCompare?.(c.company_number)}
                          aria-label={`Select ${c.name} (${c.company_number}) for comparison`}
                        />
                        <span className="sr-only">Compare</span>
                      </label>
                    </td>
                    <td>
                      <div className="table-company-cell">
                        <button
                          type="button"
                          className="table-name-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCompany(c.company_number);
                          }}
                          aria-pressed={isSelected}
                        >
                          <span className="table-avatar" aria-hidden="true">
                            {getCompanyInitials(c.name)}
                          </span>
                          <span className="table-name-btn__content">
                            <span className="table-name-btn__text">{c.name}</span>
                            {item.matchLabel && (
                              <span className={`match-pill match-pill--${getMatchTone(item)}`}>
                                {item.matchLabel}
                              </span>
                            )}
                          </span>
                        </button>
                        {explanation && (
                          <button
                            type="button"
                            className="why-btn why-btn--table"
                            aria-expanded={isExplanationOpen}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleExplanation?.(c.company_number);
                            }}
                          >
                            {isExplanationOpen ? 'Hide reason' : 'Why this match?'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="mono nowrap cell-cin">{c.company_number}</td>
                    <td className={item.matchedField === 'old_name' ? 'cell-old-matched' : 'cell-muted'}>
                      {c.old_name || '—'}
                    </td>
                    <td className="nowrap">{c.state || '—'}</td>
                    <td className="nowrap cell-muted">{c.incorporated ? formatDate(c.incorporated) : '—'}</td>
                    <td className="nowrap">
                      <span className={`status-pill status-pill--${statusMod}`}>
                        <span className="status-dot" aria-hidden="true" />
                        {c.status || 'Not available'}
                      </span>
                    </td>
                    <td className="text-right nowrap cell-capital">
                      {c.paid_up_capital_inr ? formatINR(c.paid_up_capital_inr) : '—'}
                    </td>
                  </tr>

                  {isExplanationOpen && explanation && (
                    <tr className="table-explanation-row">
                      <td colSpan={8}>
                        <div className="why-panel why-panel--table" role="region" aria-label={`Match explanation for ${c.name}`}>
                          <div className="why-panel__grid">
                            <div>
                              <span className="why-panel__label">Match type</span>
                              <span className="why-panel__value">{explanation.matchCategory}</span>
                            </div>
                            <div>
                              <span className="why-panel__label">Matched field</span>
                              <span className="why-panel__value">{explanation.matchedFieldLabel}</span>
                            </div>
                            <div>
                              <span className="why-panel__label">Matched value</span>
                              <span className={`why-panel__value ${explanation.matchedField === 'company_number' ? 'mono' : ''}`}>
                                {explanation.matchedValue}
                              </span>
                            </div>
                            <div>
                              <span className="why-panel__label">Search query</span>
                              <span className="why-panel__value">“{explanation.query}”</span>
                            </div>
                          </div>
                          <p className="why-panel__text">{explanation.explanation}</p>
                          <p className="why-panel__rank">{explanation.rankingNote}</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <ul className="card-grid" role="list" aria-label={`Company cards (${results.length} of ${totalCount})`}>
      {results.map((item) => {
        const c = item.company;
        const isSelected = c.company_number === selectedCin;
        const isCompared = compareSet.has(c.company_number);
        const statusMod = getStatusModifier(c.status);
        const initials = getCompanyInitials(c.name);
        const explanation = item.matchType !== 'none' ? getMatchExplanation(item, query) : null;
        const isExplanationOpen = expandedExplanationCin === c.company_number && Boolean(explanation);

        return (
          <li key={c.company_number} className="card-grid__item">
            <article
              className={`company-card ${isSelected ? 'company-card--selected' : ''} ${isCompared ? 'company-card--compared' : ''}`}
            >
              <div className="company-card__top">
                <span className="company-avatar" aria-hidden="true">
                  {initials}
                </span>
                <div className="company-card__top-right">
                  <span className={`status-pill status-pill--${statusMod}`}>
                    <span className="status-dot" aria-hidden="true" />
                    {c.status || 'Not available'}
                  </span>
                  <button
                    type="button"
                    className={`compare-toggle-btn ${isCompared ? 'compare-toggle-btn--active' : ''}`}
                    aria-pressed={isCompared}
                    aria-label={
                      isCompared
                        ? `Remove ${c.name} (${c.company_number}) from comparison`
                        : `Select ${c.name} (${c.company_number}) for comparison`
                    }
                    title={isCompared ? 'Selected for comparison' : 'Compare company'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleCompare?.(c.company_number);
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {isCompared ? (
                        <path d="M20 6L9 17l-5-5" />
                      ) : (
                        <>
                          <rect x="3" y="4" width="7" height="16" rx="1.5" />
                          <rect x="14" y="4" width="7" height="16" rx="1.5" />
                        </>
                      )}
                    </svg>
                    <span>{isCompared ? 'Added' : 'Compare'}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="company-card__main-btn"
                onClick={() => onSelectCompany(c.company_number)}
                aria-pressed={isSelected}
              >
                <div className="company-card__body">
                  {item.matchLabel && (
                    <span className={`match-pill match-pill--${getMatchTone(item)} company-card__match`}>
                      {item.matchLabel}
                    </span>
                  )}
                  <h3 className="company-card__name">{c.name}</h3>
                  <div className="company-card__cin mono">{c.company_number}</div>

                  <div className="company-card__meta">
                    <span className="meta-item">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </svg>
                      <span>{c.state || '—'}</span>
                    </span>
                    <span className="meta-sep" aria-hidden="true">·</span>
                    <span className="meta-item">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                      <span>{c.incorporated ? formatDate(c.incorporated) : '—'}</span>
                    </span>
                  </div>

                  {c.old_name && (
                    <div
                      className={`company-card__old-name ${
                        item.matchedField === 'old_name' ? 'company-card__old-name--matched' : ''
                      }`}
                    >
                      <span className="old-name-label">Formerly:</span> {c.old_name}
                    </div>
                  )}
                </div>
              </button>

              {explanation && (
                <div className="company-card__intel">
                  <button
                    type="button"
                    className={`why-btn ${isExplanationOpen ? 'why-btn--open' : ''}`}
                    aria-expanded={isExplanationOpen}
                    aria-controls={`why-panel-${c.company_number}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleExplanation?.(c.company_number);
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 16v-4m0-4h.01" />
                    </svg>
                    <span>{isExplanationOpen ? 'Hide match reason' : 'Why this match?'}</span>
                  </button>

                  {isExplanationOpen && (
                    <div
                      id={`why-panel-${c.company_number}`}
                      className="why-panel"
                      role="region"
                      aria-label={`Match explanation for ${c.name}`}
                    >
                      <div className="why-panel__row">
                        <span className="why-panel__label">Match type</span>
                        <span className="why-panel__value">{explanation.matchCategory}</span>
                      </div>
                      <div className="why-panel__row">
                        <span className="why-panel__label">Matched field</span>
                        <span className="why-panel__value">{explanation.matchedFieldLabel}</span>
                      </div>
                      <div className="why-panel__row">
                        <span className="why-panel__label">Matched value</span>
                        <span className={`why-panel__value ${explanation.matchedField === 'company_number' ? 'mono' : ''}`}>
                          {explanation.matchedValue}
                        </span>
                      </div>
                      <p className="why-panel__text">{explanation.explanation}</p>
                      <p className="why-panel__rank">{explanation.rankingNote}</p>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                className="company-card__footer"
                onClick={() => onSelectCompany(c.company_number)}
              >
                <div className="company-card__capital-group">
                  <span className="company-card__capital-label">Paid-up capital</span>
                  <span className="company-card__capital">
                    {c.paid_up_capital_inr ? formatINR(c.paid_up_capital_inr) : '—'}
                  </span>
                </div>
                <span className="company-card__cta" aria-hidden="true">
                  <span>{isSelected ? 'Viewing' : 'View details'}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14m-6-6l6 6-6 6" />
                  </svg>
                </span>
              </button>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
