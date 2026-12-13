/**
 * admin-providers.js — Panoply
 * Lists all registered providers with search, filter, approve, and suspend.
 */

const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user'));

if (!token || !user) window.location.href = 'login.html';
if (user && user.role !== 'admin') window.location.href = 'login.html';

let allProviders = [];
let activeFilters = { status: 'all', category: 'all' };

document.addEventListener('DOMContentLoaded', async () => {
    if (!user) return;

    const sidebarName = document.getElementById('sidebar-name');
    if (sidebarName) sidebarName.textContent = user.fullName;

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', () => renderProviders());
    }

    await loadProviders();
});

async function loadProviders() {
    const list = document.getElementById('providers-list');
    try {
        const res  = await fetch(`${API_URL}/admin/providers`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();

        if (!res.ok) {
            list.innerHTML = '<p style="color:var(--muted2);padding:1rem">Failed to load providers.</p>';
            return;
        }

        allProviders = data.providers || [];
        updateStats();
        renderProviders();

    } catch (err) {
        console.error('Load providers error:', err);
        list.innerHTML = '<p style="color:var(--muted2);padding:1rem">Error loading providers.</p>';
    }
}

function updateStats() {
    const total     = allProviders.length;
    const active    = allProviders.filter(p => p.status === 'active').length;
    const pending   = allProviders.filter(p => p.status === 'pending').length;
    const suspended = allProviders.filter(p => p.status === 'suspended').length;

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('stat-total', total);
    set('stat-active', active);
    set('stat-pending', pending);
    set('stat-suspended', suspended);
}

function renderProviders() {
    const list    = document.getElementById('providers-list');
    const countEl = document.getElementById('provider-count');
    const query   = (document.getElementById('search-input')?.value || '').toLowerCase().trim();

    let filtered = allProviders.filter(p => {
        const matchStatus   = activeFilters.status === 'all'   || p.status === activeFilters.status;
        const matchCategory = activeFilters.category === 'all' || p.ProviderProfile?.category === activeFilters.category;
        const matchSearch   = !query
            || p.fullName.toLowerCase().includes(query)
            || p.email.toLowerCase().includes(query)
            || (p.phone || '').includes(query);
        return matchStatus && matchCategory && matchSearch;
    });

    if (countEl) countEl.textContent = `${filtered.length} provider${filtered.length !== 1 ? 's' : ''}`;

    if (filtered.length === 0) {
        list.innerHTML = '<p style="color:var(--muted2);padding:1rem">No providers match your filters.</p>';
        return;
    }

    list.innerHTML = filtered.map(p => {
        const initials = p.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
        const category = p.ProviderProfile?.category?.replace('_', ' ') || 'No category';
        const rating   = p.ProviderProfile?.averageRating?.toFixed(1) || '—';
        const jobs     = p.ProviderProfile?.completedJobsCount ?? 0;
        const joined   = new Date(p.createdAt).toLocaleDateString();

        const statusClass = p.status === 'active' ? 'p-verified'
                          : p.status === 'pending' ? 'p-pending'
                          : 'p-suspended';
        const statusLabel = p.status.charAt(0).toUpperCase() + p.status.slice(1);

        const approveBtn = p.status !== 'active'
            ? `<button class="p-btn approve" onclick="approveProvider(${p.id}, this)">Approve</button>`
            : '';
        const suspendBtn = p.status !== 'suspended'
            ? `<button class="p-btn suspend" onclick="suspendProvider(${p.id}, this)">Suspend</button>`
            : '';

        return `
            <div class="provider-row-item" data-id="${p.id}">
                <div class="p-avi" style="background:var(--accent-dim,#e8e4ff);color:var(--accent,#6c5ce7)">
                    ${initials}
                </div>
                <div class="p-info">
                    <h4>${p.fullName}</h4>
                    <p>${p.email}${p.phone ? ' · ' + p.phone : ''}</p>
                    <div class="provider-meta">
                        <span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/></svg>
                            ${category}
                        </span>
                        <span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                            ${rating} rating
                        </span>
                        <span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                            ${jobs} jobs completed
                        </span>
                        <span>Joined ${joined}</span>
                    </div>
                </div>
                <div class="p-status ${statusClass}">${statusLabel}</div>
                <div class="p-actions">
                    ${approveBtn}
                    ${suspendBtn}
                </div>
            </div>
        `;
    }).join('');
}

function setFilter(type, value, btn) {
    activeFilters[type] = value;

    // Update active button styling
    document.querySelectorAll(`.filter-btn[data-filter="${type}"]`).forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    renderProviders();
}

async function approveProvider(id, btn) {
    btn.disabled = true;
    btn.textContent = '…';
    try {
        const res = await fetch(`${API_URL}/admin/providers/${id}/verify`, {
            method: 'PATCH',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const provider = allProviders.find(p => p.id === id);
            if (provider) provider.status = 'active';
            updateStats();
            renderProviders();
            showToast('Provider approved successfully.');
        } else {
            btn.disabled = false;
            btn.textContent = 'Approve';
            showToast('Failed to approve provider.');
        }
    } catch (err) {
        console.error('Approve error:', err);
        btn.disabled = false;
        btn.textContent = 'Approve';
    }
}

async function suspendProvider(id, btn) {
    btn.disabled = true;
    btn.textContent = '…';
    try {
        const res = await fetch(`${API_URL}/admin/users/${id}/suspend`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ reason: 'Suspended by admin.' })
        });
        if (res.ok) {
            const provider = allProviders.find(p => p.id === id);
            if (provider) provider.status = 'suspended';
            updateStats();
            renderProviders();
            showToast('Provider suspended.');
        } else {
            btn.disabled = false;
            btn.textContent = 'Suspend';
            showToast('Failed to suspend provider.');
        }
    } catch (err) {
        console.error('Suspend error:', err);
        btn.disabled = false;
        btn.textContent = 'Suspend';
    }
}

function showToast(message) {
    const toast    = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-msg');
    if (!toast || !toastMsg) return;
    toastMsg.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}