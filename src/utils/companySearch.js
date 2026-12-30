export const CSV_HEADERS = [
  'company_number',
  'name',
  'old_name',
  'state',
  'incorporated',
  'status',
  'paid_up_capital_inr',
];

const GENERIC_TOKENS = new Set([
  'private',
  'limited',
  'pvt',
  'ltd',
  'india',
  'and',
  'the',
  'of',
  'co',
]);

const LEGAL_EXPANSIONS = {
  pvt: 'private',
  ltd: 'limited',
};

const CIN_PATTERN = /^[UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Normalise free text for case-, whitespace-, and punctuation-insensitive search.
 * Preserves letters and digits while keeping the original source string untouched.
 */
export function normalizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .replace(/[().,\-_/&]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Expand common Indian corporate abbreviations (e.g. Pvt Ltd -> Private Limited)
 * so queries match across abbreviated and full legal forms.
 */
export function expandLegalAbbreviations(normalizedText) {
  if (!normalizedText) return '';
  return normalizedText
    .split(' ')
    .map((token) => LEGAL_EXPANSIONS[token] || token)
    .join(' ');
}

/**
 * Normalise a CIN/company number identifier without converting it to a number,
 * preserving any leading zeros.
 */
export function normalizeCompanyNumber(value) {
  if (typeof value !== 'string') return '';
  return value.toUpperCase().replace(/[\s\-]+/g, '').trim();
}

function getTokens(expandedText) {
  if (!expandedText) return [];
  return expandedText.split(' ').filter(Boolean);
}

function getCoreTokens(tokens) {
  const core = tokens.filter((t) => !GENERIC_TOKENS.has(t));
  return core.length > 0 ? core : tokens;
}

/**
 * Parse an ISO YYYY-MM-DD date string safely in UTC to avoid timezone shifts.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

/**
 * Format an ISO date string (YYYY-MM-DD) for readable display, preserving
 * non-ISO values as-is if present.
 */
export function formatDate(value) {
  if (!value || !String(value).trim()) return 'Not available';
  const ts = parseIsoDate(String(value));
  if (ts === null) return String(value).trim();
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(ts));
}

/**
 * Safely parse a numeric paid-up capital value without inventing defaults.
 */
export function parseCapital(value) {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).replace(/[,₹\s]/g, '').trim();
  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Format INR paid-up capital for display.
 */
export function formatINR(value) {
  const num = typeof value === 'number' ? value : parseCapital(value);
  if (num === null) return 'Not available';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * RFC 4180 compliant CSV parser handling quoted fields, escaped quotes (""),
 * commas inside quotes, CR/LF/CRLF line endings, blank lines, and UTF-8 BOM.
 */
export function parseCsvRows(text) {
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return {
    rows: rows.filter((r) => r.some((cell) => cell.trim() !== '')),
    unclosedQuote: inQuotes,
  };
}

/**
 * Prepare a single company record with precomputed normalised search fields.
 * Original dataset values are never modified.
 */
export function prepareCompanyRecord(raw, headers) {
  const record = {};
  headers.forEach((header, idx) => {
    const value = raw[idx] !== undefined ? String(raw[idx]).trim() : '';
    record[header] = value;
  });

  const company_number = record.company_number || '';
  const name = record.name || '';
  const old_name = record.old_name || '';
  const state = record.state || '';
  const incorporated = record.incorporated || '';
  const status = record.status || '';
  const paid_up_capital_inr = record.paid_up_capital_inr || '';

  const nameNorm = normalizeText(name);
  const nameExpanded = expandLegalAbbreviations(nameNorm);
  const nameTokens = getTokens(nameExpanded);
  const nameCoreTokens = getCoreTokens(nameTokens);

  const oldNameNorm = normalizeText(old_name);
  const oldNameExpanded = expandLegalAbbreviations(oldNameNorm);
  const oldNameTokens = getTokens(oldNameExpanded);
  const oldNameCoreTokens = oldNameTokens.length > 0 ? getCoreTokens(oldNameTokens) : [];

  return {
    company_number,
    name,
    old_name,
    state,
    incorporated,
    status,
    paid_up_capital_inr,
    _search: {
      cinNorm: normalizeCompanyNumber(company_number),
      nameNorm,
      nameExpanded,
      nameTokens,
      nameCoreTokens,
      nameCorePhrase: nameCoreTokens.join(' '),
      oldNameNorm,
      oldNameExpanded,
      oldNameTokens,
      oldNameCoreTokens,
      oldNameCorePhrase: oldNameCoreTokens.join(' '),
      incorporatedTs: parseIsoDate(incorporated),
      capitalNum: parseCapital(paid_up_capital_inr),
    },
  };
}

/**
 * Parse the supplied companies CSV string into validated records plus diagnostics.
 */
export function parseCompaniesCsv(csvText) {
  const { rows, unclosedQuote } = parseCsvRows(csvText);
  if (rows.length === 0) {
    throw new Error('The CSV dataset is empty.');
  }

  const headers = rows[0].map((h) => h.trim());
  const requiredHeaders = ['company_number', 'name'];
  const missingHeaders = requiredHeaders.filter((h) => !headers.includes(h));
  if (missingHeaders.length > 0) {
    throw new Error(`CSV is missing required column(s): ${missingHeaders.join(', ')}`);
  }

  const records = [];
  const skippedRows = [];
  const seenCins = new Set();
  const duplicateCins = [];

  for (let i = 1; i < rows.length; i++) {
    const rawRow = rows[i];
    if (rawRow.length !== headers.length) {
      skippedRows.push({ line: i + 1, reason: `Expected ${headers.length} columns, found ${rawRow.length}` });
      continue;
    }

    const prepared = prepareCompanyRecord(rawRow, headers);
    if (!prepared.company_number || !prepared.name) {
      skippedRows.push({ line: i + 1, reason: 'Missing company_number or name' });
      continue;
    }

    if (seenCins.has(prepared._search.cinNorm)) {
      duplicateCins.push(prepared.company_number);
    } else {
      seenCins.add(prepared._search.cinNorm);
    }

    records.push(prepared);
  }

  const diagnostics = {
    headers,
    totalParsed: records.length,
    skippedRows,
    duplicateCins,
    unclosedQuote,
  };

  if (unclosedQuote || skippedRows.length > 0 || duplicateCins.length > 0) {
    console.warn('FileSure CSV diagnostics:', diagnostics);
  }

  return { records, headers, diagnostics };
}

/**
 * Compute bounded Levenshtein edit distance between two short strings.
 * Uses early termination when the minimum possible distance exceeds maxDistance.
 */
export function levenshteinDistance(a, b, maxDistance = 3) {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDistance) return maxDistance + 1;
  if (lenA === 0) return lenB <= maxDistance ? lenB : maxDistance + 1;
  if (lenB === 0) return lenA <= maxDistance ? lenA : maxDistance + 1;

  let prevPrev = new Array(lenB + 1);
  let prev = new Array(lenB + 1);
  let curr = new Array(lenB + 1);
  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const chA = a.charCodeAt(i - 1);

    for (let j = 1; j <= lenB; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      let val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);

      // True optimal string alignment transposition cost for swapped adjacent letters
      if (i > 1 && j > 1 && chA === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
        val = Math.min(val, prevPrev[j - 2] + 1);
      }
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDistance) return maxDistance + 1;
    const temp = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = temp;
  }

  return prev[lenB];
}

