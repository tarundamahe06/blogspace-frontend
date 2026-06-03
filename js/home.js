// =========================
// STATE
// =========================
let currentPage = 1;
let totalPages = 1;
let currentSearch = '';
let currentCategory = '';
let currentSort = '-created_at';
let currentTab = 'all';
let isTrending = false;
let isLoading = false;
let searchTimer;

// =========================
// ELEMENTS
// =========================
const blogsGrid = document.getElementById('blogsGrid');
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const sortFilter = document.getElementById('sortFilter');
const trendingBtn = document.getElementById('trendingBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const pageInfo = document.getElementById('pageInfo');
const pagination = document.getElementById('pagination');
const feedTabs = document.getElementById('feedTabs');
const heroSection = document.getElementById('heroSection');

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    if (isLoggedIn() && feedTabs) {
        feedTabs.style.display = 'flex';
    }
    if (isLoggedIn() && heroSection) {
        heroSection.style.display = 'none';
    }

    loadCategories();
    loadBlogs();
});

// =========================
// LOAD CATEGORIES
// =========================
async function loadCategories() {
    try {
        const res = await fetch(API.CATEGORIES);
        if (!res.ok) return;
        const data = await res.json();
        const cats = data.results ?? data;

        cats.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            option.textContent = `${cat.name} (${cat.blogs_count})`;
            categoryFilter.appendChild(option);
        });
    } catch (e) { }
}

// =========================
// BLOG CARD HTML
// =========================
function blogCardHTML(blog) {
    const authorName = blog.author_full_name || blog.author_username || `User #${blog.author}`;
    const initials = getInitials(authorName);
    const color = getAvatarColor(authorName);
    const gradient = getCategoryGradient(blog.category_name);
    const excerpt = blog.excerpt || blog.title;

    return `
        <article class="blog-card"
            onclick="window.location.href='./blog.html?slug=${blog.slug}'">

            <div class="blog-card-banner" style="background:${gradient}">
                <p class="banner-excerpt">${excerpt}</p>
            </div>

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
                        <span class="stat">❤️ ${blog.likes_count ?? 0}</span>
                        <span class="stat">💬 ${blog.comments_count ?? 0}</span>
                        <span class="stat">👁 ${blog.views ?? 0}</span>
                    </div>
                    <span class="read-time">⏱ ${blog.read_time} min</span>
                </div>
            </div>

        </article>
    `;
}

// =========================
// LOAD BLOGS
// =========================
async function loadBlogs() {
    if (isLoading) return;
    isLoading = true;

    blogsGrid.innerHTML = `
        <div style="grid-column:1/-1">
            <div class="loader-wrap">
                <div class="spinner"></div>
                <p>Loading stories…</p>
            </div>
        </div>
    `;

    try {
        let url;

        if (isTrending) {
            url = API.TRENDING;

        } else if (currentTab === 'feed' && isLoggedIn()) {
            url = API.FEED;

        } else if (currentSearch) {
            const res = await fetch(
                `${API.SEARCH}?q=${encodeURIComponent(currentSearch)}`
            );
            const data = await res.json();
            const blogs = data.blogs ?? [];

            if (blogs.length === 0) {
                showEmpty(`No results found for "${currentSearch}"`);
            } else {
                blogsGrid.innerHTML = blogs.map(blogCardHTML).join('');
            }
            pagination.style.display = 'none';
            isLoading = false;
            return;

        } else {
            url = API.BLOGS;
        }

        const params = new URLSearchParams({
            page: currentPage,
            ordering: currentSort,
        });
        if (currentCategory) params.set('category', currentCategory);

        // const res  = await fetch(`${url}?${params}`);
        const res = currentTab === 'feed'
            ? await authFetch(`${url}?${params}`)
            : await fetch(`${url}?${params}`);


        if (!res.ok) throw new Error();
        const data = await res.json();

        const blogs = data.results ?? data;
        const count = data.count ?? blogs.length;
        totalPages = Math.ceil(count / 10) || 1;

        if (blogs.length === 0) {
            if (currentTab === 'feed') {
                showFollowingEmpty();
            } else {
                showEmpty('No stories found.');
            }
            pagination.style.display = 'none';
        } else {
            blogsGrid.innerHTML = blogs.map(blogCardHTML).join('');
            updatePagination(count);
        }

    } catch (err) {
        blogsGrid.innerHTML = `
            <div style="grid-column:1/-1">
                <div class="empty-state">
                    <div class="empty-icon">⚠️</div>
                    <h3>Couldn't load stories</h3>
                    <p>Make sure the backend is running at
                       <code>http://127.0.0.1:8000</code>
                    </p>
                    <button class="btn btn-outline mt-2" onclick="loadBlogs()">
                        Try Again
                    </button>
                </div>
            </div>
        `;
        pagination.style.display = 'none';
    } finally {
        isLoading = false;
    }
}

