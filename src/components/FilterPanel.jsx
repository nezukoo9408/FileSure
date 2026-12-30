import React from 'react';

export default function FilterPanel({
  states,
  statuses,
  selectedState,
  selectedStatus,
  sortBy,
  hasQuery,
  onStateChange,
  onStatusChange,
  onSortChange,
  onClearFilters,
  stateSelectRef,
  disabled,
}) {
  const activeFilterCount = (selectedState ? 1 : 0) + (selectedStatus ? 1 : 0);

  return (
    <div className="filter-bar" role="region" aria-label="Filters and sorting">
      <div className="filter-bar__controls">
        <div className="filter-control">
          <label htmlFor="filter-state" className="filter-control__icon" title="Filter by state">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span className="sr-only">State</span>
          </label>
          <select
            ref={stateSelectRef}
            id="filter-state"
            aria-label="Filter by state"
            className={`filter-pill-select ${selectedState ? 'filter-pill-select--active' : ''}`}
            value={selectedState}
            disabled={disabled}
            onChange={(e) => onStateChange(e.target.value)}
          >
            <option value="">All states</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-control">
          <label htmlFor="filter-status" className="filter-control__icon" title="Filter by company status">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <span className="sr-only">Company status</span>
          </label>
          <select
            id="filter-status"
            aria-label="Filter by company status"
            className={`filter-pill-select ${selectedStatus ? 'filter-pill-select--active' : ''}`}
            value={selectedStatus}
            disabled={disabled}
            onChange={(e) => onStatusChange(e.target.value)}
          >
            <option value="">All statuses</option>
            {statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-control">
          <label htmlFor="sort-results" className="filter-control__icon" title="Sort results">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h13M3 12h9M3 18h5" />
              <path d="M18 10v9m0 0l-3-3m3 3l3-3" />
            </svg>
            <span className="sr-only">Sort by</span>
          </label>
          <select
            id="sort-results"
            aria-label="Sort results"
            className="filter-pill-select"
            value={sortBy}
            disabled={disabled}
            onChange={(e) => onSortChange(e.target.value)}
          >
            {hasQuery && <option value="relevance">Sort: Best match</option>}
            <option value="name-asc">Sort: Name (A–Z)</option>
            <option value="name-desc">Sort: Name (Z–A)</option>
            <option value="cin-asc">Sort: CIN (A–Z)</option>
            <option value="cin-desc">Sort: CIN (Z–A)</option>
            <option value="incorporated-desc">Sort: Newest first</option>
            <option value="incorporated-asc">Sort: Oldest first</option>
            <option value="capital-desc">Sort: Capital (High–Low)</option>
            <option value="capital-asc">Sort: Capital (Low–High)</option>
            <option value="state-asc">Sort: State (A–Z)</option>
            <option value="status-asc">Sort: Status (A–Z)</option>
          </select>
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            className="clear-filters-btn"
            onClick={onClearFilters}
            disabled={disabled}
          >
            Clear filters
          </button>
        )}
      </div>

      {activeFilterCount > 0 && (
        <div className="active-chips" aria-label="Selected filters">
          {selectedState && (
            <span className="filter-chip">
              <span>
                State: <strong>{selectedState}</strong>
              </span>
              <button
                type="button"
                className="filter-chip__remove"
                onClick={() => onStateChange('')}
                aria-label={`Remove state filter ${selectedState}`}
              >
                ×
              </button>
            </span>
          )}
          {selectedStatus && (
            <span className="filter-chip">
              <span>
                Status: <strong>{selectedStatus}</strong>
              </span>
              <button
                type="button"
                className="filter-chip__remove"
                onClick={() => onStatusChange('')}
                aria-label={`Remove status filter ${selectedStatus}`}
              >
                ×
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
