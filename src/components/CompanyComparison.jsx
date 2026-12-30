import React, { useEffect, useRef } from 'react';
import { compareCompanies, getStatusModifier } from '../utils/companySearch.js';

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

export default function CompanyComparison({
  isOpen,
  companies,
  onClose,
  onRemoveCompany,
  onClearSelection,
  onInspectCompany,
}) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = window.setTimeout(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    }, 50);

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const comparison = compareCompanies(companies);
  const canCompare = comparison.companies.length >= 2;

  return (
    <div
      className="compare-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="compare-modal">
        <div className="compare-modal__header">
          <div className="compare-modal__title-group">
            <span className="eyebrow">SIMILAR COMPANY COMPARISON</span>
            <h2 id="compare-modal-title" className="compare-modal__title">
              Compare selected companies
            </h2>
            <p className="compare-modal__subtitle">
              Side-by-side comparison using only actual dataset fields. Each CIN identifies a distinct company record.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close company comparison"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="compare-modal__body">
          {!canCompare ? (
            <div className="compare-empty">
              <div className="compare-empty__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="7" height="16" rx="1.5" />
                  <rect x="14" y="4" width="7" height="16" rx="1.5" />
                </svg>
              </div>
              <h3 className="compare-empty__title">Select at least two companies to compare</h3>
              <p className="compare-empty__text">
                Use the <strong>Compare</strong> checkbox on any company card or table row to select 2 or 3 companies for a side-by-side comparison.
              </p>
              <button type="button" className="btn-primary" onClick={onClose}>
                Return to results
              </button>
            </div>
          ) : (
            <>
              <div className="compare-summary-bar">
                <div className="compare-legend" aria-label="Comparison legend">
                  <span className="legend-item">
                    <span className="legend-swatch legend-swatch--same" aria-hidden="true" />
                    <span>Same information ({comparison.sameCount})</span>
                  </span>
                  <span className="legend-item">
                    <span className="legend-swatch legend-swatch--diff" aria-hidden="true" />
                    <span>Different information ({comparison.differentCount})</span>
                  </span>
                </div>

                {comparison.duplicateNameMatch && (
                  <span className="compare-dupe-badge">
                    Identical registered name — distinguished by CIN
                  </span>
                )}
              </div>

              {!comparison.hasDifferences && (
                <div className="compare-note" role="status">
                  The available dataset fields do not show differences between these selected records.
                </div>
              )}

              <div className="compare-table-wrap">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th scope="col" className="compare-table__field-col">Dataset field</th>
                      {comparison.companies.map((c) => (
                        <th key={c.company_number} scope="col" className="compare-table__company-col">
                          <div className="compare-col-head">
                            <div className="compare-col-head__top">
                              <span className="compare-avatar" aria-hidden="true">
                                {getCompanyInitials(c.name)}
                              </span>
                              <button
                                type="button"
                                className="compare-remove-btn"
                                onClick={() => onRemoveCompany(c.company_number)}
                                aria-label={`Remove ${c.name} (${c.company_number}) from comparison`}
                                title="Remove from comparison"
                              >
                                ×
                              </button>
                            </div>
                            <div className="compare-col-head__name">{c.name}</div>
                            <div className="compare-col-head__cin mono">{c.company_number}</div>
                            {onInspectCompany && (
                              <button
                                type="button"
                                className="compare-inspect-link"
                                onClick={() => {
                                  onClose();
                                  onInspectCompany(c.company_number);
                                }}
                              >
                                Open full profile →
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.rows.map((row) => (
                      <tr
                        key={row.key}
                        className={row.isDifferent ? 'compare-row compare-row--diff' : 'compare-row compare-row--same'}
                      >
                        <th scope="row" className="compare-field-cell">
                          <span className="compare-field-label">{row.label}</span>
                          <span className={`diff-tag ${row.isDifferent ? 'diff-tag--diff' : 'diff-tag--same'}`}>
                            {row.isDifferent ? (
                              <>
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M12 8v4m0 4h.01" />
                                </svg>
                                <span>Different</span>
                              </>
                            ) : (
                              <>
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M20 6L9 17l-5-5" />
                                </svg>
                                <span>Same</span>
                              </>
                            )}
                          </span>
                        </th>
                        {row.formattedValues.map((val, idx) => (
                          <td
                            key={comparison.companies[idx].company_number}
                            className={`compare-value-cell ${row.mono ? 'mono' : ''} ${row.rawValues[idx] ? '' : 'cell-muted'}`}
                          >
                            {row.isStatus && row.rawValues[idx] ? (
                              <span className={`status-pill status-pill--${getStatusModifier(row.rawValues[idx])}`}>
                                <span className="status-dot" aria-hidden="true" />
                                {val}
                              </span>
                            ) : (
                              val
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="compare-modal__footer">
          <button
            type="button"
            className="btn-secondary"
            onClick={onClearSelection}
            disabled={comparison.companies.length === 0}
          >
            Clear selection
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onClose}
          >
            Return to results
          </button>
        </div>
      </div>
    </div>
  );
}
