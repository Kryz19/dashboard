/**
 * Personal Link Dashboard
 * Core Logic
 */

// --- State Management ---
const Storage = {
    KEYS: {
        DATA: 'dashboard_data'
    },

    // Default initial state
    getDefaultState() {
        return [
            {
                id: 'cat-' + Date.now(),
                name: 'Favorites',
                links: []
            }
        ];
    },

    load() {
        const data = localStorage.getItem(this.KEYS.DATA);
        if (!data) return this.getDefaultState();
        try {
            return JSON.parse(data);
        } catch (e) {
            console.error('Failed to parse dashboard data', e);
            return this.getDefaultState();
        }
    },

    save(data) {
        localStorage.setItem(this.KEYS.DATA, JSON.stringify(data));
    }
};

// --- App Logic ---
class DashboardApp {
    constructor() {
        this.categories = Storage.load();

        // Cache DOM elements
        this.boardEl = document.getElementById('board');
        this.categoryTemplate = document.getElementById('categoryTemplate');
        this.linkTemplate = document.getElementById('linkTemplate');

        // Modals
        this.modalOverlay = document.getElementById('modalOverlay');
        this.categoryModal = document.getElementById('categoryModal');
        this.linkModal = document.getElementById('linkModal');

        // Forms
        this.categoryForm = document.getElementById('categoryForm');
        this.linkForm = document.getElementById('linkForm');

        // Buttons
        this.addCategoryBtn = document.getElementById('addCategoryBtn');
        this.addLinkBtn = document.getElementById('addLinkBtn');

        // Drag state
        this.draggedElement = null;
        this.draggedType = null;

        this.bindEvents();
        this.render();
    }

