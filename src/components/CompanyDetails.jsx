import React, { useState, useEffect, useRef } from 'react';
import { formatDate, formatINR, getStatusModifier } from '../utils/companySearch.js';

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

export default function CompanyDetails({
  selectedItem,
  onClose,
}) {
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef(null);
  const lastTriggerRef = useRef(null);

  const company = selectedItem?.company || null;
  const isOpen = Boolean(company);

  useEffect(() => {
    setCopied(false);
  }, [company?.company_number]);

  useEffect(() => {
    if (isOpen) {
      lastTriggerRef.current = document.activeElement;
      const timer = window.setTimeout(() => {
        closeBtnRef.current?.focus({ preventScroll: true });
      }, 60);
      return () => window.clearTimeout(timer);
    } else if (lastTriggerRef.current && typeof lastTriggerRef.current.focus === 'function') {
      lastTriggerRef.current.focus({ preventScroll: true });
      lastTriggerRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  async function handleCopyCin() {
    if (!company?.company_number) return;
    try {
      await navigator.clipboard.writeText(company.company_number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be restricted in some environments
    }
  }

  return (
    <>
      <div
        className={`drawer-backdrop ${isOpen ? 'drawer-backdrop--open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`details-drawer ${isOpen ? 'details-drawer--open' : ''}`}
        role="dialog"
        aria-modal="false"
        aria-label={company ? `Details for ${company.name}` : 'Company details'}
        aria-hidden={!isOpen}
      >
        <div className="details-drawer__header">
          <div className="details-drawer__eyebrow">Company Profile</div>
          <button
            ref={closeBtnRef}
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close company details drawer"
            tabIndex={isOpen ? 0 : -1}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {company && (
          <div className="details-drawer__body">
            <div className="drawer-hero">
              <div className="drawer-avatar" aria-hidden="true">
                {getCompanyInitials(company.name)}
              </div>
              <div className="drawer-badges">
                <span className={`status-pill status-pill--${getStatusModifier(company.status)}`}>
                  <span className="status-dot" aria-hidden="true" />
                  {company.status || 'Not available'}
                </span>
                {selectedItem.matchLabel && (
                  <span
                    className={`match-pill match-pill--${
                      selectedItem.matchedField === 'old_name'
                        ? 'old'
                        : selectedItem.matchType.startsWith('exact')
                          ? 'exact'
                          : selectedItem.matchType.startsWith('fuzzy')
                            ? 'fuzzy'
                            : 'partial'
                    }`}
                  >
                    {selectedItem.matchLabel}
                  </span>
                )}
              </div>
            </div>

            <h2 className="drawer-title">{company.name}</h2>

            <div className="drawer-cin-card">
              <div className="drawer-cin-card__label">Company Identification Number (CIN)</div>
              <div className="drawer-cin-card__row">
                <span className="mono drawer-cin-card__value">
                  {company.company_number || 'Not available'}
                </span>
                <button
                  type="button"
                  className={`btn-copy ${copied ? 'btn-copy--done' : ''}`}
                  onClick={handleCopyCin}
                  aria-label="Copy company identification number"
                  tabIndex={isOpen ? 0 : -1}
                >
                  {copied ? (
                    <>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="9" y="9" width="13" height="13" rx="2" />
                        <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                      </svg>
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {company.old_name && (
              <div className="drawer-old-card">
                <div className="drawer-old-card__label">Previous company name</div>
                <div className="drawer-old-card__value">{company.old_name}</div>
                {selectedItem.matchedField === 'old_name' && (
                  <div className="drawer-old-card__note">
                    Matched your search via this previous name
                  </div>
                )}
              </div>
            )}

            <div className="drawer-section">
              <div className="drawer-section__title">Registration details</div>
              <dl className="drawer-spec-list">
                <div className="drawer-spec-row">
                  <dt className="drawer-spec-row__label">
                    <span className="drawer-spec-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </svg>
                    </span>
                    <span>State</span>
                  </dt>
                  <dd className="drawer-spec-row__value">
                    {company.state || 'Not available'}
                  </dd>
                </div>

                <div className="drawer-spec-row">
                  <dt className="drawer-spec-row__label">
                    <span className="drawer-spec-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                    </span>
                    <span>Incorporation date</span>
                  </dt>
                  <dd className="drawer-spec-row__value">
                    <span>{company.incorporated ? formatDate(company.incorporated) : 'Not available'}</span>
                    {company.incorporated && (
                      <span className="drawer-spec-sub mono">{company.incorporated}</span>
                    )}
                  </dd>
                </div>

                <div className="drawer-spec-row">
                  <dt className="drawer-spec-row__label">
                    <span className="drawer-spec-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 12l2 2 4-4" />
                      </svg>
                    </span>
                    <span>Company status</span>
                  </dt>
                  <dd className="drawer-spec-row__value">
                    {company.status || 'Not available'}
                  </dd>
                </div>

                <div className="drawer-spec-row">
                  <dt className="drawer-spec-row__label">
                    <span className="drawer-spec-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4.5 4.5 0 000-9" />
                      </svg>
                    </span>
                    <span>Paid-up capital</span>
                  </dt>
                  <dd className="drawer-spec-row__value drawer-spec-row__value--strong">
                    {company.paid_up_capital_inr
                      ? formatINR(company.paid_up_capital_inr)
                      : 'Not available'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="drawer-footer">
              <p className="drawer-source-note">
                Sourced directly from <code>companies.csv</code>. No additional fields are inferred or fabricated.
              </p>
              <button
                type="button"
                className="btn-secondary drawer-back-btn"
                onClick={onClose}
                tabIndex={isOpen ? 0 : -1}
              >
                Close details
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
