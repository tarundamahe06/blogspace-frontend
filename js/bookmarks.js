// Protect page
requireLogin();

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    loadBookmarks();
});

// =========================
// LOAD BOOKMARKS
// =========================
async function loadBookmarks() {
    const grid = document.getElementById('bookmarksGrid');

    grid.innerHTML = `
        <div style="grid-column:1/-1">
            <div class="loader-wrap">
                <div class="spinner"></div>
                <p>Loading bookmarks…</p>
            </div>
        </div>
    `;

    try {
        const res  = await authFetch(API.BOOKMARKS);
        if (!res.ok) throw new Error();
        const data  = await res.json();
        const blogs = data.results ?? data;

        if (blogs.length === 0) {
            grid.innerHTML = `
                <div style="grid-column:1/-1">
                    <div class="empty-state">
                        <div class="empty-icon">🔖</div>
                        <h3>No bookmarks yet</h3>
                        <p>Save stories to read them later.</p>
                        <a href="./index.html" class="btn btn-primary mt-2">Browse Stories</a>
                    </div>
                </div>
            `;
            return;
        }

        grid.innerHTML = blogs.map(bookmarkCardHTML).join('');

        // Bind remove buttons
        grid.querySelectorAll('.remove-bookmark-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeBookmark(btn.dataset.id, btn.dataset.title);
            });
        });

    } catch (e) {
        grid.innerHTML = `
            <div style="grid-column:1/-1">
                <div class="empty-state">
                    <div class="empty-icon">⚠️</div>
                    <h3>Could not load bookmarks</h3>
                    <button class="btn btn-outline mt-2" onclick="loadBookmarks()">Try Again</button>
                </div>
            </div>
        `;
    }
}

// =========================
// BOOKMARK CARD HTML
// =========================
function bookmarkCardHTML(blog) {
    const authorName = blog.author_full_name || blog.author_username || `User #${blog.author}`;
    const initials   = getInitials(authorName);
    const color      = getAvatarColor(authorName);
    const gradient   = getCategoryGradient(blog.category_name);
    const excerpt    = blog.excerpt || blog.title;

    return `
        <article class="blog-card" onclick="window.location.href='./blog.html?slug=${blog.slug}'">

            <!-- BANNER -->
            <div class="blog-card-banner" style="background:${gradient}">
                <p class="banner-excerpt">${excerpt}</p>
            </div>

            <!-- BODY -->
            <div class="blog-card-body">
                <div class="blog-card-meta">
                    <div class="blog-card-author">
                        <div class="avatar avatar-xs" style="background:${color}">${initials}</div>
                        <div>
                            <div class="author-name">${authorName}</div>
                            <div class="post-date">${formatDate(blog.created_at)}</div>
                        </div>
                    </div>
                    ${blog.category_name
                        ? `<span class="badge badge-accent">${blog.category_name}</span>`
                        : ''
                    }
                </div>

                <h3 class="blog-card-title">${blog.title}</h3>

                <div class="blog-card-footer">
                    <div class="blog-card-stats">
                        <span class="stat">❤️ ${blog.likes_count  ?? 0}</span>
                        <span class="stat">💬 ${blog.comments_count ?? 0}</span>
                        <span class="stat">⏱ ${blog.read_time} min</span>
                    </div>
                    <button
                        class="btn btn-ghost btn-sm remove-bookmark-btn"
                        data-id="${blog.id}"
                        data-title="${blog.title}"
                        title="Remove bookmark"
                    >🗑</button>
                </div>
            </div>

        </article>
    `;
}

// =========================
// REMOVE BOOKMARK
// =========================
async function removeBookmark(blogId, title) {
    if (!confirm(`Remove "${title}" from bookmarks?`)) return;

    try {
        const res = await authFetch(`${API.BOOKMARKS}${blogId}/`, { method: 'POST' });
        if (res.ok) {
            showToast('Bookmark removed');
            loadBookmarks();
        } else {
            showToast('Could not remove bookmark', 'error');
        }
    } catch (e) {
        showToast('Error', 'error');
    }
}