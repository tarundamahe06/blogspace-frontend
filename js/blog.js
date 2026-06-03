// =========================
// GET SLUG FROM URL
// =========================
const urlParams = new URLSearchParams(window.location.search);
const slug      = urlParams.get('slug');

if (!slug) window.location.href = './index.html';

// =========================
// STATE
// =========================
let blogData    = null;
let isLiked     = false;
let isBookmarked = false;
let replyingTo  = null;

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    loadBlog();
});

// =========================
// LOAD BLOG
// =========================
async function loadBlog() {
    const blogWrap = document.getElementById('blogWrap');

    blogWrap.innerHTML = `
        <div class="loader-wrap">
            <div class="spinner"></div>
            <p>Loading story…</p>
        </div>
    `;

    try {
        const res = await fetch(`${API.BLOGS}${slug}/`);
        if (!res.ok) throw new Error('Not found');
        blogData = await res.json();

        document.title = `${blogData.title} — BlogSpace`;

        isLiked      = blogData.is_liked      ?? false;
        isBookmarked = blogData.is_bookmarked  ?? false;

        renderBlog();
        loadComments();

    } catch (err) {
        blogWrap.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">😕</div>
                <h3>Blog not found</h3>
                <p>This story may have been deleted or doesn't exist.</p>
                <a href="./index.html" class="btn btn-primary mt-2">Go Home</a>
            </div>
        `;
    }
}

// =========================
// RENDER BLOG
// =========================
function renderBlog() {
    const blogWrap   = document.getElementById('blogWrap');
    const authorName = blogData.author_full_name || blogData.author_username || `User #${blogData.author}`;
    const initials   = getInitials(authorName);
    const color      = getAvatarColor(authorName);
    const gradient   = getCategoryGradient(blogData.category_name);

    blogWrap.innerHTML = `

        <!-- BANNER -->
        <div class="blog-detail-banner" style="background:${gradient}">
            <div class="banner-content">
                <h1>${blogData.title}</h1>
                <div class="banner-meta">
                    <div class="avatar avatar-xs" style="background:${color}">${initials}</div>
                    <span>${authorName}</span>
                    <span>·</span>
                    <span>${formatDate(blogData.created_at)}</span>
                    <span>·</span>
                    <span>⏱ ${blogData.read_time} min read</span>
                    ${blogData.category_name
                        ? `<span class="badge badge-accent" style="background:rgba(255,255,255,.2); color:#fff">${blogData.category_name}</span>`
                        : ''
                    }
                </div>
            </div>
        </div>

        <!-- TAGS -->
        ${blogData.tags?.length ? `
            <div style="display:flex; gap:.5rem; flex-wrap:wrap; margin-bottom:1.5rem">
                ${blogData.tags.map(t => `
                    <span class="badge badge-accent">#${t.name}</span>
                `).join('')}
            </div>
        ` : ''}

        <!-- CONTENT -->
        <div class="blog-content">${blogData.content}</div>

        <!-- ACTIONS -->
        <div class="blog-actions">
            <button class="action-btn ${isLiked ? 'liked' : ''}" id="likeBtn" onclick="toggleLike()">
                ❤️ <span id="likesCount">${blogData.likes_count ?? 0}</span>
                ${isLiked ? 'Liked' : 'Like'}
            </button>

            <button class="action-btn ${isBookmarked ? 'bookmarked' : ''}" id="bookmarkBtn" onclick="toggleBookmark()">
                🔖 ${isBookmarked ? 'Saved' : 'Save'}
            </button>

            <button class="action-btn" onclick="sharePost()">
                🔗 Share
            </button>

            <a href="./profile.html?username=${blogData.author_username}"
               class="action-btn" style="margin-left:auto">
                <div class="avatar avatar-xs" style="background:${color}">${initials}</div>
                ${authorName}
            </a>

            ${isLoggedIn() ? `
                <button class="action-btn" id="followAuthorBtn" onclick="toggleFollow()">
                    👤 Follow
                </button>
            ` : ''}
        </div>

    `;

    // Show comments section
    const commentsSection = document.getElementById('commentsSection');
    if (commentsSection) commentsSection.style.display = 'block';

    // Setup comment form
    setupCommentForm();

    // Check follow status
    if (isLoggedIn()) checkFollowStatus();
}

// =========================
// TOGGLE LIKE
// =========================
async function toggleLike() {
    if (!isLoggedIn()) {
        showToast('Login to like posts', 'error');
        return;
    }

    const likeBtn    = document.getElementById('likeBtn');
    const likesCount = document.getElementById('likesCount');
    likeBtn.disabled = true;

    try {
        const res  = await authFetch(`${API.LIKES}${blogData.id}/`, { method: 'POST' });
        const data = await res.json();

        if (res.ok) {
            isLiked              = data.message === 'Blog liked';
            likesCount.textContent = data.likes_count;
            likeBtn.className    = `action-btn ${isLiked ? 'liked' : ''}`;
            likeBtn.innerHTML    = `❤️ <span id="likesCount">${data.likes_count}</span> ${isLiked ? 'Liked' : 'Like'}`;
            showToast(isLiked ? 'Liked! ❤️' : 'Unliked');
        }
    } catch (e) {
        showToast('Failed to update like', 'error');
    } finally {
        likeBtn.disabled = false;
    }
}

// =========================
// TOGGLE BOOKMARK
// =========================
async function toggleBookmark() {
    if (!isLoggedIn()) {
        showToast('Login to bookmark posts', 'error');
        return;
    }

    const bookmarkBtn    = document.getElementById('bookmarkBtn');
    bookmarkBtn.disabled = true;

    try {
        const res  = await authFetch(`${API.BOOKMARKS}${blogData.id}/`, { method: 'POST' });
        const data = await res.json();

        if (res.ok) {
            isBookmarked          = data.is_bookmarked;
            bookmarkBtn.className = `action-btn ${isBookmarked ? 'bookmarked' : ''}`;
            bookmarkBtn.innerHTML = `🔖 ${isBookmarked ? 'Saved' : 'Save'}`;
            showToast(isBookmarked ? 'Bookmarked! 🔖' : 'Bookmark removed');
        }
    } catch (e) {
        showToast('Failed to update bookmark', 'error');
    } finally {
        bookmarkBtn.disabled = false;
    }
}

// =========================
// SHARE
// =========================
function sharePost() {
    if (navigator.share) {
        navigator.share({
            title: blogData.title,
            url:   window.location.href,
        });
    } else {
        navigator.clipboard.writeText(window.location.href);
        showToast('Link copied to clipboard!');
    }
}

// =========================
// FOLLOW STATUS
// =========================
async function checkFollowStatus() {
    try {
        const res  = await authFetch(`${API.FOLLOWS}${blogData.author}/status/`);
        const data = await res.json();
        const btn  = document.getElementById('followAuthorBtn');
        if (!btn) return;

        if (data.is_following) {
            btn.innerHTML = '✓ Following';
            btn.classList.add('active');
        }
    } catch (e) {}
}

async function toggleFollow() {
    const btn    = document.getElementById('followAuthorBtn');
    btn.disabled = true;

    try {
        const res  = await authFetch(`${API.FOLLOWS}${blogData.author}/`, { method: 'POST' });
        const data = await res.json();

        if (res.ok) {
            const following  = data.is_following;
            btn.innerHTML    = following ? '✓ Following' : '👤 Follow';
            btn.classList.toggle('active', following);
            showToast(following ? 'Following!' : 'Unfollowed');
        }
    } catch (e) {
        showToast('Failed', 'error');
    } finally {
        btn.disabled = false;
    }
}

// =========================
// SETUP COMMENT FORM
// =========================
function setupCommentForm() {
    const formWrap    = document.getElementById('commentFormWrap');
    const loginPrompt = document.getElementById('commentLoginPrompt');
    const submitBtn   = document.getElementById('commentSubmitBtn');
    const commentInput = document.getElementById('commentInput');

    if (isLoggedIn()) {
        formWrap.style.display    = 'block';
        loginPrompt.style.display = 'none';

        // Set avatar
        const user    = getUser();
        const avatar  = document.getElementById('commentAvatar');
        const name    = user?.full_name || user?.username || '';
        avatar.style.background = getAvatarColor(name);
        avatar.textContent      = getInitials(name);

        submitBtn.addEventListener('click', postComment);

        // Ctrl+Enter to submit
        commentInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.ctrlKey) postComment();
        });

    } else {
        formWrap.style.display    = 'none';
        loginPrompt.style.display = 'block';
    }
}

