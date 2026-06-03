// =========================
// API CONFIG
// =========================
const BASE_URL = 'https://blogspace-api-t71f.onrender.com/api';

const API = {
    // Accounts
    REGISTER:       `${BASE_URL}/accounts/register/`,
    LOGIN:          `${BASE_URL}/accounts/login/`,
    LOGOUT:         `${BASE_URL}/accounts/logout/`,
    TOKEN_REFRESH:  `${BASE_URL}/accounts/token/refresh/`,
    PROFILE:        `${BASE_URL}/accounts/profile/`,
    PUBLIC_PROFILE: `${BASE_URL}/accounts/profile/`,

    // Blogs
    BLOGS:             `${BASE_URL}/blogs/`,
    FEED:              `${BASE_URL}/blogs/feed/`,
    TRENDING:          `${BASE_URL}/blogs/trending/`,
    SEARCH:            `${BASE_URL}/blogs/search/`,
    CATEGORIES:        `${BASE_URL}/blogs/categories/`,
    CATEGORIES_CREATE: `${BASE_URL}/blogs/categories/create/`,
    TAGS:              `${BASE_URL}/blogs/tags/`,
    TAGS_CREATE:       `${BASE_URL}/blogs/tags/create/`,

    // Interactions
    LIKES:      `${BASE_URL}/likes/`,
    BOOKMARKS:  `${BASE_URL}/bookmarks/`,
    COMMENTS:   `${BASE_URL}/comments/`,
    FOLLOWS:    `${BASE_URL}/follows/`,

    // Notifications
    NOTIFICATIONS: `${BASE_URL}/notifications/`,
};

// =========================
// CATEGORY GRADIENTS
// =========================
const CATEGORY_GRADIENTS = {
    'technology': 'linear-gradient(135deg, #3b82f6, #4f46e5)',
    'travel':     'linear-gradient(135deg, #14b8a6, #06b6d4)',
    'food':       'linear-gradient(135deg, #f97316, #f59e0b)',
    'lifestyle':  'linear-gradient(135deg, #ec4899, #f43f5e)',
    'health':     'linear-gradient(135deg, #22c55e, #10b981)',
    'business':   'linear-gradient(135deg, #64748b, #475569)',
    'default':    'linear-gradient(135deg, #8b5cf6, #7c3aed)',
};

function getCategoryGradient(categoryName) {
    if (!categoryName) return CATEGORY_GRADIENTS['default'];
    const key = categoryName.toLowerCase();
    return CATEGORY_GRADIENTS[key] || CATEGORY_GRADIENTS['default'];
}

// =========================
// AVATAR COLORS
// =========================
const AVATAR_COLORS = [
    '#3b82f6', '#8b5cf6', '#ec4899',
    '#14b8a6', '#f97316', '#22c55e',
    '#f43f5e', '#6366f1', '#0ea5e9',
];

function getAvatarColor(name) {
    if (!name) return AVATAR_COLORS[0];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getInitials(name) {
    if (!name) return '?';
    return name.split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
}

// =========================
// TOKEN MANAGEMENT
// =========================
function getAccessToken()  { return localStorage.getItem('access');  }
function getRefreshToken() { return localStorage.getItem('refresh'); }
function isLoggedIn()      { return !!getAccessToken(); }

function saveTokens(access, refresh) {
    localStorage.setItem('access', access);
    if (refresh) localStorage.setItem('refresh', refresh);
}

function saveUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
}

function getUser() {
    try {
        return JSON.parse(localStorage.getItem('user'));
    } catch {
        return null;
    }
}

function clearAuth() {
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
    localStorage.removeItem('user');
}

// =========================
// AUTHENTICATED FETCH
// =========================
async function authFetch(url, options = {}) {
    let token = getAccessToken();

    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };

    let res = await fetch(url, { ...options, headers });

    // Auto refresh on 401
    if (res.status === 401) {
        const newToken = await refreshToken();
        if (newToken) {
            headers['Authorization'] = `Bearer ${newToken}`;
            res = await fetch(url, { ...options, headers });
        } else {
            clearAuth();
            window.location.href = './login.html';
            return;
        }
    }

    return res;
}

async function refreshToken() {
    const refresh = getRefreshToken();
    if (!refresh) return null;
    try {
        const res = await fetch(API.TOKEN_REFRESH, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ refresh }),
        });
        if (res.ok) {
            const data = await res.json();
            saveTokens(data.access, data.refresh || refresh);
            return data.access;
        }
    } catch (e) {}
    return null;
}

// =========================
// LOGOUT
// =========================
async function logout() {
    try {
        const refresh = getRefreshToken();
        if (refresh) {
            await authFetch(API.LOGOUT, {
                method: 'POST',
                body:   JSON.stringify({ refresh }),
            });
        }
    } catch (e) {}
    clearAuth();
    window.location.href = './login.html';
}

// =========================
// TOAST
// =========================
function showToast(message, type = 'success') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
        <span>${message}</span>
    `;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// =========================
// FORMAT DATE
// =========================
function formatDate(dateStr) {
    const date = new Date(dateStr);
    const now   = new Date();
    const diff  = now - date;
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);

    if (mins < 1)   return 'Just now';
    if (mins < 60)  return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7)   return `${days}d ago`;

    return date.toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
    });
}

// =========================
// REQUIRE LOGIN
// =========================
function requireLogin() {
    if (!isLoggedIn()) {
        window.location.href = './login.html';
    }
}