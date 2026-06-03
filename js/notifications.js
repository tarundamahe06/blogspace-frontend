// Protect page
requireLogin();

// =========================
// NOTIFICATION ICONS
// =========================
const NOTIF_ICONS = {
    LIKE:     '❤️',
    COMMENT:  '💬',
    REPLY:    '↩️',
    FOLLOW:   '👤',
    BOOKMARK: '🔖',
};

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    loadNotifications();

    document.getElementById('markAllBtn')
        ?.addEventListener('click', markAllRead);
});

// =========================
// LOAD NOTIFICATIONS
// =========================
async function loadNotifications() {
    const list = document.getElementById('notificationsList');

    list.innerHTML = `
        <div class="loader-wrap">
            <div class="spinner"></div>
            <p>Loading notifications…</p>
        </div>
    `;

    try {
        const res  = await authFetch(API.NOTIFICATIONS);
        if (!res.ok) throw new Error();
        const data  = await res.json();
        const notifs = data.results ?? data;

        if (notifs.length === 0) {
            list.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🔔</div>
                    <h3>All caught up!</h3>
                    <p>Likes, comments and follows will appear here.</p>
                </div>
            `;
            return;
        }

        list.innerHTML = notifs.map(notifCardHTML).join('');

        // Bind click — mark read + navigate
        list.querySelectorAll('.notif-card').forEach(card => {
            card.addEventListener('click', () => {
                const id      = card.dataset.id;
                const link    = card.dataset.link;
                const isUnread = card.classList.contains('unread');

                // Mark read instantly on click
                if (isUnread) {
                    markRead(id);
                    card.classList.remove('unread');
                    card.querySelector('.unread-indicator')?.remove();
                }

                // Navigate if there is a link
                if (link) window.location.href = link;
            });
        });

        // Bind delete buttons
        list.querySelectorAll('.delete-notif-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteNotification(btn.dataset.id);
            });
        });

    } catch (e) {
        list.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚠️</div>
                <h3>Could not load notifications</h3>
                <button class="btn btn-outline mt-2" onclick="loadNotifications()">Try Again</button>
            </div>
        `;
    }
}

// =========================
// NOTIFICATION CARD HTML
// =========================
function notifCardHTML(notif) {
    const icon  = NOTIF_ICONS[notif.notification_type] || '🔔';
    const link  = notif.blog_slug
        ? `./blog.html?slug=${notif.blog_slug}`
        : notif.notification_type === 'FOLLOW'
            ? `./profile.html?username=${notif.sender_username}`
            : '';

    return `
        <div
            class="notif-card ${notif.is_read ? '' : 'unread'}"
            data-id="${notif.id}"
            data-link="${link}"
        >
            <div class="notif-icon">${icon}</div>

            <div class="notif-body">
                <p class="notif-message">${notif.message}</p>
                ${link ? `<span class="notif-link">View →</span>` : ''}
                <span class="notif-time">${formatDate(notif.created_at)}</span>
            </div>

            ${!notif.is_read ? `<div class="unread-indicator"></div>` : ''}

            <button
                class="btn btn-ghost btn-sm delete-notif-btn"
                data-id="${notif.id}"
                title="Delete"
                style="flex-shrink:0"
            >×</button>
        </div>
    `;
}

// =========================
// MARK SINGLE READ
// =========================
async function markRead(id) {
    try {
        await authFetch(`${API.NOTIFICATIONS}${id}/read/`, { method: 'POST' });
    } catch (e) {}
}

// =========================
// MARK ALL READ
// =========================
async function markAllRead() {
    try {
        const res = await authFetch(`${API.NOTIFICATIONS}mark-all-read/`, { method: 'POST' });
        if (res.ok) {
            // Remove all unread indicators instantly
            document.querySelectorAll('.notif-card.unread').forEach(card => {
                card.classList.remove('unread');
                card.querySelector('.unread-indicator')?.remove();
            });

            // Hide navbar dot
            const dot = document.getElementById('notifDot');
            if (dot) dot.style.display = 'none';

            showToast('All notifications marked as read');
        }
    } catch (e) {
        showToast('Failed', 'error');
    }
}

// =========================
// DELETE NOTIFICATION
// =========================
async function deleteNotification(id) {
    try {
        const res = await authFetch(
            `${API.NOTIFICATIONS}${id}/delete/`,
            { method: 'DELETE' }
        );
        if (res.ok || res.status === 204) {
            const card = document.querySelector(`.notif-card[data-id="${id}"]`);
            card?.remove();
            showToast('Notification deleted');

            // Show empty state if no notifications left
            const list = document.getElementById('notificationsList');
            if (list && list.children.length === 0) {
                list.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">🔔</div>
                        <h3>All caught up!</h3>
                        <p>Likes, comments and follows will appear here.</p>
                    </div>
                `;
            }
        }
    } catch (e) {
        showToast('Error', 'error');
    }
}