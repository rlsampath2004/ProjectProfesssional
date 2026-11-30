import React, { useState, useRef } from 'react';

export default function OpenTasksBoard({ tasks = [], loading = false, onToggleTask, onAddTask, onDeleteTask }) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('HIGH');
  const [newTaskCategory, setNewTaskCategory] = useState('IT ASSETS');
  const [newTaskDate, setNewTaskDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  const taskListRef = useRef(null);

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const filteredTasks = tasks.filter(task => {
    // Date gate: hide future tasks (tasks due after today are not shown until their day)
    if (task.due) {
      const dueDatePart = task.due.trim().split(' ')[0]; // extract YYYY-MM-DD portion
      // If the due date is a valid date string and it is strictly in the future, hide it
      if (/^\d{4}-\d{2}-\d{2}$/.test(dueDatePart) && dueDatePart > todayStr) {
        return false;
      }
    }
    // Category filter
    if (activeFilter === 'all') return true;
    if (activeFilter === 'critical') return task.priority === 'CRITICAL';
    if (activeFilter === 'it') return task.category === 'IT ASSETS';
    if (activeFilter === 'olx') return task.category === 'OLX SALES';
    if (activeFilter === 'ops') return task.category === 'OPERATIONS';
    return true;
  });

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const dueTime = new Date(Date.now() + 2 * 3600 * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const formattedDue = newTaskDate ? `${newTaskDate} ${dueTime}` : `TODAY ${dueTime}`;
    onAddTask({
      id: Date.now(),
      title: newTaskTitle,
      priority: newTaskPriority,
      category: newTaskCategory,
      due: formattedDue,
      completed: false
    });
    setNewTaskTitle('');
  };

  const getPriorityTag = (priority) => {
    switch (priority) {
      case 'CRITICAL':
        return <span className="kd-tag kd-tag-rose">CRITICAL</span>;
      case 'HIGH':
        return <span className="kd-tag kd-tag-amber">HIGH</span>;
      default:
        return <span className="kd-tag kd-tag-neutral">NORMAL</span>;
    }
  };

  return (
    <div className="kd-panel d-flex flex-column">
      {/* Header */}
      <div className="kd-panel-header flex-wrap gap-2">
        <div>
          <h6 className="mb-0 text-white fw-bold text-uppercase" style={{ letterSpacing: '0.04em', fontSize: '0.85rem' }}>
            ACTION BOARD & CRITICAL TASKS
          </h6>
          <span className="kd-mono text-secondary" style={{ fontSize: '0.7rem' }}>
            STATUS UPDATES DIRECTLY UPDATE COMPLETION METRICS
          </span>
        </div>

        {/* Minimalist Filter Bar */}
        <div className="d-flex align-items-center gap-1">
          {[
          { id: 'all', label: `ALL (${tasks.filter(t => { if (t.due) { const dp = t.due.trim().split(' ')[0]; if (/^\d{4}-\d{2}-\d{2}$/.test(dp) && dp > todayStr) return false; } return true; }).length})` },
            { id: 'critical', label: 'CRITICAL' },
            { id: 'it', label: 'IT ASSETS' },
            { id: 'olx', label: 'OLX' },
            { id: 'ops', label: 'OPS' }
          ].map(f => (
            <button
              key={f.id}
              className={`btn btn-sm px-2 py-0 kd-mono ${
                activeFilter === f.id ? 'kd-btn-solid' : 'kd-btn-outline'
              }`}
              style={{ fontSize: '0.68rem', padding: '0.2rem 0.5rem' }}
              onClick={() => setActiveFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="kd-panel-body d-flex flex-column flex-grow-1" style={{ minHeight: 0 }}>
        {/* Quick Add Form */}
        <form onSubmit={handleCreate} className="mb-3">
          <div className="input-group">
            <input
              type="text"
              className="form-control bg-black border-secondary text-white"
              placeholder="Add CEO priority action item..."
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            />
            <select
              className="form-select bg-black border-secondary text-secondary kd-mono"
              style={{ maxWidth: '110px', fontSize: '0.75rem' }}
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value)}
            >
              <option value="NORMAL">NORMAL</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <select
              className="form-select bg-black border-secondary text-secondary kd-mono d-none d-sm-block"
              style={{ maxWidth: '120px', fontSize: '0.75rem' }}
              value={newTaskCategory}
              onChange={(e) => setNewTaskCategory(e.target.value)}
            >
              <option value="IT ASSETS">IT ASSETS</option>
              <option value="OLX SALES">OLX SALES</option>
              <option value="OPERATIONS">OPERATIONS</option>
            </select>
            <input
              type="date"
              className="form-control bg-black border-secondary text-white kd-mono d-none d-md-block"
              style={{ maxWidth: '135px', fontSize: '0.75rem' }}
              value={newTaskDate}
              onChange={(e) => setNewTaskDate(e.target.value)}
              title="Target Due Date"
            />
            <button type="submit" className="kd-btn-solid">
              <i className="bi bi-plus-lg"></i>
            </button>
          </div>
        </form>

        {/* Task List Scroll Container */}
        <div 
          ref={taskListRef}
          className="kd-task-list-scroll flex-grow-1"
          style={{ 
            height: '350px',
            maxHeight: '350px', 
            overflowY: 'auto', 
            overflowX: 'hidden',
            overscrollBehavior: 'auto',
            WebkitOverflowScrolling: 'touch',
            paddingRight: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          {loading ? (
            <div className="d-flex flex-column gap-2 py-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="kd-task-row flex-shrink-0 d-flex align-items-center justify-content-between p-2 m-0">
                  <div className="d-flex align-items-center gap-3 w-75">
                    <div className="kd-skeleton-bar rounded flex-shrink-0" style={{ width: '18px', height: '18px' }}></div>
                    <div className="w-100">
                      <div className="kd-skeleton-bar rounded mb-1" style={{ width: idx % 2 === 0 ? '70%' : '85%', height: '14px' }}></div>
                      <div className="kd-skeleton-bar rounded" style={{ width: '40%', height: '10px' }}></div>
                    </div>
                  </div>
                  <div className="kd-skeleton-bar rounded-pill flex-shrink-0" style={{ width: '45px', height: '18px' }}></div>
                </div>
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="text-center py-4 px-3">
              <div className="text-secondary small mb-1">
                No active tasks match the <strong className="text-light">{activeFilter.toUpperCase()}</strong> filter.
              </div>
              <div className="text-muted font-monospace" style={{ fontSize: '11px' }}>
                Create a new task using the input above or switch the filter to "ALL".
              </div>
            </div>
          ) : (
            filteredTasks.map((t) => (
              <div 
                key={t.id} 
                className="kd-task-row flex-shrink-0 m-0"
                style={{ opacity: t.completed ? 0.45 : 1, minHeight: '52px' }}
              >
                <div className="d-flex align-items-center gap-2 overflow-hidden flex-grow-1" style={{ minWidth: 0 }}>
                  <div
                    className={`kd-task-check flex-shrink-0 ${t.completed ? 'checked' : ''}`}
                    onClick={() => onToggleTask(t.id)}
                    role="checkbox"
                    aria-checked={t.completed}
                    title="Toggle Task"
                  >
                    {t.completed && <i className="bi bi-check"></i>}
                  </div>

                  <div className="overflow-hidden flex-grow-1" style={{ minWidth: 0 }}>
                    <div 
                      className={`text-white small fw-medium ${t.completed ? 'text-decoration-line-through text-secondary' : ''}`}
                      title={t.title}
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        wordBreak: 'break-word',
                        lineHeight: '1.25'
                      }}
                    >
                      {t.title}
                    </div>
                    <div className="d-flex align-items-center gap-2 kd-mono text-secondary mt-1" style={{ fontSize: '0.68rem', flexWrap: 'wrap' }}>
                      <span className="text-white">{t.category}</span>
                      <span>/</span>
                      <span>DUE: {t.due}</span>
                    </div>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2 ms-2 flex-shrink-0">
                  {getPriorityTag(t.priority)}
                  <button
                    className="btn btn-sm text-secondary hover-text-danger p-0"
                    onClick={() => onDeleteTask(t.id)}
                    title="Delete item"
                  >
                    <i className="bi bi-x-lg small"></i>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Scroll footer hint when there are items */}
        {filteredTasks.length > 4 && (
          <div className="d-flex align-items-center justify-content-between pt-2 border-top border-secondary border-opacity-10 mt-2 px-1">
            <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
              <i className="bi bi-list-task me-1 text-emerald"></i>
              Showing {filteredTasks.length} action items
            </span>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-link text-secondary p-0 kd-mono text-decoration-none"
                style={{ fontSize: '0.66rem' }}
                onClick={() => taskListRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                title="Scroll to Top"
              >
                <i className="bi bi-arrow-up-circle me-1"></i>TOP
              </button>
              <span className="text-secondary opacity-25">|</span>
              <button
                type="button"
                className="btn btn-sm btn-link text-secondary p-0 kd-mono text-decoration-none"
                style={{ fontSize: '0.66rem' }}
                onClick={() => taskListRef.current?.scrollTo({ top: taskListRef.current.scrollHeight, behavior: 'smooth' })}
                title="Scroll to Bottom"
              >
                <i className="bi bi-arrow-down-circle me-1"></i>BOTTOM
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
