// =========================
// GET USERNAME FROM URL
// =========================
const urlParams  = new URLSearchParams(window.location.search);
const username   = urlParams.get('username');
const currentTab = { value: 'blogs' };
let profileData  = null;
let isOwnProfile = false;

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    if (!username) {
        if (isLoggedIn()) {
            const user = getUser();
            window.location.href = `./profile.html?username=${user.username}`;
        } else {
            window.location.href = './login.html';
        }
        return;
    }
    loadProfile();
});

// =========================
// LOAD PROFILE
// =========================
async function loadProfile() {
    const profileHero = document.getElementById('profileHero');

    try {
        const res = await fetch(`${API.PUBLIC_PROFILE}${username}/`);
        if (!res.ok) throw new Error('Not found');
        profileData = await res.json();

        document.title = `${profileData.full_name || profileData.username} — BlogSpace`;

        const loggedUser = getUser();
        isOwnProfile     = loggedUser && loggedUser.id === profileData.id;

        renderProfileHero();
        loadProfileBlogs();

    } catch (err) {
        profileHero.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">😕</div>
                <h3>User not found</h3>
                <a href="./index.html" class="btn btn-primary mt-2">Go Home</a>
            </div>
        `;
    }
}

// =========================
// RENDER PROFILE HERO
// =========================
function renderProfileHero() {
    const profileHero = document.getElementById('profileHero');
    const name        = profileData.full_name || profileData.username;
    const initials    = getInitials(name);
    const color       = getAvatarColor(name);

    profileHero.innerHTML = `
        <div class="avatar avatar-xl" style="background:${color}">${initials}</div>

        <div class="profile-info">
            <h1 class="profile-name">${name}</h1>
            <p class="profile-username">@${profileData.username}</p>
            <p class="profile-bio">${profileData.bio || 'No bio yet.'}</p>

            <div class="profile-stats">
                <div class="profile-stat">
                    <strong>${profileData.blogs_count ?? 0}</strong>
                    <span>Stories</span>
                </div>
                <div class="profile-stat">
                    <strong id="followersCount">${profileData.followers_count ?? 0}</strong>
                    <span>Followers</span>
                </div>
                <div class="profile-stat">
                    <strong>${profileData.following_count ?? 0}</strong>
                    <span>Following</span>
                </div>
            </div>

            <div style="display:flex; gap:.75rem; flex-wrap:wrap">
                ${isOwnProfile ? `
                    <button class="btn btn-primary btn-sm" onclick="openEditModal()">
                        ✏️ Edit Profile
                    </button>
                    <a href="./editor.html" class="btn btn-outline btn-sm">
                        + Write Story
                    </a>
                ` : isLoggedIn() ? `
                    <button class="btn btn-primary btn-sm" id="followBtn" onclick="toggleFollow()">
                        👤 Follow
                    </button>
                ` : `
                    <a href="./login.html" class="btn btn-primary btn-sm">Follow</a>
                `}
            </div>
        </div>
    `;

    // Check follow status for other profiles
    if (!isOwnProfile && isLoggedIn()) {
        checkFollowStatus();
    }
}

// =========================
// CHECK FOLLOW STATUS
// =========================
async function checkFollowStatus() {
    try {
        const res  = await authFetch(`${API.FOLLOWS}${profileData.id}/status/`);
        const data = await res.json();
        const btn  = document.getElementById('followBtn');
        if (!btn) return;

        if (data.is_following) {
            btn.textContent = '✓ Following';
            btn.classList.remove('btn-primary');
            btn.classList.add('btn-outline');
        }
    } catch (e) {}
}

// =========================
// TOGGLE FOLLOW
// =========================
async function toggleFollow() {
    const btn    = document.getElementById('followBtn');
    btn.disabled = true;

    try {
        const res  = await authFetch(`${API.FOLLOWS}${profileData.id}/`, { method: 'POST' });
        const data = await res.json();

        if (res.ok) {
            const following  = data.is_following;
            btn.textContent  = following ? '✓ Following' : '👤 Follow';
            btn.className    = `btn btn-sm ${following ? 'btn-outline' : 'btn-primary'}`;

            // Update followers count
            const counter = document.getElementById('followersCount');
            if (counter) counter.textContent = data.followers_count;

            showToast(following ? 'Following!' : 'Unfollowed');
        }
    } catch (e) {
        showToast('Failed', 'error');
    } finally {
        btn.disabled = false;
    }
}

// =========================
// SWITCH TAB
// =========================
function switchProfileTab(tab) {
    currentTab.value = tab;

    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach((btn, i) => {
        const tabs = ['blogs', 'followers', 'following'];
        btn.classList.toggle('active', tabs[i] === tab);
    });

    if (tab === 'blogs')     loadProfileBlogs();
    if (tab === 'followers') loadFollowersList();
    if (tab === 'following') loadFollowingList();
}

// =========================
// LOAD PROFILE BLOGS
// =========================
async function loadProfileBlogs() {
    const content = document.getElementById('profileContent');
    content.innerHTML = `
        <div class="loader-wrap">
            <div class="spinner"></div>
        </div>
    `;

    try {
        const res  = await fetch(`${API.BLOGS}user/${username}/`);
        const data = await res.json();
        const blogs = data.results ?? data;

        if (blogs.length === 0) {
            content.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📝</div>
                    <h3>No stories yet</h3>
                    ${isOwnProfile
                        ? '<a href="./editor.html" class="btn btn-primary mt-2">Write Your First Story</a>'
                        : '<p>This author has not published any stories yet.</p>'
                    }
                </div>
            `;
            return;
        }

        content.innerHTML = `<div class="blogs-grid">${blogs.map(profileBlogCard).join('')}</div>`;

        // Bind delete buttons
        content.querySelectorAll('.delete-blog-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteBlog(btn.dataset.slug);
            });
        });

    } catch (e) {
        content.innerHTML = `<p class="text-muted">Could not load stories.</p>`;
    }
}