// =========================
// POST COMMENT
// =========================
async function postComment() {
    const commentInput = document.getElementById('commentInput');
    const submitBtn    = document.getElementById('commentSubmitBtn');
    const content      = commentInput.value.trim();

    if (!content) { showToast('Comment cannot be empty', 'error'); return; }

    submitBtn.disabled  = true;
    submitBtn.innerHTML = '<span class="btn-spinner"></span>';

    try {
        const body = { blog: blogData.id, content };
        if (replyingTo) body.parent = replyingTo;

        const res  = await authFetch(`${API.COMMENTS}${blogData.id}/`, {
            method: 'POST',
            body:   JSON.stringify(body),
        });

        if (res.ok) {
            commentInput.value = '';
            replyingTo         = null;
            showToast('Comment posted!');
            loadComments();
        } else {
            const data = await res.json();
            showToast(Object.values(data)[0] || 'Failed to post', 'error');
        }
    } catch (e) {
        showToast('Server error', 'error');
    } finally {
        submitBtn.disabled  = false;
        submitBtn.innerHTML = 'Post Comment';
    }
}

// =========================
// LOAD COMMENTS
// =========================
async function loadComments() {
    const commentsList  = document.getElementById('commentsList');
    const commentsCount = document.getElementById('commentsCount');

    commentsList.innerHTML = `
        <div class="loader-wrap" style="padding:2rem 0">
            <div class="spinner"></div>
        </div>
    `;

    try {
        const res  = await fetch(`${API.COMMENTS}${blogData.id}/`);
        const data = await res.json();
        const comments = data.results ?? data;

        const count = data.count ?? comments.length;
        if (commentsCount) commentsCount.textContent = `(${count})`;

        if (comments.length === 0) {
            commentsList.innerHTML = `
                <div class="empty-state" style="padding:2rem 0">
                    <div class="empty-icon">💬</div>
                    <p>No comments yet. Be the first!</p>
                </div>
            `;
            return;
        }

        commentsList.innerHTML = comments.map(c => commentCardHTML(c)).join('');

        // Bind reply buttons
        commentsList.querySelectorAll('.reply-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                replyingTo = parseInt(btn.dataset.id);
                const input = document.getElementById('commentInput');
                input.placeholder = `Replying to ${btn.dataset.name}…`;
                input.focus();
                showToast(`Replying to ${btn.dataset.name}`);
            });
        });

        // Bind delete buttons
        commentsList.querySelectorAll('.delete-comment-btn').forEach(btn => {
            btn.addEventListener('click', () => deleteComment(btn.dataset.id));
        });

    } catch (e) {
        commentsList.innerHTML = `<p class="text-muted">Could not load comments.</p>`;
    }
}

