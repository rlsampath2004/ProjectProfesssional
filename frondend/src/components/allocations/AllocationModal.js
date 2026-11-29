import React, { useState, useEffect } from 'react';
import { InlineFieldError } from '../common/StateFeedback';

export default function AllocationModal({ show, onClose, onAllocate, availableAssets = [], employees = [] }) {
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [peripherals, setPeripherals] = useState('');
  const [handoverDate, setHandoverDate] = useState(new Date().toISOString().split('T')[0]);
  const [condition, setCondition] = useState('Excellent');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (employees.length > 0 && !selectedEmployeeId) {
      setSelectedEmployeeId(employees[0].id);
    }
  }, [employees, selectedEmployeeId]);

  // Rule 8: Restore draft if saved before session lock
  useEffect(() => {
    const savedDraft = localStorage.getItem('kd_draft_allocation');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        if (parsed.selectedEmployeeId) setSelectedEmployeeId(parsed.selectedEmployeeId);
        if (parsed.selectedAssetId) setSelectedAssetId(parsed.selectedAssetId);
        if (parsed.peripherals) setPeripherals(parsed.peripherals);
        if (parsed.notes) setNotes(parsed.notes);
      } catch (e) {}
    }
    setErrors({});
  }, [show]);

  // Rule 8: Auto-save draft before lock
  useEffect(() => {
    const handlePreLockSave = () => {
      if (selectedAssetId || notes) {
        localStorage.setItem('kd_draft_allocation', JSON.stringify({
          selectedEmployeeId,
          selectedAssetId,
          peripherals,
          handoverDate,
          condition,
          notes
        }));
        localStorage.setItem('kd_draft_work', 'true');
      }
    };
    window.addEventListener('kd_save_draft_before_lock', handlePreLockSave);
    return () => window.removeEventListener('kd_save_draft_before_lock', handlePreLockSave);
  }, [selectedEmployeeId, selectedAssetId, peripherals, handoverDate, condition, notes]);

  if (!show) return null;

  // Rule 9: Flag exact field inline with how to fix it
  const validate = () => {
    const errs = {};
    if (!selectedAssetId) {
      errs.assetId = {
        message: 'No hardware asset selected for allocation.',
        fix: availableAssets.length === 0 
          ? 'The available pool is empty. First register a new asset or change an existing asset status to Available.'
          : 'Choose one of the active unassigned units from the dropdown list below.'
      };
    }
    if (!selectedEmployeeId) {
      errs.employeeId = {
        message: 'No staff custodian selected.',
        fix: 'Select the authorized employee who will assume physical custody of this device.'
      };
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const employee = employees.find(e => e.id === selectedEmployeeId) || {
      id: selectedEmployeeId,
      name: 'Authorized Staff',
      department: 'Operations',
      branch: 'Head Office - Marine Lines'
    };

    const asset = availableAssets.find(a => a.id === selectedAssetId) || {
      id: selectedAssetId,
      name: 'Assigned Equipment',
      category: 'Hardware',
      serial: 'SN-VERIFIED'
    };

    const newAllocation = {
      id: `ALC-2024-${Math.floor(100 + Math.random() * 900)}`,
      assetBackendId: asset.backendId || asset.id,
      employeeBackendId: employee.backendId || employee.id,
      employeeId: employee.id,
      employeeName: employee.name,
      department: employee.department,
      branch: employee.branch,
      assetId: asset.id,
      assetName: asset.name,
      category: asset.category,
      serial: asset.serial,
      peripherals: peripherals || 'None',
      handoverDate: handoverDate,
      returnDate: null,
      conditionAtHandover: condition,
      status: 'Active Custody',
      notes: notes || 'Standard company equipment allocation.'
    };

    localStorage.removeItem('kd_draft_allocation');
    localStorage.removeItem('kd_draft_work');
    onAllocate(newAllocation);
    onClose();
  };

  return (
    <div className="kd-modal-backdrop">
      <div className="kd-modal-dialog">
        <div className="kd-modal-header">
          <div>
            <h6 className="mb-0 text-white fw-bold text-uppercase" style={{ letterSpacing: '0.04em' }}>
              ALLOCATE HARDWARE ASSET
            </h6>
            <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
              ASSIGN EQUIPMENT TO AUTHORIZED COMPANY STAFF
            </span>
          </div>
          <button className="btn btn-sm text-secondary hover-text-white p-0" onClick={onClose}>
            <i className="bi bi-x-lg fs-5"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="kd-modal-body">
            <div className="row g-3">
              {/* Employee Selection */}
              <div className="col-12">
                <label className="form-label kd-mono text-secondary small mb-1">RECIPIENT EMPLOYEE</label>
                <select
                  className={`form-select bg-black text-white ${errors.employeeId ? 'kd-input-invalid' : 'border-secondary'}`}
                  value={selectedEmployeeId}
                  onChange={(e) => {
                    setSelectedEmployeeId(e.target.value);
                    if (errors.employeeId) setErrors({ ...errors, employeeId: null });
                  }}
                >
                  {employees.length === 0 ? (
                    <option value="">No employees registered yet</option>
                  ) : (
                    employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} — {emp.role} ({emp.department} • {emp.branch})
                      </option>
                    ))
                  )}
                </select>
                {errors.employeeId && (
                  <InlineFieldError error={errors.employeeId.message} howToFix={errors.employeeId.fix} />
                )}
              </div>

              {/* Hardware Asset Selection */}
              <div className="col-12">
                <label className="form-label kd-mono text-secondary small mb-1">AVAILABLE EQUIPMENT POOL</label>
                <select
                  className={`form-select bg-black text-white kd-mono ${errors.assetId ? 'kd-input-invalid' : 'border-secondary'}`}
                  value={selectedAssetId}
                  onChange={(e) => {
                    setSelectedAssetId(e.target.value);
                    if (errors.assetId) setErrors({ ...errors, assetId: null });
                  }}
                >
                  <option value="">-- Choose Hardware from Available Inventory --</option>
                  {availableAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      [{asset.id}] {asset.name} ({asset.category} • S/N: {asset.serial} • {asset.location})
                    </option>
                  ))}
                </select>
                
                {/* Rule 9: Inline validation on available hardware */}
                {errors.assetId && (
                  <InlineFieldError error={errors.assetId.message} howToFix={errors.assetId.fix} />
                )}

                <div className="mt-1 d-flex align-items-center justify-content-between">
                  <span className="kd-mono text-secondary small" style={{ fontSize: '0.68rem' }}>
                    {availableAssets.length} unassigned units currently in available pool.
                  </span>
                  {availableAssets.length === 0 && (
                    <span className="text-warning font-monospace" style={{ fontSize: '10.5px' }}>
                      <i className="bi bi-exclamation-circle me-1"></i> Pool empty. Register hardware first.
                    </span>
                  )}
                </div>
              </div>

              {/* Secondary Peripherals */}
              <div className="col-12">
                <label className="form-label kd-mono text-secondary small mb-1">INCLUDED PERIPHERALS & ACCESSORIES</label>
                <input
                  type="text"
                  className="form-control bg-black border-secondary text-white"
                  value={peripherals}
                  onChange={(e) => setPeripherals(e.target.value)}
                  placeholder="e.g. 65W Type-C Charger + Dell Wireless Mouse + Backpack"
                />
              </div>

              {/* Handover Date & Initial Condition */}
              <div className="col-12 col-md-6">
                <label className="form-label kd-mono text-secondary small mb-1">HANDOVER DATE</label>
                <input
                  type="date"
                  className="form-control bg-black border-secondary text-white kd-mono"
                  value={handoverDate}
                  onChange={(e) => setHandoverDate(e.target.value)}
                />
              </div>

              <div className="col-12 col-md-6">
                <label className="form-label kd-mono text-secondary small mb-1">CONDITION AT ISSUANCE</label>
                <select
                  className="form-select bg-black border-secondary text-white kd-mono"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                >
                  <option value="Excellent">Excellent (Mint / New)</option>
                  <option value="Good">Good (Tested Working)</option>
                </select>
              </div>

              {/* Notes */}
              <div className="col-12">
                <label className="form-label kd-mono text-secondary small mb-1">HANDOVER NOTES & CUSTODY AGREEMENT</label>
                <textarea
                  rows="2"
                  className="form-control bg-black border-secondary text-white"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Custody conditions, specific software installed, or branch routing details..."
                  style={{ fontSize: '0.85rem' }}
                />
              </div>
            </div>
          </div>

          <div className="kd-modal-footer">
            <button type="button" className="kd-btn-outline" onClick={onClose}>
              CANCEL
            </button>
            <button type="submit" className="kd-btn-solid">
              <i className="bi bi-shield-check"></i> CONFIRM ALLOCATION & ISSUE RECEIPT
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

