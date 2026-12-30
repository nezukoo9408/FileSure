import React, { useState, useEffect } from 'react';

function FileSureLogoMark() {
  return (
    <svg
      className="brand-mark"
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fs-logo-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B47AFF" />
          <stop offset="100%" stopColor="#8846D8" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill="url(#fs-logo-grad)" />
      <path
        d="M9.5 13L16 9.5L22.5 13L16 16.5L9.5 13Z"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 17L16 20.5L22.5 17"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 21L16 24.2L22.5 21"
        stroke="#FFFFFF"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.72"
      />
    </svg>
  );
}

export default function Sidebar({
  activeNav,
  onSelectNav,
  onNewSearch,
  totalCount,
  filteredCount,
  isLoaded,
  isLoading,
  loadError,
  hasActiveState,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const navItems = [
    {
      id: 'search',
      label: 'Search',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
      ),
    },
    {
      id: 'exports',
      label: 'Exports',
      badge: isLoaded ? filteredCount : null,
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
          <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
        </svg>
      ),
    },
  ];

  function handleNavClick(id) {
    onSelectNav(id);
    setMobileMenuOpen(false);
  }

  return (
    <header className="topnav" role="banner">
      <div className="topnav__inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => handleNavClick('search')}
          aria-label="FileSure Company Intelligence — go to search"
        >
          <FileSureLogoMark />
          <span className="brand-btn__text">
            <span className="brand-btn__name">FILESURE</span>
            <span className="brand-btn__sub">Company Intelligence</span>
          </span>
        </button>

        <nav className="topnav__links" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`topnav__item ${isActive ? 'topnav__item--active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
              >
                <span className="topnav__item-icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="topnav__badge">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="topnav__right">
          {hasActiveState && (
            <button
              type="button"
              className="btn-ghost-sm topnav__reset"
              onClick={() => {
                onNewSearch();
                setMobileMenuOpen(false);
              }}
              title="Reset query, filters, and selection"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span>New search</span>
            </button>
          )}

          {isLoaded && (
            <span className="dataset-pill" aria-label={`Dataset loaded with ${totalCount} records`}>
              <span className="dataset-pill__dot" aria-hidden="true" />
              <span className="dataset-pill__text">{totalCount} records</span>
            </span>
          )}
          {isLoading && (
            <span className="dataset-pill dataset-pill--loading">
              Loading CSV...
            </span>
          )}
          {loadError && (
            <span className="dataset-pill dataset-pill--error">
              Dataset error
            </span>
          )}

          <button
            type="button"
            className="icon-btn topnav__menu-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
          >
            {mobileMenuOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          className="mobile-menu"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`mobile-menu__item ${isActive ? 'mobile-menu__item--active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
              >
                <span className="topnav__item-icon">{item.icon}</span>
                <span className="mobile-menu__label">{item.label}</span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="topnav__badge">{item.badge}</span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            className="mobile-menu__item mobile-menu__reset"
            onClick={() => {
              onNewSearch();
              setMobileMenuOpen(false);
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>New search</span>
          </button>
        </nav>
      )}
    </header>
  );
}
