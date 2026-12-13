/**
 * customer-dashboard.js — Panoply
 * Loads real user data, service requests, and nearby providers from the API.
 */

const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user'));

if (!token || !user) {
    window.location.href = 'login.html';
}

// Trade icon SVGs
const tradeIcons = {
    electrician: `<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>`,
    plumber:     `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>`,
    cleaner:     `<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`,
    ac:          `<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>`,
    default:     `<circle cx="12" cy="12" r="4"/>`
};

const tradeColors = {
    electrician: { bg: 'var(--blue-dim)',  stroke: 'var(--blue)'  },
    plumber:     { bg: 'var(--green-dim)', stroke: 'var(--green)' },
    cleaner:     { bg: 'var(--amber-dim)', stroke: 'var(--amber)' },
    ac:          { bg: 'var(--blue-dim)',  stroke: 'var(--blue)'  },
    default:     { bg: 'var(--amber-dim)', stroke: 'var(--amber)' }
};

function getTradeKey(trade = '') {
    const t = trade.toLowerCase();
    if (t.includes('electric')) return 'electrician';
    if (t.includes('plumb'))    return 'plumber';
    if (t.includes('clean'))    return 'cleaner';
    if (t.includes('ac') || t.includes('air')) return 'ac';
    return 'default';
}

function renderProviders(providers) {
    const container = document.getElementById('top-providers');
    if (!container) return;

    if (!providers || providers.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0">No providers available nearby yet.</p>';
        return;
    }

    container.innerHTML = providers.slice(0, 3).map(p => {
        const tradeKey = getTradeKey(p.trade || p.serviceCategory || '');
        const colors   = tradeColors[tradeKey];
        const icon     = tradeIcons[tradeKey];
        const name     = p.fullName || p.name || 'Provider';
        const trade    = p.trade || p.serviceCategory || 'Service Provider';
        const rating   = p.averageRating ? p.averageRating.toFixed(1) : 'New';
        const distance = p.distanceKm ? `${p.distanceKm} km` : '';

        return `
        <div class="sug-item" style="cursor:pointer" onclick="window.location.href='booking.html?provider=${p.id}'">
            <div class="sug-icon" style="background:${colors.bg}">
                <svg viewBox="0 0 24 24" style="stroke:${colors.stroke}">${icon}</svg>
            </div>
            <div class="sug-info">
                <h4>${name}</h4>
                <p>${trade}${rating !== 'New' ? ` · ★ ${rating}` : ' · New'}${distance ? ` · ${distance}` : ''}</p>
            </div>
            <span class="sug-arrow">→</span>
        </div>`;
    }).join('');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!user) return;

    const firstName = user.fullName.split(' ')[0];

    const sidebarName = document.getElementById('sidebar-name');
    const sidebarRole = document.getElementById('sidebar-role');
    const greeting    = document.getElementById('dashboard-greeting');
    const avatar      = document.getElementById('sidebar-avatar');

    if (sidebarName) sidebarName.textContent = user.fullName;
    if (sidebarRole) sidebarRole.textContent = user.role;
    if (greeting)    greeting.textContent    = firstName + '.';
    if (avatar) {
        avatar.textContent = user.fullName
            .split(' ')
            .map(n => n[0])
            .join('');
    }

   // Fetch service requests
try {
    const response = await fetch(`${API_URL}/requests/my`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();

    if (response.ok) {
        const requests  = data.serviceRequests;
        // Hide "Get started" card if user has any bookings
    const gettingStarted = document.getElementById('getting-started-card');
        if (gettingStarted && requests.length > 0) {
    gettingStarted.style.display = 'none';
                    }
        const total     = requests.length;
        const active    = requests.filter(r => ['pending','assigning','accepted','in_progress'].includes(r.status)).length;
        const completed = requests.filter(r => r.status === 'completed').length;

        const totalEl     = document.getElementById('stat-total');
        const activeEl    = document.getElementById('stat-active');
        const completedEl = document.getElementById('stat-completed');

        if (totalEl)     totalEl.textContent     = total;
        if (activeEl)    activeEl.textContent     = active;
        if (completedEl) completedEl.textContent  = completed;

        // Show live job card only if there's an active job
        const liveJob = requests.find(r => ['accepted', 'in_progress'].includes(r.status));
        const card    = document.getElementById('active-job-section');

        if (liveJob && card) {
            card.style.display = '';

            // Job title + status
            const titleEl = card.querySelector('h3');
            if (titleEl) titleEl.innerHTML = `${liveJob.description || liveJob.serviceType} — <em>${liveJob.status.replace('_', ' ')}</em>`;

            // Booked date
            const metaEl = card.querySelector('.active-job-meta');
            if (metaEl) {
                const booked = new Date(liveJob.createdAt).toLocaleDateString('en-NG', { day:'numeric', month:'short' });
                metaEl.textContent = `Booked ${booked}`;
            }

            // View details link
            const viewLink = card.querySelector('a.msg-btn');
            if (viewLink) viewLink.href = `job-details.html?id=${liveJob.id}`;

            // Progress steps
            const stepOrder = ['pending', 'assigning', 'accepted', 'in_progress', 'completed'];
            const currentIdx = stepOrder.indexOf(liveJob.status);
            const steps = card.querySelectorAll('.prog-step');
            steps.forEach((step, i) => {
                step.classList.remove('done', 'current');
                if (i < currentIdx)  step.classList.add('done');
                if (i === currentIdx) step.classList.add('current');
            });

            // Provider info
            if (liveJob.provider) {
                const nameEl   = card.querySelector('.p-name');
                const tradeEl  = card.querySelector('.p-trade');
                const avatarEl = card.querySelector('.p-avatar');
                const ratingEl = card.querySelector('.p-rating');

                if (nameEl)   nameEl.textContent   = liveJob.provider.fullName || '';
                if (tradeEl)  tradeEl.textContent   = liveJob.provider.trade || '';
                if (avatarEl) avatarEl.textContent  = (liveJob.provider.fullName || 'P').split(' ').map(n => n[0]).join('');
                if (ratingEl) ratingEl.childNodes[ratingEl.childNodes.length - 1].textContent = ` ${liveJob.provider.averageRating?.toFixed(1) || ''}`;
            }
        }
    }
} catch (error) {
    console.error('Dashboard requests error:', error);
}

    // Fetch top rated providers
    try {
        const response = await fetch(`${API_URL}/providers/top-rated`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();

        if (response.ok) {
            renderProviders(data.providers || data);
        } else {
            console.warn('Could not load providers:', data.message);
        }
    } catch (error) {
        console.error('Providers fetch error:', error);
    }
});