// =========================
// PROFILE BLOG CARD
// =========================
function profileBlogCard(blog) {
    const gradient = getCategoryGradient(blog.category_name);
    const excerpt  = blog.excerpt || blog.title;

    return `
        <article class="blog-card" onclick="window.location.href='./blog.html?slug=${blog.slug}'">
            <div class="blog-card-banner" style="background:${gradient}">
                <p class="banner-excerpt">${excerpt}</p>
                ${isOwnProfile ? `
                    <span class="badge ${blog.status === 'published' ? 'badge-success' : 'badge-draft'}"
                          style="position:absolute; top:.75rem; right:.75rem">
                        ${blog.status}
                    </span>
                ` : ''}
            </div>
            <div class="blog-card-body">
                <h3 class="blog-card-title">${blog.title}</h3>
                <div class="blog-card-footer">
                    <div class="blog-card-stats">
                        <span class="stat">❤️ ${blog.likes_count ?? 0}</span>
                        <span class="stat">💬 ${blog.comments_count ?? 0}</span>
                        <span class="stat">👁 ${blog.views ?? 0}</span>
                    </div>
                    ${isOwnProfile ? `
                        <button
                            class="btn btn-ghost btn-sm delete-blog-btn"
                            data-slug="${blog.slug}"
                        >🗑</button>
                    ` : `
                        <span class="read-time">⏱ ${blog.read_time} min</span>
                    `}
                </div>
            </div>
        </article>
    `;
}

// =========================
// DELETE BLOG
// =========================
async function deleteBlog(slug) {
    if (!confirm('Permanently delete this story?')) return;

    try {
        const res = await authFetch(`${API.BLOGS}${slug}/`, { method: 'DELETE' });
        if (res.ok || res.status === 204) {
            showToast('Story deleted');
            loadProfileBlogs();
        } else {
            showToast('Could not delete', 'error');
        }
    } catch (e) {
        showToast('Error', 'error');
    }
}

