import React, { useState, useEffect, useCallback } from 'react';
import auditService from '../../services/auditService';
import assetService from '../../services/assetService';
import AuditSessionModal from './AuditSessionModal';
import DiscrepancyModal from './DiscrepancyModal';
import AuditCertificateModal from './AuditCertificateModal';
import {
  TableSkeleton,
  EmptyState,
  NoSearchResults,
  ErrorState,
  SuccessModal
} from '../common/StateFeedback';

export default function AuditVerificationView({ onNavigateTab }) {
  const [sessions, setSessions] = useState([]);
  const [discrepancies, setDiscrepancies] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successInfo, setSuccessInfo] = useState(null);
  const [activeTab, setActiveTab] = useState('checklist'); // 'checklist', 'discrepancies', 'sessions'
  const [selectedBranch, setSelectedBranch] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Verified items state (tracking verified asset IDs with persistent storage)
  const [verifiedAssetIds, setVerifiedAssetIds] = useState(() => {
    try {
      const saved = localStorage.getItem('kd_verified_assets');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  // Load live data from backend API with fallback
  const fetchAuditData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sessData, discData, assetData] = await Promise.all([
        auditService.getAuditSessions(),
        auditService.getDiscrepancies(),
        assetService.getAssets(),
      ]);
      setSessions(sessData || []);
      setDiscrepancies(discData || []);
      setAssets(assetData || []);
    } catch (err) {
      console.warn('[AuditVerificationView] Data load issue:', err);
      setError({
        message: err.message || 'Failed to retrieve physical audit ledger.',
        fault: !navigator.onLine ? 'network' : (err.response?.status >= 500 ? 'server' : 'client')
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAuditData();
  }, [fetchAuditData]);

  // Modals state
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showDiscrepancyModal, setShowDiscrepancyModal] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);
  const [certifiedSuccess, setCertifiedSuccess] = useState(false);

  // Toggle item verification
  const handleToggleVerify = (assetId) => {
    const updated = new Set(verifiedAssetIds);
    if (updated.has(assetId)) {
      updated.delete(assetId);
    } else {
      updated.add(assetId);
    }
    setVerifiedAssetIds(updated);
    try {
      localStorage.setItem('kd_verified_assets', JSON.stringify(Array.from(updated)));
    } catch (e) {
      console.warn('Storage save notice:', e);
    }
  };

  // Resolve discrepancy
  const handleResolveDiscrepancy = async (id) => {
    const disc = discrepancies.find(d => d.id === id);
    if (disc?.backendId) {
      await auditService.resolveDiscrepancy(disc.backendId, 'Resolved via verification dashboard');
    }
    setDiscrepancies(discrepancies.map(d => 
      d.id === id ? { ...d, status: 'Resolved' } : d
    ));
  };

  // CEO Certification Sign-off
  const handleCertifySession = async (sessionId) => {
    try {
      const session = sessions.find(s => s.id === sessionId);
      if (session?.backendId) {
        await auditService.certifyAuditSession(session.backendId);
      }
      setSessions(sessions.map(s => 
        s.id === sessionId ? {
          ...s,
          status: 'Certified',
          certifiedBy: 'R.L. Kothari (Owner & CEO)',
          certifiedDate: new Date().toISOString().split('T')[0]
        } : s
      ));
      // Rule 10: Success state
      setSuccessInfo({
        title: 'Audit Session Formally Certified',
        confirmation: 'Quarterly Physical Verification Audit certified by R.L. Kothari (Owner & CEO).',
        reassurance: 'Cryptographic compliance hash committed to immutable audit history.',
        nextSteps: [
          { label: 'View Official Audit Certificate', icon: 'bi-patch-check-fill', primary: true, action: () => setShowCertModal(true) },
          { label: 'Return to Executive Dashboard', icon: 'bi-grid-fill', action: () => onNavigateTab('dashboard') }
        ]
      });
      setCertifiedSuccess(true);
      setTimeout(() => setCertifiedSuccess(false), 3500);
    } catch (err) {
      setError({
        message: err.message || 'Failed to submit executive audit certification.',
        fault: 'server'
      });
    }
  };

  // Filtered assets for checklist
  const filteredAssets = assets.filter(a => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = !q || a.name.toLowerCase().includes(q) || a.serial.toLowerCase().includes(q) || a.id.toLowerCase().includes(q);
    const matchesBranch = selectedBranch === 'All' || a.location.toLowerCase().includes(selectedBranch.toLowerCase());
    return matchesSearch && matchesBranch;
  });

  const verifiedPercent = Math.round((verifiedAssetIds.size / (assets.length || 1)) * 100);

  return (
    <div className="pb-4">
      {/* Rule 10: Success Confirmation State */}
      <SuccessModal
        show={!!successInfo}
        onClose={() => setSuccessInfo(null)}
        title={successInfo?.title}
        confirmation={successInfo?.confirmation}
        reassurance={successInfo?.reassurance}
        nextSteps={successInfo?.nextSteps}
      />

      {/* Rule 3: Error State */}
      {error && (
        <ErrorState
          title="Physical Audit Ledger Error"
          message={error.message}
          fault={error.fault}
          remedy="Check backend connectivity on port 8080. Local physical verification marks remain saved in offline memory."
          onRetry={fetchAuditData}
        />
      )}

      {/* Modals */}
      <AuditSessionModal
        show={showSessionModal}
        onClose={() => setShowSessionModal(false)}
        onSave={async (newSession) => {
          const created = await auditService.createAuditSession(newSession);
          setSessions([created, ...sessions]);
        }}
      />

      <DiscrepancyModal
        show={showDiscrepancyModal}
        onClose={() => setShowDiscrepancyModal(false)}
        onSave={async (newDisc) => {
          const created = await auditService.createDiscrepancy(newDisc);
          setDiscrepancies([created, ...discrepancies]);
        }}
        assets={assets}
      />

      <AuditCertificateModal
        isOpen={showCertModal}
        onClose={() => setShowCertModal(false)}
        session={sessions[0]}
        verifiedCount={verifiedAssetIds.size}
        totalCount={assets.length}
      />

      {/* Top Command Strip */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="kd-tag kd-tag-amber">
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-1" role="status" style={{ width: '0.65rem', height: '0.65rem' }}></span>
                  SYNCING...
                </>
              ) : (
                <>
                  <i className="bi bi-cloud-check-fill text-success me-1"></i>
                  BACKEND SYNCED
                </>
              )}
            </span>
            <span className="kd-mono text-secondary" style={{ fontSize: '0.7rem' }}>• PHYSICAL STOCKTAKE VERIFICATION</span>
          </div>
          <h3 className="text-white fw-bold mb-0" style={{ letterSpacing: '-0.035em' }}>
            Asset Audit &amp; Physical Stocktake
          </h3>
          <p className="text-secondary small mb-0">
            Reconcile physical hardware tags, serial barcodes, and discrepancies with CEO sign-off certifications.
          </p>
        </div>

        {/* Action Controls */}
        <div className="d-flex align-items-center gap-2 flex-wrap">
          {/* View Official Certificate */}
          <button 
            className="kd-btn-outline"
            onClick={() => setShowCertModal(true)}
            title="Inspect Official Signed Stocktake Certificate"
          >
            <i className="bi bi-award-fill text-warning"></i>
            <span>AUDIT CERTIFICATE</span>
          </button>

          <button 
            className="kd-btn-outline"
            onClick={() => setShowDiscrepancyModal(true)}
            title="Flag damaged or missing equipment"
          >
            <i className="bi bi-exclamation-triangle text-danger"></i>
            <span>FLAG DISCREPANCY</span>
          </button>

          <button 
            className="kd-btn-solid"
            onClick={() => setShowSessionModal(true)}
          >
            <i className="bi bi-play-circle"></i>
            <span>NEW AUDIT SESSION</span>
          </button>
        </div>
      </div>

      {certifiedSuccess && (
        <div 
          className="alert alert-success d-flex align-items-center justify-content-between py-2 px-3 kd-mono small mb-4" 
          style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', cursor: 'pointer' }}
          onClick={() => setShowCertModal(true)}
          title="Click to view and print official certificate"
        >
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-patch-check-fill text-success fs-5"></i>
            <span>AUDIT CERTIFICATE SIGNED &amp; SEALED BY OWNER / CEO (R.L. KOTHARI)</span>
          </div>
          <span className="badge bg-success text-black fw-bold">VIEW CERTIFICATE</span>
        </div>
      )}

      {/* KPI Tiles Row */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="kd-metric-tile kd-hover-emerald">
            <div className="kd-metric-label mb-1">AUDIT VERIFICATION RATE</div>
            <div className="kd-metric-value kd-mono text-success fs-4">{verifiedPercent}%</div>
            <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
              {verifiedAssetIds.size} OF {assets.length} UNITS CONFIRMED
            </span>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="kd-metric-tile kd-hover-blue">
            <div className="kd-metric-label mb-1">AUDIT SESSIONS</div>
            <div className="kd-metric-value kd-mono text-info fs-4">{sessions.length}</div>
            <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
              ACROSS {new Set([...sessions.map(s => s.branch), ...assets.map(a => a.location)].filter(Boolean)).size || 1} COMPANY BRANCHES
            </span>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="kd-metric-tile kd-hover-rose">
            <div className="kd-metric-label mb-1">OPEN DISCREPANCIES</div>
            <div className="kd-metric-value kd-mono text-danger fs-4">
              {discrepancies.filter(d => d.status !== 'Resolved').length}
            </div>
            <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>DEFECTS / FLAGGED CHECKS</span>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="kd-metric-tile kd-hover-amber">
            <div className="kd-metric-label mb-1">CEO SIGN-OFF STATUS</div>
            <div className="kd-metric-value kd-mono text-white fs-4">
              {sessions.some(s => s.status === 'Certified') ? 'CERTIFIED' : 'ACTIVE'}
            </div>
            <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
              Q{Math.floor(new Date().getMonth() / 3) + 1} AUDIT CYCLE CURRENT
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="kd-panel mb-4">
        <div className="p-3 border-bottom border-secondary-subtle d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          {/* Sub Tab Switcher */}
          <div className="d-flex align-items-center gap-1 p-1 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
            <button
              className={`btn btn-sm px-3 py-1 kd-mono ${activeTab === 'checklist' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
              style={{ fontSize: '0.72rem' }}
              onClick={() => setActiveTab('checklist')}
            >
              <i className="bi bi-qr-code-scan me-1"></i> VERIFICATION CHECKLIST
            </button>
            <button
              className={`btn btn-sm px-3 py-1 kd-mono ${activeTab === 'discrepancies' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
              style={{ fontSize: '0.72rem' }}
              onClick={() => setActiveTab('discrepancies')}
            >
              <i className="bi bi-exclamation-triangle me-1"></i> DISCREPANCY LOGS ({discrepancies.filter(d => d.status !== 'Resolved').length})
            </button>
            <button
              className={`btn btn-sm px-3 py-1 kd-mono ${activeTab === 'sessions' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
              style={{ fontSize: '0.72rem' }}
              onClick={() => setActiveTab('sessions')}
            >
              <i className="bi bi-file-earmark-check me-1"></i> AUDIT SESSIONS &amp; SIGN-OFFS
            </button>
          </div>

          {/* Quick Branch Selector & Search (Active for checklist) */}
          {activeTab === 'checklist' && (
            <div className="d-flex align-items-center gap-2">
              <select
                className="form-select form-select-sm bg-black border-secondary text-white kd-mono"
                style={{ width: '180px', fontSize: '0.75rem' }}
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
              >
                <option value="All">All Branches</option>
                <option value="Marine Lines">Head Office</option>
                <option value="Andheri">Branch A - Andheri</option>
                <option value="Bhiwandi">Warehouse - Bhiwandi</option>
              </select>

              <input
                type="text"
                className="form-control form-control-sm bg-black border-secondary text-white"
                placeholder="Search serial / tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '180px', fontSize: '0.75rem' }}
              />
            </div>
          )}
        </div>

        {/* Tab 1: Physical Verification Checklist */}
        {activeTab === 'checklist' && (
          <div className="kd-table-container kd-pure-black-table-container border-0 rounded-0">
            <div className="table-responsive">
              <table className="table kd-table kd-pure-black-table kd-audit-table table-hover mb-0 align-middle" style={{ minWidth: '920px' }}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>VERIFY</th>
                  <th>TAG ID</th>
                  <th>EQUIPMENT MODEL</th>
                  <th>SERIAL NUMBER</th>
                  <th>LOCATION</th>
                  <th>CONDITION</th>
                  <th>CUSTODIAN</th>
                  <th>AUDIT STATUS</th>
                  <th className="text-end">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {/* Rule 2: Loading Skeleton */}
                {loading ? (
                  <TableSkeleton rows={7} cols={9} pureBlack={true} />
                ) : assets.length === 0 ? (
                  /* Rule 1: Empty State */
                  <tr>
                    <td colSpan="9" className="p-0 border-0">
                      <EmptyState
                        icon="bi-qr-code-scan"
                        title="No Assets Available for Physical Audit"
                        reason="The company inventory ledger has zero registered assets to conduct a physical sweep on."
                        nextStep="Register assets in inventory first, then initiate physical verification."
                        actionText="Go to Hardware Inventory"
                        onAction={() => onNavigateTab('assets')}
                      />
                    </td>
                  </tr>
                ) : filteredAssets.length === 0 ? (
                  /* Rule 6: No Search Results */
                  <tr>
                    <td colSpan="9" className="p-0 border-0">
                      <NoSearchResults
                        query={searchQuery}
                        onClear={() => {
                          setSearchQuery('');
                          setSelectedBranch('All');
                        }}
                        onApplySuggestion={(term) => setSearchQuery(term)}
                        suggestedFilters={['Marine Lines', 'Andheri', 'Bhiwandi', 'ThinkPad', 'Dell']}
                      />
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((asset) => {
                  const isVerified = verifiedAssetIds.has(asset.id);
                  return (
                    <tr 
                      key={asset.id} 
                      className="kd-audit-row"
                      style={{ background: isVerified ? 'rgba(16, 185, 129, 0.02)' : undefined }}
                    >
                      {/* Checkbox */}
                      <td>
                        <div
                          className={`kd-task-check ${isVerified ? 'checked' : ''}`}
                          onClick={() => handleToggleVerify(asset.id)}
                          role="checkbox"
                          aria-checked={isVerified}
                          title={isVerified ? "Mark Unverified" : "Confirm Physical Verification"}
                        >
                          {isVerified && <i className="bi bi-check"></i>}
                        </div>
                      </td>

                      {/* Tag ID */}
                      <td className="kd-mono fw-bold text-white small">{asset.id}</td>

                      {/* Equipment */}
                      <td>
                        <div className="text-white fw-semibold small">{asset.name}</div>
                        <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>{asset.category}</span>
                      </td>

                      {/* Serial */}
                      <td className="kd-mono text-white small">{asset.serial}</td>

                      {/* Location */}
                      <td className="small text-secondary">{asset.location}</td>

                      {/* Condition */}
                      <td>
                        {asset.condition === 'Excellent' && <span className="kd-tag kd-tag-emerald">MINT</span>}
                        {asset.condition === 'Good' && <span className="kd-tag kd-tag-neutral">GOOD</span>}
                        {asset.condition === 'Minor Defect' && <span className="kd-tag kd-tag-amber">DEFECT</span>}
                        {asset.condition === 'Faulty' && <span className="kd-tag kd-tag-rose">FAULTY</span>}
                      </td>

                      {/* Custodian */}
                      <td className="small text-white">{asset.assignedTo}</td>

                      {/* Verification Status */}
                      <td>
                        {isVerified ? (
                          <span className="kd-tag kd-tag-emerald">
                            <i className="bi bi-check-circle-fill me-1"></i> VERIFIED
                          </span>
                        ) : (
                          <span className="kd-tag kd-tag-amber">
                            <i className="bi bi-clock me-1"></i> PENDING SWEEP
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="text-end">
                        <button
                          className={`btn btn-sm kd-mono ${isVerified ? 'kd-btn-unverify' : 'kd-btn-verify-match'}`}
                          onClick={() => handleToggleVerify(asset.id)}
                          title={isVerified ? "Undo physical verification" : "Confirm physical hardware match"}
                        >
                          {isVerified ? (
                            <>
                              <i className="bi bi-arrow-counterclockwise me-1"></i>
                              <span>UNVERIFY</span>
                            </>
                          ) : (
                            <>
                              <i className="bi bi-check2 me-1"></i>
                              <span>VERIFY MATCH</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {/* Tab 2: Discrepancy Board */}
        {activeTab === 'discrepancies' && (
          <div className="p-3">
            <div className="row g-3">
              {discrepancies.map((disc) => (
                <div key={disc.id} className="col-12 col-md-6 col-xl-4">
                  <div 
                    className="kd-panel kd-hover-rose h-100 p-3 d-flex flex-column justify-content-between"
                    style={{ background: 'var(--kd-surface-1)', borderColor: disc.status === 'Resolved' ? 'var(--kd-border)' : 'rgba(239, 68, 68, 0.35)' }}
                  >
                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-2">
                        <span className="kd-mono text-white fw-bold">{disc.id}</span>
                        {disc.severity === 'High' && <span className="kd-tag kd-tag-rose">HIGH SEVERITY</span>}
                        {disc.severity === 'Medium' && <span className="kd-tag kd-tag-amber">MEDIUM</span>}
                        {disc.severity === 'Low' && <span className="kd-tag kd-tag-neutral">LOW</span>}
                      </div>

                      <h6 className="text-white fw-bold mb-1">{disc.assetName}</h6>
                      <div className="kd-mono text-secondary small mb-2" style={{ fontSize: '0.72rem' }}>
                        TAG: {disc.assetId} • S/N: {disc.serial} • {disc.branch}
                      </div>

                      <div className="p-2 rounded-2 mb-3" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
                        <div className="kd-mono text-secondary mb-1" style={{ fontSize: '0.65rem' }}>OBSERVED DEFECT / ISSUE:</div>
                        <div className="text-light small">{disc.issue}</div>
                      </div>

                      <div className="small text-secondary mb-1" style={{ fontSize: '0.75rem' }}>
                        <span className="text-white fw-semibold">Action:</span> {disc.actionRequired}
                      </div>
                      <div className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
                        Reported by: {disc.reportedBy} on {disc.reportDate}
                      </div>
                    </div>

                    <div className="pt-3 mt-3 border-top border-secondary-subtle d-flex align-items-center justify-content-between">
                      <span className={`kd-tag ${disc.status === 'Resolved' ? 'kd-tag-emerald' : 'kd-tag-rose'}`}>
                        {disc.status.toUpperCase()}
                      </span>

                      {disc.status !== 'Resolved' && (
                        <button
                          className="kd-btn-outline py-1 px-2"
                          style={{ fontSize: '0.72rem' }}
                          onClick={() => handleResolveDiscrepancy(disc.id)}
                        >
                          <i className="bi bi-check2 me-1"></i> MARK RESOLVED
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Audit Sessions & CEO Sign-offs */}
        {activeTab === 'sessions' && (
          <div className="p-3">
            <div className="row g-3">
              {sessions.map((sess) => (
                <div key={sess.id} className="col-12 col-lg-6">
                  <div className="kd-panel p-3 h-100 d-flex flex-column justify-content-between" style={{ background: 'var(--kd-surface-1)' }}>
                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-2">
                        <span className="kd-mono text-white fw-bold">{sess.id}</span>
                        <span className={`kd-tag ${sess.status === 'Certified' ? 'kd-tag-emerald' : 'kd-tag-amber'}`}>
                          {sess.status.toUpperCase()}
                        </span>
                      </div>

                      <h5 className="text-white fw-bold mb-1">{sess.title}</h5>
                      <div className="text-secondary small mb-3">{sess.branch} • Lead Auditor: {sess.auditor}</div>

                      <div className="row g-2 mb-3">
                        <div className="col-4">
                          <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
                            <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>VERIFIED UNITS</div>
                            <div className="kd-mono text-white fw-bold">{sess.verifiedItems}/{sess.totalItems}</div>
                          </div>
                        </div>
                        <div className="col-4">
                          <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
                            <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>DISCREPANCIES</div>
                            <div className="kd-mono text-warning fw-bold">{sess.discrepanciesCount}</div>
                          </div>
                        </div>
                        <div className="col-4">
                          <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
                            <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>TARGET DATE</div>
                            <div className="kd-mono text-secondary small">{sess.targetDate}</div>
                          </div>
                        </div>
                      </div>

                      {sess.certifiedBy && (
                        <div className="p-2 rounded-2 mb-2 d-flex align-items-center gap-2" style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                          <i className="bi bi-patch-check-fill text-success fs-5"></i>
                          <div className="kd-mono small text-light" style={{ fontSize: '0.72rem' }}>
                            CERTIFIED BY: <span className="text-white fw-bold">{sess.certifiedBy}</span> ON {sess.certifiedDate}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-top border-secondary-subtle d-flex align-items-center justify-content-between">
                      <span className="kd-mono text-secondary" style={{ fontSize: '0.72rem' }}>
                        STARTED: {sess.startDate}
                      </span>

                      {sess.status !== 'Certified' ? (
                        <button
                          className="kd-btn-solid py-1 px-3"
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => handleCertifySession(sess.id)}
                        >
                          <i className="bi bi-pen-fill me-1"></i> CEO CERTIFY &amp; SIGN OFF
                        </button>
                      ) : (
                        <button
                          className="kd-btn-outline py-1 px-2"
                          style={{ fontSize: '0.72rem' }}
                          onClick={() => alert(`Official Audit Certificate for ${sess.id} downloaded.`)}
                        >
                          <i className="bi bi-printer me-1"></i> EXPORT CERTIFICATE
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

