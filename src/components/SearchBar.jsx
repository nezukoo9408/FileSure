import React, { useState, useRef, useEffect } from 'react';

function renderHighlightedText(text, query) {
  if (!text || !query || query.trim().length < 2) return text;
  const trimmed = query.trim();
  const idx = text.toLowerCase().indexOf(trimmed.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="suggestion-highlight">{text.slice(idx, idx + trimmed.length)}</mark>
      {text.slice(idx + trimmed.length)}
    </>
  );
}

export default function SearchBar({
  query,
  onQueryChange,
  onCommitSearch,
  onClear,
  suggestions,
  onSelectSuggestion,
  onApplyCorrection,
  searchIntent,
  inputRef,
  disabled,
  error,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef(null);

  const showSuggestions = isOpen && query.trim().length >= 2 && suggestions.length > 0 && !disabled;

  useEffect(() => {
    setActiveIndex(-1);
  }, [query, suggestions.length]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      if (!showSuggestions) {
        if (suggestions.length > 0 && query.trim().length >= 2) {
          setIsOpen(true);
          setActiveIndex(0);
          event.preventDefault();
        }
        return;
      }
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      if (!showSuggestions) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter') {
      if (showSuggestions && activeIndex >= 0 && suggestions[activeIndex]) {
        event.preventDefault();
        onSelectSuggestion(suggestions[activeIndex]);
        setIsOpen(false);
      } else {
        setIsOpen(false);
        onCommitSearch(query);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div className="hero-search-wrapper" ref={wrapperRef}>
      <label htmlFor="company-search-input" className="sr-only">
        Search by company name, previous name, or CIN
      </label>

      <div className={`hero-search ${error ? 'hero-search--error' : ''} ${disabled ? 'hero-search--disabled' : ''}`}>
        <span className="hero-search__icon" aria-hidden="true">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
        </span>

        <input
          ref={inputRef}
          id="company-search-input"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showSuggestions}
          aria-controls="search-suggestions-listbox"
          aria-activedescendant={
            showSuggestions && activeIndex >= 0
              ? `search-suggestion-${activeIndex}`
              : undefined
          }
          className="hero-search__input"
          placeholder="Search by company name, previous name or CIN..."
          value={query}
          disabled={disabled}
          autoComplete="off"
          spellCheck="false"
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />

        {query && (
          <button
            type="button"
            className="hero-search__clear"
            onClick={() => {
              onClear();
              setIsOpen(false);
              inputRef?.current?.focus();
            }}
            aria-label="Clear search query"
            title="Clear search"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        )}

        <button
          type="button"
          className="hero-search__btn"
          disabled={disabled}
          onClick={() => {
            setIsOpen(false);
            onCommitSearch(query);
          }}
          aria-label="Search companies"
        >
          <span>Search</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14m-6-6l6 6-6 6" />
          </svg>
        </button>
      </div>

      {/* Contextual deterministic search intent & typo recovery */}
      {searchIntent && !disabled && (
        <div className="intent-bar" aria-live="polite">
          <span className={`intent-pill intent-pill--${searchIntent.intent}`}>
            <span className="intent-pill__dot" aria-hidden="true" />
            <span>{searchIntent.label}</span>
          </span>

          {searchIntent.correction && onApplyCorrection && (
            <button
              type="button"
              className="correction-btn"
              onClick={() => {
                onApplyCorrection(searchIntent.correction.suggestedTerm);
                setIsOpen(false);
              }}
            >
              <span>
                Did you mean <strong>{searchIntent.correction.suggestedTerm}</strong>?
              </span>
            </button>
          )}
        </div>
      )}

      {showSuggestions && (
        <ul
          id="search-suggestions-listbox"
          className="suggestions-list"
          role="listbox"
          aria-label="Company search suggestions"
        >
          {suggestions.map((item, idx) => {
            const c = item.company;
            const isHighlighted = idx === activeIndex;
            const matchedOld = item.matchedField === 'old_name' && c.old_name;

            return (
              <li
                key={c.company_number}
                id={`search-suggestion-${idx}`}
                role="option"
                aria-selected={isHighlighted}
                className={`suggestion-item ${isHighlighted ? 'suggestion-item--active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelectSuggestion(item);
                  setIsOpen(false);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
              >
                <div className="suggestion-item__main">
                  <span className="suggestion-item__name">
                    {renderHighlightedText(c.name, query)}
                  </span>
                  <span className="suggestion-item__meta">
                    <span className="mono">{renderHighlightedText(c.company_number, query)}</span>
                    {c.state ? ` · ${c.state}` : ''}
                    {matchedOld ? (
                      <span className="suggestion-item__old">
                        {` · Formerly: `}
                        {renderHighlightedText(c.old_name, query)}
                      </span>
                    ) : null}
                  </span>
                  {matchedOld && (
                    <span className="suggestion-item__old-note">
                      Found through a previous company name.
                    </span>
                  )}
                </div>
                {item.matchLabel && (
                  <span
                    className={`match-pill match-pill--${
                      item.matchedField === 'old_name'
                        ? 'old'
                        : item.matchType.startsWith('exact')
                          ? 'exact'
                          : item.matchType.startsWith('fuzzy')
                            ? 'fuzzy'
                            : 'partial'
                    }`}
                  >
                    {item.matchLabel}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