// =========================
// LOAD FOLLOWERS
// =========================
async function loadFollowersList() {
    const content = document.getElementById('profileContent');
    content.innerHTML = `<div class="loader-wrap"><div class="spinner"></div></div>`;

    try {
        const res   = await fetch(`${API.FOLLOWS}${profileData.id}/followers/`);
        const data  = await res.json();
        const users = data.results ?? data;
        renderUserList(users, 'No followers yet.');
    } catch (e) {
        content.innerHTML = `<p class="text-muted">Could not load followers.</p>`;
    }
}

// =========================
// LOAD FOLLOWING
// =========================
async function loadFollowingList() {
    const content = document.getElementById('profileContent');
    content.innerHTML = `<div class="loader-wrap"><div class="spinner"></div></div>`;

    try {
        const res   = await fetch(`${API.FOLLOWS}${profileData.id}/following/`);
        const data  = await res.json();
        const users = data.results ?? data;
        renderUserList(users, 'Not following anyone yet.');
    } catch (e) {
        content.innerHTML = `<p class="text-muted">Could not load following.</p>`;
    }
}

// =========================
// RENDER USER LIST
// =========================
function renderUserList(users, emptyMsg) {
    const content = document.getElementById('profileContent');

    if (users.length === 0) {
        content.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">👤</div>
                <p>${emptyMsg}</p>
            </div>
        `;
        return;
    }

    content.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:.75rem; max-width:520px">
            ${users.map(u => {
                const name     = u.full_name || u.username;
                const initials = getInitials(name);
                const color    = getAvatarColor(name);
                return `
                    <a href="./profile.html?username=${u.username}"
                       style="display:flex; align-items:center; gap:1rem; padding:1rem;
                              background:var(--surface); border:1px solid var(--border);
                              border-radius:var(--radius); transition:background var(--transition);"
                       onmouseover="this.style.background='var(--surface2)'"
                       onmouseout="this.style.background='var(--surface)'">
                        <div class="avatar avatar-md" style="background:${color}">${initials}</div>
                        <div>
                            <div style="font-weight:600">${name}</div>
                            <div style="font-size:.82rem; color:var(--ink-muted)">@${u.username}</div>
                            ${u.bio ? `<div style="font-size:.82rem; color:var(--ink-muted); margin-top:.2rem">${u.bio}</div>` : ''}
                        </div>
                    </a>
                `;
            }).join('')}
        </div>
    `;
}

// =========================
// EDIT MODAL
// =========================
function openEditModal() {
    document.getElementById('editFirstName').value = profileData.first_name || '';
    document.getElementById('editLastName').value  = profileData.last_name  || '';
    document.getElementById('editUsername').value  = profileData.username   || '';
    document.getElementById('editBio').value       = profileData.bio        || '';
    document.getElementById('editModal').classList.add('open');
}

function closeEditModal() {
    document.getElementById('editModal').classList.remove('open');
}

// Close on overlay click
document.getElementById('editModal')?.addEventListener('click', (e) => {
    if (e.target === document.getElementById('editModal')) closeEditModal();
});

// =========================
// SAVE PROFILE
// =========================
document.getElementById('editProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const btn = document.getElementById('saveProfileBtn');
    btn.disabled  = true;
    btn.innerHTML = '<span class="btn-spinner"></span> Saving…';

    const payload = {
        first_name: document.getElementById('editFirstName').value.trim(),
        last_name:  document.getElementById('editLastName').value.trim(),
        username:   document.getElementById('editUsername').value.trim(),
        bio:        document.getElementById('editBio').value.trim(),
    };

    try {
        const res = await authFetch(API.PROFILE, {
            method: 'PUT',
            body:   JSON.stringify(payload),
        });

        const data = await res.json();

        if (res.ok) {
            saveUser(data);
            profileData = data;
            showToast('Profile updated!');
            closeEditModal();
            renderProfileHero();
        } else {
            const firstKey = Object.keys(data)[0];
            const msg      = Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey];
            showToast(msg || 'Update failed', 'error');
        }
    } catch (e) {
        showToast('Server error', 'error');
    } finally {
        btn.disabled  = false;
        btn.innerHTML = 'Save Changes';
    }
});