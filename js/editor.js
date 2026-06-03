// Protect page
requireLogin();

// =========================
// STATE
// =========================
let selectedTags = [];
let autosaveTimer;

// =========================
// ELEMENTS
// =========================
const editorForm   = document.getElementById('editorForm');
const titleInput   = document.getElementById('title');
const excerptInput = document.getElementById('excerpt');
const contentInput = document.getElementById('content');
const charCount    = document.getElementById('charCount');
const autosave     = document.getElementById('autosave');
const publishBtn   = document.getElementById('publishBtn');
const saveDraftBtn = document.getElementById('saveDraftBtn');
const tagsInput    = document.getElementById('tagsInput');
const tagsWrap     = document.getElementById('tagsWrap');
const categorySel  = document.getElementById('category');
const statusSel    = document.getElementById('status');

// Inline create elements — category
const categoryCreateWrap = document.getElementById('categoryCreateWrap');
const newCategoryInput   = document.getElementById('newCategoryInput');
const saveCategoryBtn    = document.getElementById('saveCategoryBtn');
const cancelCategoryBtn  = document.getElementById('cancelCategoryBtn');

// Inline create elements — tag
const tagCreateWrap = document.getElementById('tagCreateWrap');
const newTagInput   = document.getElementById('newTagInput');
const saveTagBtn    = document.getElementById('saveTagBtn');
const cancelTagBtn  = document.getElementById('cancelTagBtn');

// =========================
// INIT
// =========================
document.addEventListener('DOMContentLoaded', () => {
    loadCategories();
    loadTags();
    restoreDraft();
});

// =========================
// LOAD CATEGORIES
// =========================
async function loadCategories() {
    try {
        const res  = await fetch(API.CATEGORIES);
        const data = await res.json();
        const cats = data.results ?? data;
        cats.forEach(cat => addCategoryOption(cat));

        // Add create option at bottom
        const createOpt       = document.createElement('option');
        createOpt.value       = '__create__';
        createOpt.textContent = '+ Create new category…';
        categorySel.appendChild(createOpt);

    } catch (e) {}
}

function addCategoryOption(cat) {
    if (categorySel.querySelector(`option[value="${cat.id}"]`)) return;
    const opt       = document.createElement('option');
    opt.value       = cat.id;
    opt.textContent = cat.name;
    const createOpt = categorySel.querySelector('option[value="__create__"]');
    createOpt
        ? categorySel.insertBefore(opt, createOpt)
        : categorySel.appendChild(opt);
}

// =========================
// CATEGORY DROPDOWN HANDLER
// =========================
categorySel?.addEventListener('change', () => {
    if (categorySel.value === '__create__') {
        // Show inline create
        categoryCreateWrap.style.display = 'block';
        newCategoryInput.focus();
        categorySel.value = '';
    }
});

// Save new category
saveCategoryBtn?.addEventListener('click', async () => {
    const name = newCategoryInput.value.trim();
    if (!name) {
        showToast('Please enter a category name', 'error');
        newCategoryInput.focus();
        return;
    }

    saveCategoryBtn.disabled  = true;
    saveCategoryBtn.innerHTML = '<span class="btn-spinner"></span>';

    try {
        const res  = await authFetch(API.CATEGORIES_CREATE, {
            method: 'POST',
            body:   JSON.stringify({ name }),
        });
        const data = await res.json();

        if (res.ok) {
            addCategoryOption(data);
            categorySel.value        = data.id;
            newCategoryInput.value   = '';
            categoryCreateWrap.style.display = 'none';
            showToast(`Category "${data.name}" created!`);
        } else {
            showToast(data.detail || 'Failed to create category', 'error');
        }
    } catch (e) {
        showToast('Server error', 'error');
    } finally {
        saveCategoryBtn.disabled  = false;
        saveCategoryBtn.innerHTML = 'Save';
    }
});

// Cancel create category
cancelCategoryBtn?.addEventListener('click', () => {
    newCategoryInput.value           = '';
    categoryCreateWrap.style.display = 'none';
    categorySel.value                = '';
});

// Enter key on category input
newCategoryInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveCategoryBtn.click(); }
    if (e.key === 'Escape') cancelCategoryBtn.click();
});

// =========================
// LOAD TAGS
// =========================
async function loadTags() {
    try {
        const res  = await fetch(API.TAGS);
        const data = await res.json();
        const tags = data.results ?? data;
        tags.forEach(tag => addTagOption(tag));

        // Add create option at bottom
        const createOpt       = document.createElement('option');
        createOpt.value       = '__create__';
        createOpt.textContent = '+ Create new tag…';
        tagsInput.appendChild(createOpt);

    } catch (e) {}
}

function addTagOption(tag) {
    if (tagsInput.querySelector(`option[value="${tag.id}"]`)) return;
    const opt        = document.createElement('option');
    opt.value        = tag.id;
    opt.textContent  = `#${tag.name}`;
    opt.dataset.name = tag.name;
    const createOpt  = tagsInput.querySelector('option[value="__create__"]');
    createOpt
        ? tagsInput.insertBefore(opt, createOpt)
        : tagsInput.appendChild(opt);
}

// =========================
// TAG DROPDOWN HANDLER
// =========================
tagsInput?.addEventListener('change', () => {
    const id = tagsInput.value;

    if (id === '__create__') {
        // Show inline create
        tagCreateWrap.style.display = 'block';
        newTagInput.focus();
        tagsInput.value = '';
        return;
    }

    if (!id) return;

    const name = tagsInput.options[tagsInput.selectedIndex]?.dataset.name;
    if (selectedTags.find(t => t.id === id)) {
        showToast(`Tag "#${name}" already added`, 'info');
        tagsInput.value = '';
        return;
    }

    addSelectedTag({ id, name });
    tagsInput.value = '';
});