// =========================
// SHOW EMPTY
// =========================
function showEmpty(message) {
    blogsGrid.innerHTML = `
        <div style="grid-column:1/-1">
            <div class="empty-state">
                <div class="empty-icon">📝</div>
                <h3>${message}</h3>
                ${isLoggedIn()
            ? '<a href="./editor.html" class="btn btn-primary mt-2">Write a Story</a>'
            : '<a href="./register.html" class="btn btn-primary mt-2">Join BlogSpace</a>'
        }
            </div>
        </div>
    `;
}

// =========================
// SHOW FOLLOWING EMPTY
// =========================
function showFollowingEmpty() {
    blogsGrid.innerHTML = `
        <div style="grid-column:1/-1">
            <div class="empty-state">
                <div class="empty-icon">👥</div>
                <h3>No posts from people you follow yet</h3>
                <p style="color:var(--ink-muted); margin-bottom:1.25rem">
                    Follow some writers to see their latest stories here.
                </p>
                <a href="./discover.html" class="btn btn-primary">
                    Discover Writers
                </a>
            </div>
        </div>
    `;
}

// =========================
// PAGINATION
// =========================
function updatePagination(total) {
    if (totalPages <= 1) {
        pagination.style.display = 'none';
        return;
    }
    pagination.style.display = 'flex';
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
    prevBtn.disabled = currentPage <= 1;
    nextBtn.disabled = currentPage >= totalPages;
}

prevBtn?.addEventListener('click', () => {
    if (currentPage > 1) {
        currentPage--;
        loadBlogs();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

nextBtn?.addEventListener('click', () => {
    if (currentPage < totalPages) {
        currentPage++;
        loadBlogs();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

// =========================
// SEARCH
// =========================
searchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        currentSearch = e.target.value.trim();
        currentPage = 1;
        isTrending = false;
        trendingBtn.classList.remove('btn-primary');
        trendingBtn.classList.add('btn-outline');
        loadBlogs();
    }, 450);
});

// =========================
// CATEGORY FILTER
// =========================
categoryFilter?.addEventListener('change', (e) => {
    currentCategory = e.target.value;
    currentPage = 1;
    loadBlogs();
});

// =========================
// SORT FILTER
// =========================
sortFilter?.addEventListener('change', (e) => {
    currentSort = e.target.value;
    currentPage = 1;
    loadBlogs();
});

// =========================
// TRENDING
// =========================
trendingBtn?.addEventListener('click', () => {
    isTrending = !isTrending;
    trendingBtn.classList.toggle('btn-primary', isTrending);
    trendingBtn.classList.toggle('btn-outline', !isTrending);
    currentPage = 1;
    loadBlogs();
});

// =========================
// TABS
// =========================
function switchTab(tab) {
    currentTab = tab;
    currentPage = 1;
    isTrending = false;

    document.getElementById('tabAll')?.classList.toggle('active', tab === 'all');
    document.getElementById('tabFeed')?.classList.toggle('active', tab === 'feed');

    loadBlogs();
}