function getMaxEditDistance(len, relaxed = false) {
  if (len <= 2) return 0;
  if (len <= 4) return relaxed ? 2 : 1;
  if (len <= 8) return 2;
  return relaxed ? 4 : 3;
}

/**
 * Evaluate fuzzy similarity of query tokens against a target company name's tokens.
 * Returns a similarity score in [0, 1] or 0 if not a genuine match.
 */
function scoreFuzzyTokens(queryCoreTokens, targetCoreTokens, relaxed = false) {
  if (queryCoreTokens.length === 0 || targetCoreTokens.length === 0) return 0;

  let matchedCount = 0;
  let totalSim = 0;
  let exactOrPrefixCount = 0;
  const minRatio = relaxed ? 0.52 : 0.65;

  for (const qToken of queryCoreTokens) {
    if (qToken.length <= 2) {
      // Short tokens must match strictly to avoid noisy fuzzy results
      if (targetCoreTokens.some((t) => t === qToken || t.startsWith(qToken))) {
        matchedCount++;
        exactOrPrefixCount++;
        totalSim += 1;
      }
      continue;
    }

    const maxDist = getMaxEditDistance(qToken.length, relaxed);
    let bestTokenSim = 0;

    for (const tToken of targetCoreTokens) {
      if (tToken === qToken) {
        bestTokenSim = 1;
        exactOrPrefixCount++;
        break;
      }
      if (tToken.startsWith(qToken) && qToken.length >= 3) {
        const sim = Math.max(0.86, qToken.length / tToken.length);
        if (sim > bestTokenSim) bestTokenSim = sim;
        continue;
      }
      if (tToken.includes(qToken) && qToken.length >= 4) {
        const sim = Math.max(0.76, qToken.length / tToken.length);
        if (sim > bestTokenSim) bestTokenSim = sim;
        continue;
      }

      const dist = levenshteinDistance(qToken, tToken, maxDist);
      if (dist <= maxDist) {
        const maxLen = Math.max(qToken.length, tToken.length);
        const sim = 1 - dist / maxLen;
        if (sim >= minRatio && sim > bestTokenSim) {
          bestTokenSim = sim;
        }
      }
    }

    if (bestTokenSim > 0) {
      matchedCount++;
      totalSim += bestTokenSim;
    }
  }

  // Require all query core tokens to match for tight multi-word search,
  // or majority when relaxed / 3+ words.
  const requiredMatches = relaxed
    ? Math.max(1, Math.ceil(queryCoreTokens.length * 0.6))
    : queryCoreTokens.length <= 2
      ? queryCoreTokens.length
      : Math.ceil(queryCoreTokens.length * 0.66);

  if (matchedCount < requiredMatches) return 0;

  const avgSim = totalSim / queryCoreTokens.length;
  const coverage = matchedCount / queryCoreTokens.length;
  const targetCoverage = matchedCount / targetCoreTokens.length;
  const composite = avgSim * 0.65 + coverage * 0.25 + targetCoverage * 0.1 + (exactOrPrefixCount > 0 ? 0.03 : 0);

  if (!relaxed && composite < 0.64) return 0;
  if (relaxed && composite < 0.45) return 0;

  return Math.min(1, composite);
}