// Save new tag
saveTagBtn?.addEventListener('click', async () => {
    const name = newTagInput.value.trim().toLowerCase();
    if (!name) {
        showToast('Please enter a tag name', 'error');
        newTagInput.focus();
        return;
    }

    saveTagBtn.disabled  = true;
    saveTagBtn.innerHTML = '<span class="btn-spinner"></span>';

    try {
        const res  = await authFetch(API.TAGS_CREATE, {
            method: 'POST',
            body:   JSON.stringify({ name }),
        });
        const data = await res.json();

        if (res.ok) {
            addTagOption(data);
            addSelectedTag({ id: String(data.id), name: data.name });
            newTagInput.value          = '';
            tagCreateWrap.style.display = 'none';
            showToast(`Tag "#${data.name}" created!`);
        } else {
            showToast(data.detail || 'Failed to create tag', 'error');
        }
    } catch (e) {
        showToast('Server error', 'error');
    } finally {
        saveTagBtn.disabled  = false;
        saveTagBtn.innerHTML = 'Save';
    }
});

// Cancel create tag
cancelTagBtn?.addEventListener('click', () => {
    newTagInput.value           = '';
    tagCreateWrap.style.display = 'none';
    tagsInput.value             = '';
});

// Enter key on tag input
newTagInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveTagBtn.click(); }
    if (e.key === 'Escape') cancelTagBtn.click();
});

// =========================
// ADD SELECTED TAG
// =========================
function addSelectedTag(tag) {
    selectedTags.push(tag);
    renderTags();
}

// =========================
// RENDER TAGS
// =========================
function renderTags() {
    tagsWrap.innerHTML = selectedTags.map(tag => `
        <span class="badge badge-accent"
              style="display:inline-flex; align-items:center; gap:.35rem; padding:.3rem .7rem">
            #${tag.name}
            <button
                type="button"
                onclick="removeTag('${tag.id}')"
                style="font-size:1rem; opacity:.7; line-height:1"
            >×</button>
        </span>
    `).join('');
}

function removeTag(id) {
    selectedTags = selectedTags.filter(t => t.id !== id);
    renderTags();
}

// =========================
// CHAR COUNT
// =========================
contentInput?.addEventListener('input', () => {
    const n = contentInput.value.length;
    charCount.textContent = `${n.toLocaleString()} characters`;
    triggerAutosave();
});

titleInput?.addEventListener('input',   triggerAutosave);
excerptInput?.addEventListener('input', triggerAutosave);

// =========================
// AUTOSAVE
// =========================
function triggerAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
        const draft = {
            title:    titleInput.value,
            excerpt:  excerptInput.value,
            content:  contentInput.value,
            category: categorySel.value,
            status:   statusSel.value,
            tags:     selectedTags,
        };
        localStorage.setItem('blogDraft', JSON.stringify(draft));
        autosave.classList.add('show');
        setTimeout(() => autosave.classList.remove('show'), 2000);
    }, 1500);
}

function restoreDraft() {
    try {
        const draft = JSON.parse(localStorage.getItem('blogDraft') || '{}');
        if (!draft.title) return;

        titleInput.value   = draft.title   || '';
        excerptInput.value = draft.excerpt  || '';
        contentInput.value = draft.content  || '';
        statusSel.value    = draft.status   || 'published';
        selectedTags       = draft.tags     || [];
        renderTags();

        if (draft.category) {
            setTimeout(() => { categorySel.value = draft.category; }, 500);
        }

        charCount.textContent = `${(draft.content || '').length.toLocaleString()} characters`;
        showToast('Draft restored', 'info');
    } catch (e) {}
}

// =========================
// SAVE DRAFT BUTTON
// =========================
saveDraftBtn?.addEventListener('click', async () => {
    statusSel.value = 'draft';
    await submitBlog();
});

// =========================
// SUBMIT
// =========================
editorForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await submitBlog();
});

async function submitBlog() {
    const title    = titleInput.value.trim();
    const content  = contentInput.value.trim();
    const excerpt  = excerptInput.value.trim();
    const status   = statusSel.value;
    const category = categorySel.value;

    if (!title) {
        showToast('Title is required', 'error');
        titleInput.focus();
        return;
    }
    if (title.length < 5) {
        showToast('Title must be at least 5 characters', 'error');
        return;
    }
    if (!content) {
        showToast('Content is required', 'error');
        contentInput.focus();
        return;
    }
    if (content.length < 20) {
        showToast('Content must be at least 20 characters', 'error');
        return;
    }

    publishBtn.disabled   = true;
    saveDraftBtn.disabled = true;
    publishBtn.innerHTML  = '<span class="btn-spinner"></span> Publishing…';

    try {
        const payload = {
            title,
            content,
            status,
            excerpt:  excerpt  || '',
            category: category && category !== '__create__' ? category : null,
            tags:     selectedTags.map(t => parseInt(t.id)),
        };

        const res  = await authFetch(API.BLOGS, {
            method: 'POST',
            body:   JSON.stringify(payload),
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.removeItem('blogDraft');
            showToast(status === 'published' ? 'Published! 🚀' : 'Saved as draft');
            setTimeout(() => {
                window.location.href = `./blog.html?slug=${data.slug}`;
            }, 900);
        } else {
            const firstKey = Object.keys(data)[0];
            const msg      = Array.isArray(data[firstKey])
                ? data[firstKey][0]
                : data[firstKey];
            showToast(msg || 'Failed to publish', 'error');
        }

    } catch (err) {
        showToast('Server error — check console', 'error');
        console.error(err);
    } finally {
        publishBtn.disabled   = false;
        saveDraftBtn.disabled = false;
        publishBtn.innerHTML  = '🚀 Publish';
    }
}