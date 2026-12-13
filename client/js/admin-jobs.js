/**
 * admin-jobs.js — Panoply
 * Lists all jobs in the system with search and status filtering.
 */

const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user'));

if (!token || !user) window.location.href = 'login.html';
if (user && user.role !== 'admin') window.location.href = 'login.html';

let allJobs = [];
let activeFilters = { status: 'all' };

const STATUS_META = {
    pending:     { label: 'Pending',     cls: 'status-pending' },
    assigning:   { label: 'Assigning',   cls: 'status-pending' },
    quoted:      { label: 'Quoted',      cls: 'status-pending' },
    accepted:    { label: 'Accepted',    cls: 'status-pending' },
    in_progress: { label: 'In Progress', cls: 'status-progress' },
    completed:   { label: 'Completed',   cls: 'status-done' },
    cancelled:   { label: 'Cancelled',   cls: 'status-cancelled' },
    failed:      { label: 'Failed',      cls: 'status-cancelled' },
};

const CATEGORY_SHORT = {
    Electrical: 'Elec',
    Plumbing:   'Plumb',
    Cleaning:   'Clean',
    AC_Repair:  'A/C',
    Carpentry:  'Carp',
    Generator:  'Gen',
    Solar:      'Solar',
    Painting:   'Paint',
};

document.addEventListener('DOMContentLoaded', async () => {
    if (!user) return;

    const sidebarName = document.getElementById('sidebar-name');
    if (sidebarName) sidebarName.textContent = user.fullName;

    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.addEventListener('input', () => renderJobs());

    await loadJobs();
});

async function loadJobs() {
    const list = document.getElementById('jobs-list');
    try {
        const res  = await fetch(`${API_URL}/admin/jobs`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();

        if (!res.ok) {
            list.innerHTML = '<p style="color:var(--muted2);padding:1rem">Failed to load jobs.</p>';
            return;
        }

        allJobs = data.jobs || [];
        updateStats();
        renderJobs();

    } catch (err) {
        console.error('Load jobs error:', err);
        list.innerHTML = '<p style="color:var(--muted2);padding:1rem">Error loading jobs.</p>';
    }
}

function updateStats() {
    const total     = allJobs.length;
    const inProg    = allJobs.filter(j => j.status === 'in_progress').length;
    const pending   = allJobs.filter(j => ['pending','assigning','quoted','accepted'].includes(j.status)).length;
    const completed = allJobs.filter(j => j.status === 'completed').length;
    const cancelled = allJobs.filter(j => ['cancelled','failed'].includes(j.status)).length;

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('stat-total', total);
    set('stat-progress', inProg);
    set('stat-pending', pending);
    set('stat-completed', completed);
    set('stat-cancelled', cancelled);
}

function renderJobs() {
    const list    = document.getElementById('jobs-list');
    const countEl = document.getElementById('job-count');
    const query   = (document.getElementById('search-input')?.value || '').toLowerCase().trim();

    let filtered = allJobs.filter(j => {
        const matchStatus = activeFilters.status === 'all' || j.status === activeFilters.status;
        const matchSearch = !query
            || (j.customer?.fullName || '').toLowerCase().includes(query)
            || (j.customer?.email || '').toLowerCase().includes(query)
            || (j.provider?.fullName || '').toLowerCase().includes(query)
            || (j.provider?.email || '').toLowerCase().includes(query)
            || (j.address || '').toLowerCase().includes(query)
            || (j.category || '').toLowerCase().includes(query)
            || String(j.id).includes(query);
        return matchStatus && matchSearch;
    });

    if (countEl) countEl.textContent = `${filtered.length} job${filtered.length !== 1 ? 's' : ''}`;

    if (filtered.length === 0) {
        list.innerHTML = '<p style="color:var(--muted2);padding:1rem">No jobs match your filters.</p>';
        return;
    }

    list.innerHTML = filtered.map(j => {
        const meta       = STATUS_META[j.status] || { label: j.status, cls: 'status-pending' };
        const catShort   = CATEGORY_SHORT[j.category] || j.category;
        const catFull    = (j.category || '').replace('_', ' ');
        const customer   = j.customer?.fullName || 'Unknown customer';
        const provider   = j.provider?.fullName || 'Unassigned';
        const date       = new Date(j.scheduledDate || j.createdAt).toLocaleDateString();
        const amount     = j.amount ? `₦${Number(j.amount).toLocaleString()}` : (j.quote ? `₦${Number(j.quote).toLocaleString()} (quoted)` : '—');
        const createdAt  = new Date(j.createdAt).toLocaleDateString();

        return `
            <div class="job-row-item">
                <div class="job-cat-badge">${catShort}</div>
                <div class="job-row-body">
                    <h4>${catFull} · Job #${j.id}</h4>
                    <p>${j.description ? j.description.slice(0, 80) + (j.description.length > 80 ? '…' : '') : 'No description'}</p>
                    <div class="job-row-meta">
                        <span>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            Customer: ${customer}
                        </span>
                        <span>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                            Provider: ${provider}
                        </span>
                        <span>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                            Scheduled ${date}
                        </span>
                        <span style="color:var(--muted2)">Created ${createdAt}</span>
                    </div>
                </div>
                <div class="job-row-right">
                    <div class="job-status ${meta.cls}">${meta.label}</div>
                    <div class="job-amount">${amount}</div>
                </div>
            </div>
        `;
    }).join('');
}

function setFilter(type, value, btn) {
    activeFilters[type] = value;
    document.querySelectorAll(`.filter-btn[data-filter="${type}"]`).forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderJobs();
}

function showToast(message) {
    const toast    = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-msg');
    if (!toast || !toastMsg) return;
    toastMsg.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}