// =========================
// COMMENT CARD HTML
// =========================
function commentCardHTML(comment, isReply = false) {
    const user     = getUser();
    const name     = comment.user_full_name || comment.user_username || `User #${comment.user}`;
    const initials = getInitials(name);
    const color    = getAvatarColor(name);
    const isOwner  = user && user.id === comment.user;
    const cardClass = isReply ? 'reply-card' : 'comment-card';

    return `
        <div class="${cardClass}" id="comment-${comment.id}">
            <div class="comment-header">
                <div class="avatar avatar-sm" style="background:${color}">${initials}</div>
                <div class="comment-meta">
                    <div class="comment-user">${name}</div>
                    <div class="comment-time">
                        ${formatDate(comment.created_at)}
                        ${comment.is_edited ? '<span class="comment-edited">(edited)</span>' : ''}
                    </div>
                </div>
                ${isOwner ? `
                    <button class="btn btn-ghost btn-sm delete-comment-btn" data-id="${comment.id}">
                        🗑
                    </button>
                ` : ''}
            </div>
            <p class="comment-body">${comment.content}</p>
            ${!isReply && isLoggedIn() ? `
                <div style="margin-top:.5rem">
                    <button
                        class="btn btn-ghost btn-sm reply-btn"
                        data-id="${comment.id}"
                        data-name="${name}"
                    >
                        ↩ Reply
                    </button>
                </div>
            ` : ''}
            ${comment.replies?.length ? `
                <div class="replies">
                    ${comment.replies.map(r => commentCardHTML(r, true)).join('')}
                </div>
            ` : ''}
        </div>
    `;
}

// =========================
// DELETE COMMENT
// =========================
async function deleteComment(id) {
    if (!confirm('Delete this comment?')) return;

    try {
        const res = await authFetch(`${API.COMMENTS}${id}/edit/`, { method: 'DELETE' });
        if (res.ok) {
            document.getElementById(`comment-${id}`)?.remove();
            showToast('Comment deleted');
        } else {
            showToast('Could not delete comment', 'error');
        }
    } catch (e) {
        showToast('Error', 'error');
    }
}