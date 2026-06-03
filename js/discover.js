// =========================
// STATE
// =========================
let currentWritersTab = 'all';
let searchTimer;
let followingIds      = new Set();

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    loadFollowingIds().then(() => {
        loadWriters();
    });

    // Search
    document.getElementById('writerSearch')
        ?.addEventListener('input', (e) => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                loadWriters(e.target.value.trim());
            }, 400);
        });
});

// =========================
// LOAD FOLLOWING IDS
// =========================
async function loadFollowingIds() {
    if (!isLoggedIn()) return;
    const me = getUser();
    if (!me) return;

    try {
        const res  = await authFetch(`${API.FOLLOWS}${me.id}/following/`);
        const data = await res.json();
        const list = data.results ?? data;
        list.forEach(u => followingIds.add(u.id));
    } catch (e) {}
}

// =========================
// SWITCH TAB
// =========================
function switchWritersTab(tab) {
    currentWritersTab = tab;

    document.getElementById('tabAll')?.classList.toggle('active',       tab === 'all');
    document.getElementById('tabSuggested')?.classList.toggle('active', tab === 'suggested');
    document.getElementById('tabFollowing')?.classList.toggle('active', tab === 'following');

    // Clear search
    document.getElementById('writerSearch').value = '';

    loadWriters();
}

// =========================
// LOAD WRITERS
// =========================
async function loadWriters(search = '') {
    const list = document.getElementById('writersList');
    list.innerHTML = `
        <div class="loader-wrap">
            <div class="spinner"></div>
            <p>Loading writers…</p>
        </div>
    `;

    try {
        let writers = [];
        const me    = getUser();

        if (currentWritersTab === 'following') {
            // Show who I follow
            if (!isLoggedIn()) {
                showWritersEmpty('Login to see who you follow.');
                return;
            }
            const res  = await authFetch(`${API.FOLLOWS}${me.id}/following/`);
            const data = await res.json();
            writers    = data.results ?? data;

        } else {
            // All writers — extract from recent blogs
            const res   = await fetch(`${API.BLOGS}?ordering=-created_at&page_size=50`);
            const data  = await res.json();
            const blogs = data.results ?? data;

            // Build unique authors list
            const seen = new Set();
            for (const blog of blogs) {
                if (!seen.has(blog.author)) {
                    seen.add(blog.author);
                    writers.push({
                        id:              blog.author,
                        username:        blog.author_username,
                        full_name:       blog.author_full_name,
                        blogs_count:     null,
                        followers_count: null,
                    });
                }
            }

            // Suggested — exclude self and already following
            if (currentWritersTab === 'suggested') {
                writers = writers.filter(w =>
                    w.id !== me?.id && !followingIds.has(w.id)
                );
            }
        }

        // Apply search filter
        if (search) {
            writers = writers.filter(w =>
                w.full_name?.toLowerCase().includes(search.toLowerCase()) ||
                w.username?.toLowerCase().includes(search.toLowerCase())
            );
        }

        if (writers.length === 0) {
            showWritersEmpty(
                currentWritersTab === 'following'
                    ? 'You are not following anyone yet.'
                    : currentWritersTab === 'suggested'
                        ? 'No new writers to suggest right now.'
                        : search
                            ? `No writers found for "${search}"`
                            : 'No writers found.'
            );
            return;
        }

        list.innerHTML = `
            <div class="writers-grid">
                ${writers.map(writerCardHTML).join('')}
            </div>
        `;

        // Bind follow buttons
        list.querySelectorAll('.writer-follow-btn').forEach(btn => {
            btn.addEventListener('click', () => toggleWriterFollow(btn));
        });

    } catch (e) {
        list.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚠️</div>
                <h3>Could not load writers</h3>
                <button class="btn btn-outline mt-2" onclick="loadWriters()">Try Again</button>
            </div>
        `;
    }
}

// =========================
// WRITER CARD HTML
// =========================
function writerCardHTML(writer) {
    const name      = writer.full_name || writer.username || `User #${writer.id}`;
    const initials  = getInitials(name);
    const color     = getAvatarColor(name);
    const isFollowing = followingIds.has(writer.id);
    const me        = getUser();
    const isSelf    = me && me.id === writer.id;

    return `
        <div class="writer-card">

            <!-- AVATAR -->
            <a href="./profile.html?username=${writer.username}">
                <div class="avatar avatar-lg" style="background:${color}; margin:0 auto 1rem">
                    ${initials}
                </div>
            </a>

            <!-- INFO -->
            <div class="writer-card-info">
                <a href="./profile.html?username=${writer.username}">
                    <h3 class="writer-name">${name}</h3>
                </a>
                <p class="writer-username">@${writer.username}</p>
                ${writer.bio
                    ? `<p class="writer-bio">${writer.bio}</p>`
                    : ''
                }
                <div class="writer-stats">
                    ${writer.blogs_count !== null
                        ? `<span>📝 ${writer.blogs_count} stories</span>`
                        : ''
                    }
                    ${writer.followers_count !== null
                        ? `<span>👥 ${writer.followers_count} followers</span>`
                        : ''
                    }
                </div>
            </div>

            <!-- ACTIONS -->
            <div class="writer-card-actions">
                <a href="./profile.html?username=${writer.username}"
                   class="btn btn-outline btn-sm">
                    View Profile
                </a>
                ${isLoggedIn() && !isSelf ? `
                    <button
                        class="btn btn-sm writer-follow-btn ${isFollowing ? 'btn-outline' : 'btn-primary'}"
                        data-id="${writer.id}"
                        data-name="${name}"
                        data-following="${isFollowing}"
                    >
                        ${isFollowing ? '✓ Following' : '+ Follow'}
                    </button>
                ` : ''}
            </div>

        </div>
    `;
}

// =========================
// TOGGLE FOLLOW
// =========================
async function toggleWriterFollow(btn) {
    if (!isLoggedIn()) {
        showToast('Login to follow writers', 'error');
        return;
    }

    const userId    = btn.dataset.id;
    const name      = btn.dataset.name;
    const following = btn.dataset.following === 'true';
    btn.disabled    = true;

    try {
        const res  = await authFetch(`${API.FOLLOWS}${userId}/`, { method: 'POST' });
        const data = await res.json();

        if (res.ok) {
            const isNowFollowing = data.is_following;

            // Update button
            btn.textContent       = isNowFollowing ? '✓ Following' : '+ Follow';
            btn.dataset.following = isNowFollowing;
            btn.className         = `btn btn-sm writer-follow-btn ${isNowFollowing ? 'btn-outline' : 'btn-primary'}`;

            // Update followingIds set
            if (isNowFollowing) {
                followingIds.add(parseInt(userId));
            } else {
                followingIds.delete(parseInt(userId));
            }

            showToast(isNowFollowing ? `Following ${name}!` : `Unfollowed ${name}`);

            // If on suggested tab and now following — remove card
            if (currentWritersTab === 'suggested' && isNowFollowing) {
                btn.closest('.writer-card')?.remove();
            }

            // If on following tab and now unfollowed — remove card
            if (currentWritersTab === 'following' && !isNowFollowing) {
                btn.closest('.writer-card')?.remove();
            }
        }
    } catch (e) {
        showToast('Failed', 'error');
    } finally {
        btn.disabled = false;
    }
}

// =========================
// SHOW EMPTY
// =========================
function showWritersEmpty(message) {
    document.getElementById('writersList').innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">👤</div>
            <h3>${message}</h3>
            ${currentWritersTab === 'following' && !isLoggedIn()
                ? '<a href="./login.html" class="btn btn-primary mt-2">Login</a>'
                : ''
            }
        </div>
    `;
}