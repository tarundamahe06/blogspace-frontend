// =========================
// NAVBAR RENDER
// =========================
function renderNavbar() {
    const navbar = document.getElementById('navbar');
    if (!navbar) return;

    const user = getUser();

    navbar.innerHTML = `
        <nav class="nav-container">
            <a href="./index.html" class="nav-logo">BlogSpace</a>

            <button class="hamburger" id="hamburger" aria-label="Menu">
                <span></span>
                <span></span>
                <span></span>
            </button>

            <div class="nav-links" id="navLinks">
                <a href="./index.html"    class="nav-link">Home</a>
                <a href="./discover.html" class="nav-link">Discover</a>

                ${isLoggedIn() ? `
                    <a href="./editor.html"        class="nav-link">Write</a>
                    <a href="./bookmarks.html"     class="nav-link">Bookmarks</a>
                    <a href="./notifications.html" class="nav-link notif-link">
                        Notifications
                        <span class="notif-dot" id="notifDot" style="display:none"></span>
                    </a>
                    <a href="./profile.html?username=${user?.username}" class="nav-link">
                        <div class="nav-avatar" style="background:${getAvatarColor(user?.username)}">
                            ${getInitials(user?.full_name || user?.username)}
                        </div>
                    </a>
                    <button class="btn btn-outline btn-sm" onclick="logout()">Logout</button>
                ` : `
                    <a href="./login.html"    class="nav-link">Login</a>
                    <a href="./register.html" class="btn btn-primary btn-sm">Sign Up</a>
                `}
            </div>
        </nav>
    `;

    // Hamburger toggle
    const hamburger = document.getElementById('hamburger');
    const navLinks  = document.getElementById('navLinks');
    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => {
            navLinks.classList.toggle('open');
            hamburger.classList.toggle('active');
        });

        // Close on outside click
        document.addEventListener('click', (e) => {
            if (!navbar.contains(e.target)) {
                navLinks.classList.remove('open');
                hamburger.classList.remove('active');
            }
        });
    }

    // Load notification dot
    if (isLoggedIn()) loadNotifDot();
}

// =========================
// NOTIFICATION DOT
// =========================
async function loadNotifDot() {
    try {
        const res = await authFetch(`${API.NOTIFICATIONS}unread-count/`);
        if (res && res.ok) {
            const data = await res.json();
            const dot  = document.getElementById('notifDot');
            if (dot && data.unread_count > 0) {
                dot.style.display = 'inline-flex';
                dot.textContent   = data.unread_count > 9 ? '9+' : data.unread_count;
            }
        }
    } catch (e) {}
}

// =========================
// HIGHLIGHT ACTIVE LINK
// =========================
function setActiveLink() {
    const current = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-link').forEach(link => {
        const href = link.getAttribute('href')?.split('/').pop()?.split('?')[0];
        if (href === current) link.classList.add('active');
    });
}

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    renderNavbar();
    setActiveLink();
});