/**
 * Evaluate a single company record against a normalised search query.
 * Returns match metadata and deterministic rank/score, or null if no match.
 */
function matchCompany(record, ctx, relaxed = false) {
  const s = record._search;
  const { qCin, qNorm, qExpanded, qTokens, qCoreTokens, qCorePhrase, looksLikeCin } = ctx;

  // 1. Exact company number match (highest priority — never outranked by fuzzy name match)
  if (qCin && s.cinNorm === qCin) {
    return {
      company: record,
      matchType: 'exact-cin',
      matchLabel: 'Exact CIN match',
      matchedField: 'company_number',
      rankTier: 1,
      score: 1000,
    };
  }

  // 2. Exact registered name match
  if (qNorm && s.nameNorm === qNorm) {
    return {
      company: record,
      matchType: 'exact-name',
      matchLabel: 'Exact name match',
      matchedField: 'name',
      rankTier: 2,
      score: 940,
    };
  }
  if (qExpanded && s.nameExpanded === qExpanded) {
    return {
      company: record,
      matchType: 'exact-name',
      matchLabel: 'Exact name match',
      matchedField: 'name',
      rankTier: 2,
      score: 920,
    };
  }

  // 3. Exact previous name match
  if (s.oldNameNorm) {
    if (qNorm && s.oldNameNorm === qNorm) {
      return {
        company: record,
        matchType: 'exact-old-name',
        matchLabel: 'Exact previous name',
        matchedField: 'old_name',
        rankTier: 3,
        score: 880,
      };
    }
    if (qExpanded && s.oldNameExpanded === qExpanded) {
      return {
        company: record,
        matchType: 'exact-old-name',
        matchLabel: 'Exact previous name',
        matchedField: 'old_name',
        rankTier: 3,
        score: 860,
      };
    }
  }

  // 4. Partial company number match (when query has digits or looks like CIN fragment)
  if (qCin.length >= 3 && (looksLikeCin || /\d/.test(qCin)) && s.cinNorm.includes(qCin)) {
    const startsWith = s.cinNorm.startsWith(qCin);
    return {
      company: record,
      matchType: 'partial-cin',
      matchLabel: startsWith ? 'CIN starts with query' : 'Partial CIN match',
      matchedField: 'company_number',
      rankTier: 4,
      score: (startsWith ? 810 : 770) + (qCin.length / s.cinNorm.length) * 20,
    };
  }

  // 5. Registered name prefix match
  if (qExpanded && (s.nameNorm.startsWith(qNorm) || s.nameExpanded.startsWith(qExpanded))) {
    return {
      company: record,
      matchType: 'prefix-name',
      matchLabel: 'Name starts with query',
      matchedField: 'name',
      rankTier: 4,
      score: 740 + (qExpanded.length / Math.max(s.nameExpanded.length, 1)) * 20,
    };
  }

  // 6. Previous name prefix match
  if (
    s.oldNameExpanded &&
    qExpanded &&
    (s.oldNameNorm.startsWith(qNorm) || s.oldNameExpanded.startsWith(qExpanded))
  ) {
    return {
      company: record,
      matchType: 'prefix-old-name',
      matchLabel: 'Previous name match',
      matchedField: 'old_name',
      rankTier: 5,
      score: 690 + (qExpanded.length / Math.max(s.oldNameExpanded.length, 1)) * 20,
    };
  }

  // 7. Registered name partial substring match
  if (qExpanded && (s.nameNorm.includes(qNorm) || s.nameExpanded.includes(qExpanded))) {
    const wordBoundary = s.nameExpanded.includes(` ${qExpanded}`);
    return {
      company: record,
      matchType: 'partial-name',
      matchLabel: 'Name match',
      matchedField: 'name',
      rankTier: 6,
      score: (wordBoundary ? 640 : 615) + (qExpanded.length / Math.max(s.nameExpanded.length, 1)) * 18,
    };
  }

  // 8. Previous name partial substring match
  if (
    s.oldNameExpanded &&
    qExpanded &&
    (s.oldNameNorm.includes(qNorm) || s.oldNameExpanded.includes(qExpanded))
  ) {
    return {
      company: record,
      matchType: 'partial-old-name',
      matchLabel: 'Previous name match',
      matchedField: 'old_name',
      rankTier: 7,
      score: 575 + (qExpanded.length / Math.max(s.oldNameExpanded.length, 1)) * 18,
    };
  }

  // 9. Multi-token exact match (handles word order changes like "Logistics Manthan")
  if (qTokens.length >= 2) {
    const allInName = qCoreTokens.every((qt) => s.nameTokens.some((nt) => nt === qt || (qt.length >= 3 && nt.startsWith(qt))));
    if (allInName) {
      return {
        company: record,
        matchType: 'token-name',
        matchLabel: 'Name token match',
        matchedField: 'name',
        rankTier: 6,
        score: 600 + (qCoreTokens.length / Math.max(s.nameCoreTokens.length, 1)) * 15,
      };
    }

    if (s.oldNameTokens.length > 0) {
      const allInOld = qCoreTokens.every((qt) => s.oldNameTokens.some((ot) => ot === qt || (qt.length >= 3 && ot.startsWith(qt))));
      if (allInOld) {
        return {
          company: record,
          matchType: 'token-old-name',
          matchLabel: 'Previous name match',
          matchedField: 'old_name',
          rankTier: 7,
          score: 550 + (qCoreTokens.length / Math.max(s.oldNameCoreTokens.length, 1)) * 15,
        };
      }
    }
  }

  // 10. Fuzzy matching — disabled for very short queries (<= 2 chars) or pure CIN queries
  const effectiveQueryLen = qCorePhrase.replace(/\s/g, '').length;
  if (effectiveQueryLen < 3) return null;
  if (looksLikeCin && qCin.length >= 6 && /\d/.test(qCin)) {
    // Allow 1-2 character typo recovery on full-length CINs only
    if (qCin.length >= 16) {
      const dist = levenshteinDistance(qCin, s.cinNorm, 2);
      if (dist <= 2) {
        return {
          company: record,
          matchType: 'fuzzy-cin',
          matchLabel: 'Approximate CIN match',
          matchedField: 'company_number',
          rankTier: 8,
          score: 500 - dist * 20,
        };
      }
    }
    return null;
  }

  // Skip fuzzy matching if the user typed only generic legal words ("private", "limited", "india")
  const hasDistinctiveToken = qTokens.some((t) => !GENERIC_TOKENS.has(t));
  if (!hasDistinctiveToken) return null;

  const nameFuzzy = scoreFuzzyTokens(qCoreTokens, s.nameCoreTokens, relaxed);
  let namePhraseSim = 0;
  if (qCorePhrase.length >= 5 && s.nameCorePhrase.length >= 5) {
    const maxDist = getMaxEditDistance(qCorePhrase.length, relaxed);
    const d = levenshteinDistance(qCorePhrase, s.nameCorePhrase, maxDist);
    if (d <= maxDist) {
      namePhraseSim = 1 - d / Math.max(qCorePhrase.length, s.nameCorePhrase.length);
    }
  }
  const bestNameFuzzy = Math.max(nameFuzzy, namePhraseSim);

  let bestOldFuzzy = 0;
  if (s.oldNameCoreTokens.length > 0) {
    const oldFuzzy = scoreFuzzyTokens(qCoreTokens, s.oldNameCoreTokens, relaxed);
    let oldPhraseSim = 0;
    if (qCorePhrase.length >= 5 && s.oldNameCorePhrase.length >= 5) {
      const maxDist = getMaxEditDistance(qCorePhrase.length, relaxed);
      const d = levenshteinDistance(qCorePhrase, s.oldNameCorePhrase, maxDist);
      if (d <= maxDist) {
        oldPhraseSim = 1 - d / Math.max(qCorePhrase.length, s.oldNameCorePhrase.length);
      }
    }
    bestOldFuzzy = Math.max(oldFuzzy, oldPhraseSim);
  }

  if (bestNameFuzzy > 0 && bestNameFuzzy >= bestOldFuzzy) {
    return {
      company: record,
      matchType: 'fuzzy-name',
      matchLabel: 'Approximate match',
      matchedField: 'name',
      rankTier: 8,
      score: 400 + bestNameFuzzy * 95,
    };
  }

  if (bestOldFuzzy > 0) {
    return {
      company: record,
      matchType: 'fuzzy-old-name',
      matchLabel: 'Approx. previous name',
      matchedField: 'old_name',
      rankTier: 9,
      score: 300 + bestOldFuzzy * 95,
    };
  }

  return null;
}

