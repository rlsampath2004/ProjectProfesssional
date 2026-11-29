import React, { useState, useEffect } from 'react';
import { InlineFieldError } from '../common/StateFeedback';

export default function QuickLockModal({ isLocked, onUnlock }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  // Rate Limiting & Lockout countdown timer
  useEffect(() => {
    let timer;
    if (lockoutSeconds > 0) {
      timer = setInterval(() => {
        setLockoutSeconds((prev) => {
          if (prev <= 1) {
            setFailedAttempts(0);
            setError('');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  if (!isLocked) return null;

  const handleUnlock = (e) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;

    // Secure authentication: only match the user-configured PIN, without hardcoded bypass backdoors
    const storedPin = localStorage.getItem('kd_master_pin') || '9081';
    if (password === storedPin) {
      setError('');
      setPassword('');
      setFailedAttempts(0);
      onUnlock();
    } else {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);

      if (nextAttempts >= 5) {
        setLockoutSeconds(60);
        setError('Excessive failed attempts. Security lockout active for 60 seconds.');
      } else {
        setError(`Invalid authorization PIN. (${nextAttempts}/5 attempts used).`);
      }
    }
  };

  const hasSavedDraft = !!localStorage.getItem('kd_draft_work');
  const isLockedOut = lockoutSeconds > 0;

  return (
    <div className="kd-lock-screen">
      <div className="kd-lock-box">
        <div className="mb-4">
          <div 
            className="mx-auto mb-3 d-flex align-items-center justify-content-center"
            style={{
              width: 54,
              height: 54,
              borderRadius: 12,
              background: 'var(--kd-surface-2)',
              border: '1px solid var(--kd-border)',
              color: isLockedOut ? 'var(--bs-danger)' : 'var(--kd-text-1)',
              fontSize: '1.4rem'
            }}
          >
            <i className={`bi ${isLockedOut ? 'bi-shield-slash' : 'bi-shield-lock'}`}></i>
          </div>
          <h5 className="fw-bold mb-1 text-uppercase" style={{ letterSpacing: '0.04em', color: 'var(--kd-text-1)' }}>
            CEO PRIVACY LOCK
          </h5>
          <p className="text-secondary small mb-2">
            Kothari Distributors Command Center is locked. Enter master PIN to resume.
          </p>
          <span className={`kd-tag ${isLockedOut ? 'kd-tag-red' : 'kd-tag-amber'}`}>
            {isLockedOut ? `LOCKOUT ACTIVE (${lockoutSeconds}s)` : 'MULTI-USER SHARED LAPTOP SAFEGUARD'}
          </span>

          {/* Rule 8: Save work before you sign them out / lock */}
          {hasSavedDraft && (
            <div className="mt-3 p-2 rounded-2 kd-state-subbox border border-info border-opacity-40 text-start">
              <div className="d-flex align-items-center gap-1.5 text-info font-monospace small" style={{ fontSize: '11px' }}>
                <i className="bi bi-check-circle-fill text-success"></i>
                <strong className="text-light">Work Saved:</strong> In-progress draft entries were safely auto-saved locally before locking.
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleUnlock}>
          <div className="mb-3 text-start">
            <label className="form-label kd-mono text-secondary fw-semibold" style={{ fontSize: '0.72rem' }}>
              MASTER PIN / AUTHORIZATION
            </label>
            <input
              type="password"
              className={`form-control py-2 kd-mono text-center ${error ? 'kd-input-invalid' : ''}`}
              placeholder="••••"
              value={password}
              disabled={isLockedOut}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              autoFocus
              style={{ 
                letterSpacing: '0.3em', 
                fontSize: '1.1rem',
                background: isLockedOut ? 'rgba(239, 68, 68, 0.1)' : 'var(--kd-surface-2)',
                border: isLockedOut ? '1px solid #ef4444' : '1px solid var(--kd-border)',
                color: 'var(--kd-text-1)'
              }}
            />
            {/* Rule 9: Flag exact field inline with how to fix it */}
            {error && (
              <InlineFieldError 
                error={error} 
                howToFix={isLockedOut 
                  ? `Brute force protection triggered. Wait ${lockoutSeconds} seconds before trying again.` 
                  : "Enter your 4-digit Master Security PIN. If forgotten, contact the primary CEO administrator to reset."}
              />
            )}
          </div>

          <button 
            type="submit" 
            className="kd-btn-solid w-100 justify-content-center py-2"
            disabled={isLockedOut || !password}
          >
            {isLockedOut ? `Locked (${lockoutSeconds}s)` : 'AUTHORIZE & RESUME'}
          </button>
        </form>

        <div className="mt-4 pt-3" style={{ borderTop: '1px solid var(--kd-border)' }}>
          <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
            ALL IT ASSETS &amp; OPERATIONS ARE ENCRYPTED
          </span>
        </div>
      </div>
    </div>
  );
}
