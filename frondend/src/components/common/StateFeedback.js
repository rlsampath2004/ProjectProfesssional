import React from 'react';

/**
 * RULE 2: LOADING STATE — Show the shape of what is coming, not a generic spinner.
 * Shimmering table rows matching exact data grid layout.
 */
export function TableSkeleton({ rows = 6, cols = 8, pureBlack = true }) {
  const rowArray = Array.from({ length: rows });
  const colArray = Array.from({ length: cols });

  return (
    <>
      {rowArray.map((_, rIdx) => (
        <tr key={rIdx} className={pureBlack ? 'kd-pure-black-row-skeleton' : ''}>
          {colArray.map((_, cIdx) => (
            <td key={cIdx} className="py-3 px-3">
              <div 
                className="kd-skeleton-bar rounded-1"
                style={{
                  height: cIdx === 0 ? '14px' : cIdx === 1 ? '16px' : '13px',
                  width: cIdx === 0 ? '60px' : cIdx === 1 ? '75%' : cIdx === cols - 1 ? '45px' : '60%',
                  opacity: 0.85
                }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/**
 * RULE 2: CARD SKELETON — Shape of KPI & overview cards while data is syncing.
 */
export function CardSkeleton({ count = 3 }) {
  return (
    <div className="row g-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="col-12 col-md-4">
          <div className="card kd-pure-black-card p-3 h-100 border border-secondary border-opacity-25">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div className="kd-skeleton-bar rounded" style={{ height: '14px', width: '40%' }}></div>
              <div className="kd-skeleton-bar rounded-circle" style={{ height: '24px', width: '24px' }}></div>
            </div>
            <div className="kd-skeleton-bar rounded mb-2" style={{ height: '28px', width: '60%' }}></div>
            <div className="kd-skeleton-bar rounded" style={{ height: '12px', width: '85%' }}></div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * RULE 1: EMPTY STATE — Say WHY it is empty, then give the NEXT STEP.
 */
export function EmptyState({ 
  icon = 'bi-inbox', 
  title = 'No Records Found', 
  reason = 'There are no active entries registered in this database view yet.',
  nextStep = 'Register a new entry or import existing records to begin tracking.',
  actionText = 'Create New Record',
  onAction,
  secondaryActionText,
  onSecondaryAction
}) {
  return (
    <div className="kd-pure-black-card p-5 text-center my-3 border border-secondary border-opacity-25">
      <div 
        className="mx-auto mb-3 d-flex align-items-center justify-content-center text-primary"
        style={{
          width: '56px',
          height: '56px',
          borderRadius: '12px',
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          fontSize: '1.6rem'
        }}
      >
        <i className={`bi ${icon}`}></i>
      </div>

      <h5 className="text-white fw-bold mb-1 text-uppercase" style={{ letterSpacing: '0.03em' }}>
        {title}
      </h5>

      {/* WHY it is empty */}
      <div className="d-inline-flex align-items-center gap-1.5 px-3 py-1 mb-2 rounded-pill kd-state-badge-pill border border-secondary border-opacity-50 text-secondary small font-monospace">
        <i className="bi bi-info-circle text-info"></i>
        <span>Why it's empty: {reason}</span>
      </div>

      {/* NEXT STEP */}
      <p className="text-muted small mx-auto mb-4" style={{ maxWidth: '520px', lineHeight: '1.5' }}>
        <strong className="text-white">Next Step: </strong>{nextStep}
      </p>

      {/* Action buttons */}
      <div className="d-flex align-items-center justify-content-center gap-2 flex-wrap">
        {onAction && actionText && (
          <button className="kd-btn-solid px-3 py-2" onClick={onAction}>
            <i className="bi bi-plus-circle me-1"></i> {actionText}
          </button>
        )}
        {onSecondaryAction && secondaryActionText && (
          <button className="kd-btn-outline px-3 py-2" onClick={onSecondaryAction}>
            <i className="bi bi-file-earmark-spreadsheet me-1"></i> {secondaryActionText}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * RULE 3: ERROR STATE — What went wrong, whose fault, and how to fix it.
 */
export function ErrorState({
  title = 'System Operation Failed',
  message = 'Failed to synchronize records with the primary backend service.',
  fault = 'server', // 'client' | 'server' | 'network' | 'auth'
  remedy = 'Verify your backend service on port 8080 is operational, or retry the operation with local cache.',
  onRetry,
  onFallbackToCache
}) {
  const faultLabels = {
    client: { label: 'Client Input / State Issue', badge: 'bg-warning text-dark', icon: 'bi-person-exclamation' },
    server: { label: 'Backend Server / Database Outage', badge: 'bg-danger text-white', icon: 'bi-server' },
    network: { label: 'Network Disconnection / Timeout', badge: 'bg-info text-dark', icon: 'bi-wifi-off' },
    auth: { label: 'Authentication / Token Expired', badge: 'bg-secondary text-white', icon: 'bi-shield-slash' }
  };

  const currentFault = faultLabels[fault] || faultLabels.server;

  return (
    <div className="kd-pure-black-card kd-error-state-card p-4 my-3 border border-danger border-opacity-50">
      <div className="d-flex align-items-start gap-3">
        <div 
          className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 text-danger"
          style={{ width: '44px', height: '44px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)' }}
        >
          <i className="bi bi-exclamation-triangle-fill fs-5"></i>
        </div>

        <div className="flex-grow-1 text-start">
          <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
            <h6 className="fw-bold mb-0 text-white text-uppercase" style={{ letterSpacing: '0.02em' }}>
              {title}
            </h6>
            <span className={`badge ${currentFault.badge} font-monospace small px-2 py-0.5`}>
              <i className={`bi ${currentFault.icon} me-1`}></i>
              Fault: {currentFault.label}
            </span>
          </div>

          {/* What went wrong */}
          <p className="text-secondary small mb-2">
            <strong className="text-light">What went wrong:</strong> {message}
          </p>

          {/* How to fix it */}
          <div className="p-2.5 rounded-2 kd-state-subbox border border-secondary border-opacity-40 mb-3 small">
            <div className="text-info fw-semibold font-monospace mb-1" style={{ fontSize: '11px' }}>
              <i className="bi bi-tools me-1"></i> HOW TO FIX IT:
            </div>
            <div className="text-secondary font-monospace" style={{ fontSize: '12px', lineHeight: '1.4' }}>
              {remedy}
            </div>
          </div>

          {/* Actions */}
          <div className="d-flex align-items-center gap-2">
            {onRetry && (
              <button className="btn btn-sm btn-outline-danger px-3 py-1 font-monospace" onClick={onRetry}>
                <i className="bi bi-arrow-clockwise me-1"></i> Retry Action
              </button>
            )}
            {onFallbackToCache && (
              <button className="btn btn-sm btn-outline-secondary px-3 py-1 font-monospace" onClick={onFallbackToCache}>
                <i className="bi bi-hdd me-1"></i> Use Local Cache
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * RULE 6: NO SEARCH RESULTS — Fix the typo for them and suggest what to search next.
 */
export function NoSearchResults({
  query = '',
  onClear,
  onApplySuggestion,
  suggestedTerm = '',
  suggestedFilters = ['Laptops', 'ThinkPad', 'Head Office', 'Printers', 'In Use']
}) {
  // Simple heuristic typo fixer if not explicitly provided
  const findTypoSuggestion = (q) => {
    if (!q) return null;
    const lower = q.toLowerCase().trim();
    const dictionary = {
      'laptp': 'Laptop',
      'lpatop': 'Laptop',
      'laptob': 'Laptop',
      'thnkpad': 'ThinkPad',
      'thikpad': 'ThinkPad',
      'dell': 'Dell Latitude',
      'del': 'Dell',
      'printr': 'Printer',
      'prnter': 'Printer',
      'hp': 'HP LaserJet',
      'marne': 'Marine Lines',
      'marinelns': 'Marine Lines',
      'bhiwndi': 'Bhiwandi',
      'andheri': 'Andheri',
      'used': 'Available',
      'avail': 'Available'
    };
    return dictionary[lower] || null;
  };

  const detectedTypo = suggestedTerm || findTypoSuggestion(query);

  return (
    <div className="kd-pure-black-card p-4 text-center my-3 border border-secondary border-opacity-30">
      <div 
        className="mx-auto mb-2 d-flex align-items-center justify-content-center text-warning"
        style={{
          width: '46px',
          height: '46px',
          borderRadius: '10px',
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          fontSize: '1.3rem'
        }}
      >
        <i className="bi bi-search"></i>
      </div>

      <h6 className="text-white fw-bold mb-1">No Results for "{query}"</h6>
      
      {/* Typo Auto-Fix Suggestion */}
      {detectedTypo && (
        <div className="mb-3">
          <span className="text-secondary small">Did you mean: </span>
          <button 
            type="button" 
            className="btn btn-sm btn-link text-info p-0 font-monospace text-decoration-none fw-bold"
            onClick={() => onApplySuggestion && onApplySuggestion(detectedTypo)}
          >
            "{detectedTypo}" <i className="bi bi-arrow-right-short"></i>
          </button>
        </div>
      )}

      {/* Suggested Next Searches */}
      <div className="mb-3">
        <span className="text-secondary small d-block mb-1.5 font-monospace" style={{ fontSize: '11px' }}>
          SUGGESTED FILTERS TO TRY NEXT:
        </span>
        <div className="d-flex align-items-center justify-content-center gap-1.5 flex-wrap">
          {suggestedFilters.map((term, i) => (
            <button
              key={i}
              type="button"
              className="btn btn-sm px-2.5 py-0.5 rounded-pill font-monospace kd-filter-suggestion-btn"
              style={{ fontSize: '11px' }}
              onClick={() => onApplySuggestion && onApplySuggestion(term)}
            >
              + {term}
            </button>
          ))}
        </div>
      </div>

      {onClear && (
        <button className="btn btn-sm btn-outline-secondary font-monospace px-3 py-1" onClick={onClear}>
          <i className="bi bi-x-circle me-1"></i> Clear Search Filter
        </button>
      )}
    </div>
  );
}

/**
 * RULE 7: PERMISSION DENIED — Explain WHY you need it and give a WAY BACK.
 */
export function PermissionDeniedModal({
  show,
  onClose,
  requiredRole = 'Security Officer / Executive Admin (RBAC L3)',
  actionName = 'execute this executive-level configuration change',
  onBackToDashboard
}) {
  if (!show) return null;

  return (
    <div 
      className="modal fade show d-block" 
      style={{ backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', zIndex: 1070 }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content kd-pure-black-card border border-warning border-opacity-40 p-4">
          <div className="d-flex align-items-center gap-3 mb-3">
            <div 
              className="rounded-3 d-flex align-items-center justify-content-center text-warning flex-shrink-0"
              style={{ width: '48px', height: '48px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)' }}
            >
              <i className="bi bi-shield-slash fs-4"></i>
            </div>
            <div>
              <h5 className="modal-title fw-bold text-white mb-0">Permission Denied (HTTP 403)</h5>
              <span className="badge bg-warning text-dark font-monospace small">ACCESS RESTRICTED</span>
            </div>
          </div>

          <div className="p-3 kd-state-subbox rounded-2 border border-secondary border-opacity-30 mb-3">
            <div className="text-secondary small mb-2">
              You do not have sufficient permissions to <strong className="text-light">{actionName}</strong>.
            </div>
            <div className="text-info font-monospace small mb-1">
              <i className="bi bi-key me-1"></i> Required Clearance: <strong>{requiredRole}</strong>
            </div>
            <div className="text-secondary font-monospace" style={{ fontSize: '11px', lineHeight: '1.4' }}>
              <strong>Why this permission is required:</strong> Kothari Distributors enterprise security policies isolate hardware decommissioning, bulk ledger modifications, and encryption settings to prevent accidental data loss across shared workstations.
            </div>
          </div>

          <div className="d-flex align-items-center justify-content-between gap-2">
            <button className="btn btn-outline-secondary font-monospace btn-sm" onClick={onClose}>
              Dismiss
            </button>
            <button 
              className="kd-btn-solid px-3 py-1.5" 
              onClick={() => {
                onClose();
                if (onBackToDashboard) onBackToDashboard();
              }}
            >
              <i className="bi bi-arrow-left me-1"></i> Return to Executive Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * RULE 9: INLINE FIELD ERROR — Flag the exact field inline, with HOW TO FIX IT.
 */
export function InlineFieldError({ error, howToFix }) {
  if (!error) return null;
  return (
    <div className="kd-field-error-wrapper mt-1.5 text-start animate-fade-in">
      <div className="d-flex align-items-start gap-1 text-danger font-monospace" style={{ fontSize: '11px' }}>
        <i className="bi bi-exclamation-circle-fill flex-shrink-0 mt-0.5"></i>
        <span>{error}</span>
      </div>
      {howToFix && (
        <div className="d-flex align-items-start gap-1 text-info font-monospace ms-3 mt-0.5" style={{ fontSize: '10.5px' }}>
          <i className="bi bi-lightbulb-fill flex-shrink-0 mt-0.5"></i>
          <span>Fix: {howToFix}</span>
        </div>
      )}
    </div>
  );
}

/**
 * RULE 10: SUCCESS STATE — CONFIRM, reassure, then show WHAT HAPPENS NEXT.
 */
export function SuccessModal({
  show,
  onClose,
  title = 'Operation Successful',
  confirmation = 'The record was saved successfully.',
  reassurance = 'Database synchronized and committed to the primary hardware ledger. Audit log entry recorded.',
  nextSteps = []
}) {
  if (!show) return null;

  return (
    <div 
      className="modal fade show d-block" 
      style={{ backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', zIndex: 1070 }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content kd-pure-black-card border border-success border-opacity-40 p-4">
          
          {/* Header */}
          <div className="d-flex align-items-center gap-3 mb-3">
            <div 
              className="rounded-circle d-flex align-items-center justify-content-center text-success flex-shrink-0"
              style={{ width: '48px', height: '48px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.3)' }}
            >
              <i className="bi bi-check2-circle fs-3"></i>
            </div>
            <div>
              <span className="badge bg-success bg-opacity-20 text-success border border-success border-opacity-30 font-monospace small mb-1">
                CONFIRMED
              </span>
              <h5 className="modal-title fw-bold text-white mb-0">{title}</h5>
            </div>
          </div>

          {/* 1. Confirmation */}
          <div className="p-3 kd-state-subbox rounded-2 border border-secondary border-opacity-30 mb-3 text-start">
            <div className="text-light fw-semibold small mb-1">
              <i className="bi bi-check2 me-1 text-success"></i> {confirmation}
            </div>

            {/* 2. Reassurance */}
            <div className="text-secondary font-monospace mt-2 pt-2 border-top border-secondary border-opacity-25" style={{ fontSize: '11px' }}>
              <strong className="text-info"><i className="bi bi-shield-check me-1"></i> Data Reassurance: </strong>
              {reassurance}
            </div>
          </div>

          {/* 3. What Happens Next */}
          {nextSteps && nextSteps.length > 0 && (
            <div className="mb-3 text-start">
              <span className="text-secondary font-monospace small d-block mb-2" style={{ fontSize: '11px' }}>
                WHAT HAPPENS NEXT:
              </span>
              <div className="d-flex flex-column gap-2">
                {nextSteps.map((step, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`btn btn-sm d-flex align-items-center justify-content-between p-2 font-monospace ${step.primary ? 'kd-btn-solid' : 'kd-btn-outline'}`}
                    style={{ fontSize: '12px' }}
                    onClick={() => {
                      if (step.action) step.action();
                      onClose();
                    }}
                  >
                    <span>
                      <i className={`bi ${step.icon || 'bi-arrow-right-short'} me-1.5`}></i>
                      {step.label}
                    </span>
                    <i className="bi bi-chevron-right small opacity-75"></i>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="d-flex justify-content-end mt-2">
            <button className="btn btn-outline-secondary btn-sm font-monospace px-3 py-1" onClick={onClose}>
              Dismiss
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}