function createQueryContext(rawQuery) {
  const trimmed = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  const qCin = normalizeCompanyNumber(trimmed);
  const qNorm = normalizeText(trimmed);
  const qExpanded = expandLegalAbbreviations(qNorm);
  const qTokens = getTokens(qExpanded);
  const qCoreTokens = getCoreTokens(qTokens);
  const qCorePhrase = qCoreTokens.join(' ');
  const looksLikeCin = CIN_PATTERN.test(qCin) || (/^[UL]?\d/.test(qCin) && qCin.length >= 4);

  return {
    trimmed,
    qCin,
    qNorm,
    qExpanded,
    qTokens,
    qCoreTokens,
    qCorePhrase,
    looksLikeCin,
  };
}

function compareRelevance(a, b) {
  if (a.rankTier !== b.rankTier) return a.rankTier - b.rankTier;
  if (Math.abs(b.score - a.score) > 0.0001) return b.score - a.score;
  const nameCmp = a.company.name.localeCompare(b.company.name, 'en', { sensitivity: 'base' });
  if (nameCmp !== 0) return nameCmp;
  return a.company.company_number.localeCompare(b.company.company_number);
}

/**
 * Search records with exact, partial, previous-name, CIN, token, and fuzzy matching.
 * Returns deterministically ranked match objects.
 */