    bindEvents() {
        // Modal toggles
        this.addCategoryBtn.addEventListener('click', () => this.openModal('categoryModal'));
        this.addLinkBtn.addEventListener('click', () => this.openLinkModal());

        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modalId = e.target.closest('button').dataset.modal;
                this.closeModal(modalId);
            });
        });

        this.modalOverlay.addEventListener('click', () => {
            document.querySelectorAll('.modal.active').forEach(m => this.closeModal(m.id));
        });

        // Form submissions
        this.categoryForm.addEventListener('submit', (e) => this.handleCategorySubmit(e));
        this.linkForm.addEventListener('submit', (e) => this.handleLinkSubmit(e));

        // Drag and drop events
        this.boardEl.addEventListener('mousedown', (e) => this.handleDragMouseDown(e));
        this.boardEl.addEventListener('dragstart', (e) => this.handleDragStart(e));
        this.boardEl.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.boardEl.addEventListener('dragend', (e) => this.handleDragEnd(e));
        this.boardEl.addEventListener('drop', (e) => e.preventDefault());

        // Escape key to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.querySelectorAll('.modal.active').forEach(m => this.closeModal(m.id));
            }
        });
    }

    // --- Modal Logic ---
    openModal(modalId) {
        this.modalOverlay.classList.add('active');
        document.getElementById(modalId).classList.add('active');

        // Focus first input
        const firstInput = document.getElementById(modalId).querySelector('input');
        if (firstInput) setTimeout(() => firstInput.focus(), 100);
    }

    closeModal(modalId) {
        this.modalOverlay.classList.remove('active');
        document.getElementById(modalId).classList.remove('active');

        // Reset forms
        if (modalId === 'categoryModal') this.categoryForm.reset();
        if (modalId === 'linkModal') {
            this.linkForm.reset();
            document.getElementById('linkId').value = '';
            document.getElementById('linkModalTitle').textContent = 'Add Link';
        }
    }

    openLinkModal(linkData = null, categoryId = null) {
        // Populate categories dropdown
        const select = document.getElementById('linkCategory');
        select.innerHTML = '';

        if (this.categories.length === 0) {
            alert("Please create a category first!");
            return;
        }

        this.categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            option.textContent = cat.name;
            select.appendChild(option);
        });

        // If editing
        if (linkData) {
            document.getElementById('linkModalTitle').textContent = 'Edit Link';
            document.getElementById('linkId').value = linkData.id;
            document.getElementById('linkName').value = linkData.name;
            document.getElementById('linkUrl').value = linkData.url;
            select.value = categoryId;
        } else {
            document.getElementById('linkModalTitle').textContent = 'Add Link';
        }

        this.openModal('linkModal');
    }

    // --- Drag and Drop Handlers ---
    handleDragMouseDown(e) {
        const handle = e.target.closest('.drag-handle');
        if (handle) {
            const draggableParent = handle.closest('.category, .link-card');
            if (draggableParent) draggableParent.setAttribute('draggable', 'true');
        }
    }

    handleDragStart(e) {
        const target = e.target.closest('.category, .link-card');
        if (!target || target.getAttribute('draggable') !== 'true') return;

        this.draggedElement = target;
        this.draggedType = target.dataset.type;

        setTimeout(() => target.classList.add('dragging'), 0);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', target.dataset.id);
    }

    handleDragOver(e) {
        e.preventDefault();
        if (!this.draggedElement) return;

        if (this.draggedType === 'link') {
            const targetCategory = e.target.closest('.category');
            if (targetCategory) {
                const linksGrid = targetCategory.querySelector('.links-grid');
                // Remove empty state if present
                const emptyState = linksGrid.querySelector('.empty-state-link');
                if (emptyState) emptyState.remove();

                const afterElement = this.getDragAfterElement(linksGrid, e.clientY, '.link-card');
                if (afterElement == null) {
                    linksGrid.appendChild(this.draggedElement);
                } else {
                    linksGrid.insertBefore(this.draggedElement, afterElement);
                }
            }
        } else if (this.draggedType === 'category') {
            if (e.target.closest('.board, .category')) {
                const afterElement = this.getGridDragAfterElement(this.boardEl, e.clientX, e.clientY, '.category');
                if (afterElement == null) {
                    this.boardEl.appendChild(this.draggedElement);
                } else {
                    this.boardEl.insertBefore(this.draggedElement, afterElement);
                }
            }
        }
    }

    handleDragEnd(e) {
        if (!this.draggedElement) return;

        this.draggedElement.classList.remove('dragging');
        this.draggedElement.removeAttribute('draggable');
        this.draggedElement = null;
        this.draggedType = null;

        this.reconstructDataFromDOM();
        this.saveAndRender();
    }

    getDragAfterElement(container, y, selector) {
        const draggableElements = [...container.querySelectorAll(`${selector}:not(.dragging)`)];
        return draggableElements.find(child => {
            const box = child.getBoundingClientRect();
            return y < box.top + box.height / 2;
        });
    }

    getGridDragAfterElement(container, x, y, selector) {
        const draggableElements = [...container.querySelectorAll(`${selector}:not(.dragging)`)];
        return draggableElements.find(child => {
            const box = child.getBoundingClientRect();
            return (y < box.top) || (y >= box.top && y <= box.bottom && x < box.left + box.width / 2);
        });
    }

    reconstructDataFromDOM() {
        const newCategories = [];
        const categoryNodes = this.boardEl.querySelectorAll('.category');

        categoryNodes.forEach(catNode => {
            const catId = catNode.dataset.id;
            const originalCat = this.categories.find(c => c.id === catId);
            if (!originalCat) return;

            const newCat = {
                id: originalCat.id,
                name: originalCat.name,
                links: []
            };

            const linkNodes = catNode.querySelectorAll('.link-card');
            linkNodes.forEach(linkNode => {
                const linkId = linkNode.dataset.id;
                // find link data
                let foundLink = null;
                for (const c of this.categories) {
                    const l = c.links.find(x => x.id === linkId);
                    if (l) {
                        foundLink = l;
                        break;
                    }
                }
                if (foundLink) {
                    newCat.links.push(foundLink);
                }
            });
            newCategories.push(newCat);
        });

        this.categories = newCategories;
    }

    // --- Data Handlers ---
    handleCategorySubmit(e) {
        e.preventDefault();
        const nameInput = document.getElementById('categoryName');
        const name = nameInput.value.trim();

        if (name) {
            this.categories.push({
                id: 'cat-' + Date.now(),
                name: name,
                links: []
            });
            this.saveAndRender();
            this.closeModal('categoryModal');
        }
    }

    handleLinkSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('linkId').value;
        const name = document.getElementById('linkName').value.trim();
        let url = document.getElementById('linkUrl').value.trim();
        const categoryId = document.getElementById('linkCategory').value;

        // Ensure URL has protocol
        if (url && !/^https?:\/\//i.test(url)) {
            url = 'https://' + url;
        }

        if (id) {
            // Edit existing
            this.categories.forEach(cat => {
                // Remove from current
                cat.links = cat.links.filter(l => l.id !== id);
                // Add to new
                if (cat.id === categoryId) {
                    cat.links.push({ id, name, url });
                }
            });
        } else {
            // Add new
            const newLink = { id: 'link-' + Date.now(), name, url };
            const cat = this.categories.find(c => c.id === categoryId);
            if (cat) cat.links.push(newLink);
        }

        this.saveAndRender();
        this.closeModal('linkModal');
    }

    deleteCategory(categoryId) {
        if (confirm('Are you sure you want to delete this category and all its links?')) {
            this.categories = this.categories.filter(c => c.id !== categoryId);
            this.saveAndRender();
        }
    }

    deleteLink(categoryId, linkId) {
        if (confirm('Delete this link?')) {
            const cat = this.categories.find(c => c.id === categoryId);
            if (cat) {
                cat.links = cat.links.filter(l => l.id !== linkId);
                this.saveAndRender();
            }
        }
    }

    saveAndRender() {
        Storage.save(this.categories);
        this.render();
    }

    // --- Rendering ---
    getFaviconUrl(url) {
        try {
            const urlObj = new URL(url);
            return `https://www.google.com/s2/favicons?domain=${urlObj.hostname}&sz=64`;
        } catch {
            return '';
        }
    }

    getFallbackIcon(name) {
        return name ? name.charAt(0).toUpperCase() : '?';
    }

    getHostname(urlString) {
        try {
            return new URL(urlString).hostname.replace(/^www\./, '');
        } catch {
            return urlString;
        }
    }

    render() {
        this.boardEl.innerHTML = '';

        if (this.categories.length === 0) {
            this.boardEl.innerHTML = `
                <div class="empty-state">
                    <p>Get started by creating your first category.</p>
                    <button class="btn btn-primary" onclick="app.openModal('categoryModal')">New Category</button>
                </div>
            `;
            return;
        }

        this.categories.forEach(cat => {
            const catNode = this.categoryTemplate.content.cloneNode(true);
            const catDiv = catNode.querySelector('.category');
            catDiv.dataset.id = cat.id;

            catNode.querySelector('.category-title').textContent = cat.name;

            // Setup Delete Category
            catNode.querySelector('.delete-category').addEventListener('click', () => this.deleteCategory(cat.id));

            const linksGrid = catNode.querySelector('.links-grid');

            if (cat.links.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'empty-state-link';
                empty.style.color = 'var(--text-secondary)';
                empty.style.fontSize = '0.875rem';
                empty.style.padding = 'var(--spacing-sm) 0';
                empty.textContent = 'No links yet.';
                linksGrid.appendChild(empty);
            } else {
                cat.links.forEach(link => {
                    const linkNode = this.linkTemplate.content.cloneNode(true);
                    const linkCard = linkNode.querySelector('.link-card');
                    linkCard.dataset.id = link.id;

                    linkCard.href = link.url;
                    linkNode.querySelector('.link-name').textContent = link.name;
                    linkNode.querySelector('.link-url-display').textContent = this.getHostname(link.url);

                    const favicon = linkNode.querySelector('.favicon');
                    const fallback = linkNode.querySelector('.fallback-icon');

                    favicon.src = this.getFaviconUrl(link.url);
                    fallback.textContent = this.getFallbackIcon(link.name);

                    // Actions
                    const editBtn = linkNode.querySelector('.edit-link');
                    const deleteBtn = linkNode.querySelector('.delete-link');

                    editBtn.addEventListener('click', (e) => {
                        e.preventDefault(); // prevent navigation
                        this.openLinkModal(link, cat.id);
                    });

                    deleteBtn.addEventListener('click', (e) => {
                        e.preventDefault(); // prevent navigation
                        this.deleteLink(cat.id, link.id);
                    });

                    linksGrid.appendChild(linkNode);
                });
            }

            this.boardEl.appendChild(catNode);
        });
    }
}

// Initialize App
const app = new DashboardApp();