export function searchCompanies(records, rawQuery) {
  const ctx = createQueryContext(rawQuery);
  if (!ctx.trimmed) {
    return records.map((company) => ({
      company,
      matchType: 'none',
      matchLabel: '',
      matchedField: null,
      rankTier: 99,
      score: 0,
    }));
  }

  const matches = [];
  for (let i = 0; i < records.length; i++) {
    const result = matchCompany(records[i], ctx, false);
    if (result) matches.push(result);
  }

  matches.sort(compareRelevance);
  return matches;
}

/**
 * Find a small set of genuinely close suggestions when a query yields zero results.
 * Never returns random companies.
 */
export function getCloseSuggestions(records, rawQuery, limit = 5) {
  const ctx = createQueryContext(rawQuery);
  if (!ctx.trimmed || ctx.qNorm.length < 3) return [];

  const matches = [];
  for (let i = 0; i < records.length; i++) {
    const result = matchCompany(records[i], ctx, true);
    if (result) matches.push(result);
  }

  matches.sort(compareRelevance);
  return matches.slice(0, limit);
}

/**
 * Filter match results by exact state and status values from the dataset.
 */
export function filterResults(results, { state = '', status = '' } = {}) {
  return results.filter((item) => {
    const c = item.company;
    if (state && c.state !== state) return false;
    if (status && c.status !== status) return false;
    return true;
  });
}

/**
 * Sort filtered results without mutating the underlying array or source dataset.
 */
export function sortResults(results, sortBy, hasQuery = false) {
  const copy = results.slice();

  const compareNullable = (aVal, bVal, dir = 1) => {
    if (aVal === null && bVal === null) return 0;
    if (aVal === null) return 1;
    if (bVal === null) return -1;
    return (aVal - bVal) * dir;
  };

  const tieBreak = (a, b) => {
    const nameCmp = a.company.name.localeCompare(b.company.name, 'en', { sensitivity: 'base' });
    if (nameCmp !== 0) return nameCmp;
    return a.company.company_number.localeCompare(b.company.company_number);
  };

  copy.sort((a, b) => {
    switch (sortBy) {
      case 'relevance':
        return hasQuery ? compareRelevance(a, b) : tieBreak(a, b);
      case 'name-asc':
        return tieBreak(a, b);
      case 'name-desc': {
        const cmp = b.company.name.localeCompare(a.company.name, 'en', { sensitivity: 'base' });
        return cmp !== 0 ? cmp : a.company.company_number.localeCompare(b.company.company_number);
      }
      case 'cin-asc':
        return a.company.company_number.localeCompare(b.company.company_number);
      case 'cin-desc':
        return b.company.company_number.localeCompare(a.company.company_number);
      case 'incorporated-desc': {
        const cmp = compareNullable(a.company._search.incorporatedTs, b.company._search.incorporatedTs, -1);
        return cmp !== 0 ? cmp : tieBreak(a, b);
      }
      case 'incorporated-asc': {
        const cmp = compareNullable(a.company._search.incorporatedTs, b.company._search.incorporatedTs, 1);
        return cmp !== 0 ? cmp : tieBreak(a, b);
      }
      case 'state-asc': {
        const cmp = (a.company.state || '').localeCompare(b.company.state || '', 'en', { sensitivity: 'base' });
        return cmp !== 0 ? cmp : tieBreak(a, b);
      }
      case 'status-asc': {
        const cmp = (a.company.status || '').localeCompare(b.company.status || '', 'en', { sensitivity: 'base' });
        return cmp !== 0 ? cmp : tieBreak(a, b);
      }
      case 'capital-desc': {
        const cmp = compareNullable(a.company._search.capitalNum, b.company._search.capitalNum, -1);
        return cmp !== 0 ? cmp : tieBreak(a, b);
      }
      case 'capital-asc': {
        const cmp = compareNullable(a.company._search.capitalNum, b.company._search.capitalNum, 1);
        return cmp !== 0 ? cmp : tieBreak(a, b);
      }
      default:
        return hasQuery ? compareRelevance(a, b) : tieBreak(a, b);
    }
  });

  return copy;
}

/**
 * Derive unique sorted filter options directly from the loaded dataset.
 */
export function getFilterOptions(records) {
  const stateSet = new Set();
  const statusSet = new Set();

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r.state) stateSet.add(r.state);
    if (r.status) statusSet.add(r.status);
  }

  return {
    states: Array.from(stateSet).sort((a, b) => a.localeCompare(b, 'en')),
    statuses: Array.from(statusSet).sort((a, b) => a.localeCompare(b, 'en')),
  };
}

/**
 * Escape a single CSV cell according to RFC 4180.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Build an RFC 4180 CSV string using the actual dataset headers and values.
 */
export function buildCsv(companies, headers = CSV_HEADERS) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (let i = 0; i < companies.length; i++) {
    const c = companies[i];
    lines.push(headers.map((h) => escapeCsvCell(c[h] ?? '')).join(','));
  }
  return lines.join('\r\n');
}

/**
 * Trigger a browser download of a CSV string with a safe filename.
 */
export function downloadCsv(csvContent, filename) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Sanitize a string for safe inclusion in a downloaded filename.
 */
export function sanitizeFilenamePart(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/**
 * Map a company status value to a subtle CSS modifier class.
 */
export function getStatusModifier(status) {
  const s = (status || '').toLowerCase();
  if (s === 'active') return 'active';
  if (s === 'amalgamated') return 'amalgamated';
  if (s === 'strike off') return 'strike-off';
  if (s === 'under liquidation') return 'liquidation';
  return 'neutral';
}

/* ==================== FILESURE INTELLIGENCE HELPERS ==================== */

const FIELD_LABELS = {
  company_number: 'Company number (CIN)',
  name: 'Registered company name',
  old_name: 'Previous company name',
};

const MATCH_TYPE_DETAILS = {
  'exact-cin': {
    matchCategory: 'Exact company number',
    rankingNote: 'Ranked highest — exact CIN matches always appear above name and approximate matches.',
    buildExplanation: () =>
      "Your search exactly matches this company's CIN.",
  },
  'exact-name': {
    matchCategory: 'Exact registered name',
    rankingNote: 'Ranked above previous-name, partial, and approximate matches.',
    buildExplanation: () =>
      'The registered company name matches your search.',
  },
  'exact-old-name': {
    matchCategory: 'Previous company name',
    rankingNote: 'Ranked directly below exact current registered names and above partial matches.',
    buildExplanation: (c) =>
      `Your query matches the company's previously registered name. Its current registered name is ${c.name}.`,
  },
  'partial-cin': {
    matchCategory: 'Partial company number',
    rankingNote: 'Ranked above general substring and approximate name matches.',
    buildExplanation: () =>
      "Your search matches part of this company's CIN identifier.",
  },
  'prefix-name': {
    matchCategory: 'Name prefix match',
    rankingNote: 'Starts-with name matches rank above mid-name partial and approximate matches.',
    buildExplanation: () =>
      'The registered company name starts with your search text.',
  },
  'prefix-old-name': {
    matchCategory: 'Previous company name',
    rankingNote: 'Ranked below current-name prefix matches and above approximate matches.',
    buildExplanation: (c) =>
      `This company was found because its previously registered name starts with your search text. Its current registered name is ${c.name}.`,
  },
  'partial-name': {
    matchCategory: 'Partial name match',
    rankingNote: 'Ranked below exact and prefix matches, and above approximate matches.',
    buildExplanation: () =>
      'The search text appears within the registered company name.',
  },
  'partial-old-name': {
    matchCategory: 'Previous company name',
    rankingNote: 'Ranked below current-name partial matches and above approximate matches.',
    buildExplanation: (c) =>
      `This company was found using its previously registered name. Its current registered name is ${c.name}.`,
  },
  'token-name': {
    matchCategory: 'Token match',
    rankingNote: 'All important search words match this name regardless of order.',
    buildExplanation: () =>
      "The important words in your search match this company's name, even though their order differs.",
  },
  'token-old-name': {
    matchCategory: 'Previous company name',
    rankingNote: 'All important search words match this previous name regardless of order.',
    buildExplanation: (c) =>
      `The important words in your search match this company's previously registered name. Its current registered name is ${c.name}.`,
  },
  'fuzzy-cin': {
    matchCategory: 'Approximate CIN match',
    rankingNote: 'Ranked below exact and partial matches.',
    buildExplanation: () =>
      "The company's CIN is very similar to your search. A minor character difference was detected.",
  },
  'fuzzy-name': {
    matchCategory: 'Approximate match',
    rankingNote: 'Ranked below exact, prefix, and partial matches.',
    buildExplanation: () =>
      'The company name is similar to your search. A minor spelling difference was detected.',
  },
  'fuzzy-old-name': {
    matchCategory: 'Approximate previous name',
    rankingNote: 'Ranked below exact, partial, and current-name approximate matches.',
    buildExplanation: (c) =>
      `This company's previously registered name is similar to your search with a minor spelling difference. Its current registered name is ${c.name}.`,
  },
};

/**
 * Build a deterministic, honest explanation for why the search engine returned
 * a given match result. Returns null for unmatched (empty-query) records.
 * Never fabricates similarity percentages.
 */
export function getMatchExplanation(item, rawQuery) {
  if (!item || !item.matchType || item.matchType === 'none' || !item.company) {
    return null;
  }

  const meta = MATCH_TYPE_DETAILS[item.matchType];
  if (!meta) return null;

  const company = item.company;
  const matchedField = item.matchedField || 'name';
  const matchedValue = company[matchedField] || '';

  return {
    query: typeof rawQuery === 'string' ? rawQuery.trim() : '',
    normalizedQuery:
      matchedField === 'company_number'
        ? normalizeCompanyNumber(rawQuery)
        : normalizeText(rawQuery),
    matchType: item.matchType,
    matchCategory: meta.matchCategory,
    matchedField,
    matchedFieldLabel: FIELD_LABELS[matchedField] || matchedField,
    matchedValue,
    explanation: meta.buildExplanation(company),
    rankingNote: meta.rankingNote,
    rankTier: item.rankTier,
  };
}

/**
 * Extract the closest real word/phrase correction from the top fuzzy candidate
 * so the UI can show "Did you mean ...?" without inventing names or auto-replacing input.
 */
function buildTypoCorrection(ctx, topMatch) {
  if (!topMatch || !topMatch.matchType.startsWith('fuzzy') || topMatch.matchType === 'fuzzy-cin') {
    return null;
  }

  const sourceField = topMatch.matchedField === 'old_name' && topMatch.company.old_name
    ? topMatch.company.old_name
    : topMatch.company.name;

  const sourceWords = sourceField
    .replace(/[().,\-_/&]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (ctx.qCoreTokens.length === 0 || sourceWords.length === 0) return null;

  const correctedTokens = [];
  let changed = false;

  for (const qToken of ctx.qCoreTokens) {
    if (qToken.length < 3) {
      correctedTokens.push(qToken);
      continue;
    }

    const maxDist = getMaxEditDistance(qToken.length, false);
    let bestWord = null;
    let bestDist = Infinity;

    for (const sWord of sourceWords) {
      const sNorm = sWord.toLowerCase();
      if (GENERIC_TOKENS.has(sNorm)) continue;
      if (sNorm === qToken) {
        bestWord = sWord;
        bestDist = 0;
        break;
      }
      const dist = levenshteinDistance(qToken, sNorm, maxDist);
      if (dist <= maxDist && dist < bestDist) {
        bestDist = dist;
        bestWord = sWord;
      }
    }

    if (bestWord && bestDist > 0) {
      correctedTokens.push(bestWord);
      changed = true;
    } else if (bestWord) {
      correctedTokens.push(bestWord);
    }
  }

  if (!changed || correctedTokens.length === 0) return null;

  const suggestedTerm = correctedTokens.join(' ');
  if (normalizeText(suggestedTerm) === ctx.qNorm) return null;

  return {
    suggestedTerm,
    label: `Did you mean ${suggestedTerm}?`,
    sampleCompany: topMatch.company,
    matchedField: topMatch.matchedField,
  };
}

/**
 * Deterministically classify user search intent based on query shape and actual
 * search engine results. Uses zero external AI or probabilistic guessing.
 */
export function classifySearchIntent(rawQuery, topMatches = []) {
  const ctx = createQueryContext(rawQuery);
  if (!ctx.trimmed || ctx.trimmed.length < 2) return null;

  const top = topMatches[0] || null;
  const hasOnlyOldNameTop = Boolean(top && top.matchedField === 'old_name');
  const hasFuzzyOnly = Boolean(
    top &&
      top.matchType.startsWith('fuzzy') &&
      !topMatches.some((m) => !m.matchType.startsWith('fuzzy'))
  );

  // Full CIN pattern or long CIN-like string
  if (CIN_PATTERN.test(ctx.qCin) || (ctx.looksLikeCin && ctx.qCin.length >= 16)) {
    return {
      intent: 'cin',
      label: 'Searching by CIN',
      description: 'Full company identification number detected — exact CIN matches rank first.',
      correction: null,
    };
  }

  // Partial CIN identifier
  if (
    ctx.qCin.length >= 3 &&
    (ctx.looksLikeCin || /\d/.test(ctx.qCin)) &&
    (!top || top.matchedField === 'company_number')
  ) {
    return {
      intent: 'partial-cin',
      label: 'Searching by partial CIN',
      description: 'Matching digits and fragments within company numbers.',
      correction: null,
    };
  }

  // Fuzzy / approximate spelling match
  if (hasFuzzyOnly) {
    const correction = buildTypoCorrection(ctx, top);
    return {
      intent: 'fuzzy',
      label: 'Looking for approximate matches',
      description: correction
        ? `No exact match found. Showing close spelling matches for “${correction.suggestedTerm}”.`
        : 'No exact match found. Showing companies with similar spelling.',
      correction,
    };
  }

  // Previous company name match
  if (hasOnlyOldNameTop) {
    return {
      intent: 'old-name',
      label: 'Searching previous company names',
      description: 'Top match was found through a previously registered name.',
      correction: null,
    };
  }

  // Default: registered company name search
  return {
    intent: 'name',
    label: 'Searching company names',
    description:
      top && top.matchType === 'token-name'
        ? 'Matching important words across registered names regardless of word order.'
        : 'Matching registered names and previous company names.',
    correction: null,
  };
}

export const COMPARISON_FIELDS = [
  { key: 'name', label: 'Registered company name', format: (v) => v || 'Not available' },
  { key: 'company_number', label: 'Company number (CIN)', format: (v) => v || 'Not available', mono: true },
  { key: 'old_name', label: 'Previous company name', format: (v) => v || 'Not available' },
  { key: 'state', label: 'State', format: (v) => v || 'Not available' },
  { key: 'incorporated', label: 'Incorporation date', format: (v) => (v ? formatDate(v) : 'Not available') },
  { key: 'status', label: 'Company status', format: (v) => v || 'Not available', isStatus: true },
  { key: 'paid_up_capital_inr', label: 'Paid-up capital', format: (v) => (v ? formatINR(v) : 'Not available') },
];

/**
 * Compare 2 to 3 company records using only actual dataset columns.
 * Marks rows as different strictly from source values and never fabricates differences.
 */
export function compareCompanies(companies = []) {
  const validCompanies = companies.filter((c) => c && c.company_number);
  const rows = COMPARISON_FIELDS.map((field) => {
    const rawValues = validCompanies.map((c) => String(c[field.key] ?? '').trim());
    const formattedValues = rawValues.map((v) => field.format(v));
    const uniqueValues = new Set(rawValues);
    const isDifferent = validCompanies.length >= 2 && uniqueValues.size > 1;

    return {
      key: field.key,
      label: field.label,
      mono: Boolean(field.mono),
      isStatus: Boolean(field.isStatus),
      rawValues,
      formattedValues,
      isDifferent,
    };
  });

  const differentCount = rows.filter((r) => r.isDifferent).length;
  const sameCount = rows.length - differentCount;
  const nameRow = rows.find((r) => r.key === 'name');
  const duplicateNameMatch = Boolean(nameRow && !nameRow.isDifferent && validCompanies.length >= 2);

  return {
    companies: validCompanies,
    rows,
    differentCount,
    sameCount,
    hasDifferences: differentCount > 0,
    duplicateNameMatch,
  };
}

/**
 * Compute real duplicate registered-name summary from the loaded dataset.
 */
export function getDuplicateNameSummary(records = []) {
  const counts = new Map();
  for (let i = 0; i < records.length; i++) {
    const name = records[i].name;
    if (!name) continue;
    counts.set(name, (counts.get(name) || 0) + 1);
  }

  let duplicateGroupCount = 0;
  let duplicateRecordCount = 0;
  let exampleName = '';
  let exampleCount = 0;

  for (const [name, count] of counts.entries()) {
    if (count > 1) {
      duplicateGroupCount++;
      duplicateRecordCount += count;
      if (count > exampleCount || (count === exampleCount && name.localeCompare(exampleName) < 0)) {
        exampleName = name;
        exampleCount = count;
      }
    }
  }

  return {
    duplicateGroupCount,
    duplicateRecordCount,
    exampleName,
    exampleCount,
  };
}
