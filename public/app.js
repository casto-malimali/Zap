/**
 * Zap Blog - Frontend SPA Architecture
 * Author: Antigravity Dev
 */

document.addEventListener('DOMContentLoaded', () => {
  // Global App State
  const state = {
    currentView: 'feed',
    posts: [],
    categories: [],
    activeCategory: 'All',
    searchQuery: '',
    postToDelete: null
  };

  // API Client Definitions
  const API = {
    async getPosts(params = {}) {
      const query = new URLSearchParams(params).toString();
      const response = await fetch(`/api/posts?${query}`);
      if (!response.ok) throw new Error('Failed to fetch posts');
      return response.json();
    },

    async getPost(id) {
      const response = await fetch(`/api/posts/${id}`);
      if (!response.ok) throw new Error('Post not found');
      return response.json();
    },

    async createPost(postData) {
      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postData)
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to create post');
      }
      return response.json();
    },

    async updatePost(id, postData) {
      const response = await fetch(`/api/posts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postData)
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to update post');
      }
      return response.json();
    },

    async deletePost(id) {
      const response = await fetch(`/api/posts/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok) throw new Error('Failed to delete post');
      return response.json();
    }
  };

  // Custom Markdown Parser
  function parseMarkdown(md) {
    if (!md) return '';
    let html = md;

    // Escape HTML to prevent XSS (allowing basic tags we inject ourselves)
    html = html
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // 1. Code blocks: ```language ... ```
    html = html.replace(/```(?:[a-zA-Z0-9]+)?\n([\s\S]*?)\n```/g, (match, codeContent) => {
      return `<pre><code>${codeContent}</code></pre>`;
    });

    // 2. Inline code: `code`
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // 3. Headers: ### Title, ## Title, # Title
    html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');

    // 4. Blockquotes: > quote
    html = html.replace(/^&gt; (.*?)$/gm, '<blockquote>$1</blockquote>');

    // 5. Bullet Lists: - item or * item
    html = html.replace(/^\s*[-*]\s+(.*?)$/gm, '<li>$1</li>');
    // Wrap lists in <ul>
    html = html.replace(/(<li>[\s\S]*?<\/li>)/g, (match) => {
      // Basic wrapping grouping adjacent list items (approximate)
      return `<ul>${match}</ul>`;
    });
    // Clean up consecutive <ul> tags
    html = html.replace(/<\/ul>\s*<ul>/g, '');

    // 6. Bold: **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // 7. Italics: *text* or _text_
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/_([^_]+)_/g, '<em>$1</em>');

    // 8. Paragraphs: split by double newlines, wrap in <p>, ignore headings/lists/pre/blockquotes
    const lines = html.split(/\n\n+/);
    html = lines.map(line => {
      line = line.trim();
      if (!line) return '';
      // Check if it's already a block element
      if (line.startsWith('<h') || line.startsWith('<pre') || line.startsWith('<ul') || line.startsWith('<block') || line.startsWith('<ol')) {
        return line;
      }
      return `<p>${line.replace(/\n/g, '<br>')}</p>`;
    }).join('\n');

    return html;
  }

  // DOM Elements
  const DOM = {
    views: {
      feed: document.getElementById('view-feed'),
      postDetail: document.getElementById('view-post-detail'),
      editor: document.getElementById('view-editor'),
      admin: document.getElementById('view-admin')
    },
    navLinks: {
      home: document.getElementById('nav-home'),
      admin: document.getElementById('nav-admin')
    },
    mobileNavToggle: document.querySelector('.mobile-nav-toggle'),
    mobileNavDrawer: document.querySelector('.mobile-nav-drawer'),
    drawerOverlay: document.querySelector('.drawer-overlay'),
    drawerClose: document.querySelector('.drawer-close'),
    drawerLinks: document.querySelectorAll('.drawer-link, .drawer-btn'),
    
    // Feed DOM
    featuredHero: document.getElementById('featured-hero-container'),
    postsGrid: document.getElementById('posts-grid'),
    searchInput: document.getElementById('search-input'),
    searchClearBtn: document.getElementById('search-clear-btn'),
    categoryFilters: document.getElementById('category-filters-container'),
    postsCountBadge: document.getElementById('posts-count-badge'),

    // Post Detail DOM
    detailCoverImage: document.getElementById('detail-cover-image'),
    detailCategory: document.getElementById('detail-category'),
    detailDate: document.getElementById('detail-date'),
    detailReadTime: document.getElementById('detail-read-time'),
    detailTitle: document.getElementById('detail-title'),
    detailAuthor: document.getElementById('detail-author'),
    detailContent: document.getElementById('detail-content'),
    detailTags: document.getElementById('detail-tags-container'),
    editPostBtn: document.getElementById('edit-post-btn'),
    deletePostBtn: document.getElementById('delete-post-btn'),

    // Editor DOM
    editorForm: document.getElementById('editor-form'),
    editorViewTitle: document.getElementById('editor-view-title'),
    formPostId: document.getElementById('form-post-id'),
    formTitle: document.getElementById('form-title'),
    formCategory: document.getElementById('form-category'),
    formSummary: document.getElementById('form-summary'),
    formAuthor: document.getElementById('form-author'),
    formCover: document.getElementById('form-cover'),
    formTags: document.getElementById('form-tags'),
    formContent: document.getElementById('form-content'),
    btnTabWrite: document.getElementById('btn-tab-write'),
    btnTabPreview: document.getElementById('btn-tab-preview'),
    editorPreviewPane: document.getElementById('editor-preview-pane'),
    btnEditorCancel: document.getElementById('btn-editor-cancel'),
    btnEditorSubmit: document.getElementById('btn-editor-submit'),

    // Admin Dashboard DOM
    statsTotalPosts: document.getElementById('stats-total-posts'),
    statsTotalCategories: document.getElementById('stats-total-categories'),
    statsTotalAuthors: document.getElementById('stats-total-authors'),
    adminPostsTableBody: document.getElementById('admin-posts-table-body'),

    // Modal DOM
    deleteModal: document.getElementById('delete-modal'),
    deleteModalTitle: document.getElementById('delete-modal-post-title'),
    deleteModalCancel: document.getElementById('delete-modal-cancel'),
    deleteModalConfirm: document.getElementById('delete-modal-confirm'),
    deleteModalClose: document.querySelector('.modal-close-btn'),

    // Toast Container
    toastContainer: document.getElementById('toast-container')
  };

  // Toast System
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast glass-panel toast-${type}`;
    
    let iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-xmark';
    if (type === 'info') iconClass = 'fa-circle-info';

    toast.innerHTML = `
      <i class="fa-solid ${iconClass} toast-icon"></i>
      <span class="toast-message">${message}</span>
    `;

    DOM.toastContainer.appendChild(toast);

    // Auto remove toast
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100px)';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // View Switcher Router
  function navigateTo(viewName, params = {}) {
    state.currentView = viewName;
    
    // Hide all views
    Object.values(DOM.views).forEach(view => {
      view.style.display = 'none';
    });

    // Reset navbar highlights
    Object.values(DOM.navLinks).forEach(link => {
      link.classList.remove('active');
    });

    // Show appropriate view and handle loading
    switch(viewName) {
      case 'feed':
        DOM.views.feed.style.display = 'block';
        DOM.navLinks.home.classList.add('active');
        loadFeed();
        break;
      case 'postDetail':
        DOM.views.postDetail.style.display = 'block';
        loadPostDetail(params.id);
        break;
      case 'editor':
        DOM.views.editor.style.display = 'block';
        initEditor(params.id);
        break;
      case 'admin':
        DOM.views.admin.style.display = 'block';
        DOM.navLinks.admin.classList.add('active');
        loadAdminDashboard();
        break;
    }

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // SPA Hash Routing Resolver
  function handleRoute() {
    const hash = window.location.hash || '#/';
    
    // Route matching
    if (hash === '#/' || hash === '') {
      navigateTo('feed');
    } else if (hash.startsWith('#/post/')) {
      const id = hash.split('#/post/')[1];
      navigateTo('postDetail', { id });
    } else if (hash === '#/new') {
      navigateTo('editor');
    } else if (hash.startsWith('#/edit/')) {
      const id = hash.split('#/edit/')[1];
      navigateTo('editor', { id });
    } else if (hash === '#/admin') {
      navigateTo('admin');
    } else {
      // Fallback
      window.location.hash = '#/';
    }
  }

  window.addEventListener('hashchange', handleRoute);

  // Mobile navigation drawers
  function toggleMobileNav() {
    DOM.mobileNavDrawer.classList.toggle('open');
    DOM.drawerOverlay.classList.toggle('open');
  }

  DOM.mobileNavToggle.addEventListener('click', toggleMobileNav);
  DOM.drawerClose.addEventListener('click', toggleMobileNav);
  DOM.drawerOverlay.addEventListener('click', toggleMobileNav);
  DOM.drawerLinks.forEach(link => {
    link.addEventListener('click', () => {
      DOM.mobileNavDrawer.classList.remove('open');
      DOM.drawerOverlay.classList.remove('open');
    });
  });

  // ==========================================================================
  // VIEW LOADERS: FEED (HOME)
  // ==========================================================================
  async function loadFeed() {
    DOM.postsGrid.innerHTML = '<div class="spinner"></div>';
    DOM.featuredHero.innerHTML = '';
    
    try {
      const filters = {};
      if (state.activeCategory !== 'All') {
        filters.category = state.activeCategory;
      }
      if (state.searchQuery) {
        filters.search = state.searchQuery;
      }

      state.posts = await API.getPosts(filters);
      
      // Update badge count
      DOM.postsCountBadge.textContent = `${state.posts.length} Article${state.posts.length === 1 ? '' : 's'}`;

      if (state.posts.length === 0) {
        DOM.postsGrid.innerHTML = `
          <div class="empty-state">
            <i class="fa-regular fa-folder-open empty-icon"></i>
            <h3>No articles found</h3>
            <p>We couldn't find any blog posts matching your search query or selected category. Try adjusting your filters.</p>
          </div>
        `;
        return;
      }

      // Generate Categories list for filters
      const allPosts = await API.getPosts(); // get unfiltered to see all possible categories
      const categoriesSet = new Set(allPosts.map(p => p.category).filter(Boolean));
      state.categories = ['All', ...Array.from(categoriesSet)];
      renderCategoryFilters();

      // Separate featured post (only if not searching or filtering, to keep default layout gorgeous)
      const isFiltered = state.activeCategory !== 'All' || state.searchQuery !== '';
      let displayPosts = [...state.posts];
      
      if (!isFiltered && displayPosts.length > 0) {
        const featuredPost = displayPosts.shift(); // remove first post to be hero banner
        renderFeaturedHero(featuredPost);
      }

      renderPostsGrid(displayPosts);

    } catch (err) {
      console.error(err);
      DOM.postsGrid.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-triangle-exclamation empty-icon" style="color: var(--danger);"></i>
          <h3>Database load failed</h3>
          <p>Failed to read records from server. Please verify your node backend is online.</p>
        </div>
      `;
      showToast('Error loading blog posts', 'error');
    }
  }

  function renderFeaturedHero(post) {
    DOM.featuredHero.innerHTML = `
      <div class="hero-banner glass-panel">
        <div class="hero-content">
          <div class="featured-label"><i class="fa-solid fa-star"></i> Featured Post</div>
          <h2 class="hero-title">${post.title}</h2>
          <p class="hero-summary">${post.summary}</p>
          <div class="hero-meta">
            <span class="meta-item"><i class="fa-solid fa-calendar"></i> ${post.date}</span>
            <span class="meta-item"><i class="fa-solid fa-clock"></i> ${post.readTime}</span>
            <span class="meta-item"><i class="fa-solid fa-user"></i> ${post.author}</span>
          </div>
          <a href="#/post/${post.id}" class="btn btn-primary">Read Full Article</a>
        </div>
        <div class="hero-image-side">
          <img src="${post.coverImage}" alt="${post.title}" class="hero-image" onerror="this.src='https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=800'">
          <div class="hero-image-overlay"></div>
        </div>
      </div>
    `;
  }

  function renderPostsGrid(posts) {
    if (posts.length === 0) {
      DOM.postsGrid.innerHTML = `
        <div class="empty-state" style="padding: 30px 0;">
          <p>No additional articles are currently published in this category.</p>
        </div>
      `;
      return;
    }

    DOM.postsGrid.innerHTML = posts.map(post => {
      // Get author first initial for default avatar
      const initial = post.author ? post.author.charAt(0).toUpperCase() : 'A';
      return `
        <article class="post-card glass-panel" onclick="window.location.hash = '#/post/${post.id}'">
          <div class="card-img-wrapper">
            <img src="${post.coverImage}" alt="${post.title}" class="card-img" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=800'">
            <span class="card-tag">${post.category}</span>
          </div>
          <div class="card-body">
            <div class="card-date-row">
              <span><i class="fa-regular fa-calendar"></i> ${post.date}</span>
              <span><i class="fa-regular fa-clock"></i> ${post.readTime}</span>
            </div>
            <h3 class="card-title">${post.title}</h3>
            <p class="card-summary">${post.summary}</p>
            <div class="card-footer">
              <div class="card-author-avatar">${initial}</div>
              <span class="card-author-name">${post.author}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderCategoryFilters() {
    DOM.categoryFilters.innerHTML = state.categories.map(cat => {
      const isActive = cat === state.activeCategory ? 'active' : '';
      return `
        <button class="filter-btn ${isActive}" data-category="${cat}">${cat}</button>
      `;
    }).join('');

    // Attach click listeners to filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        state.activeCategory = e.target.getAttribute('data-category');
        
        // UI class swap instantly for responsiveness
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        loadFeed();
      });
    });
  }

  // Search handling with input debouncing
  let searchTimeout;
  DOM.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    
    // Toggle search clear button
    DOM.searchClearBtn.style.display = state.searchQuery ? 'block' : 'none';

    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      loadFeed();
    }, 300);
  });

  DOM.searchClearBtn.addEventListener('click', () => {
    DOM.searchInput.value = '';
    state.searchQuery = '';
    DOM.searchClearBtn.style.display = 'none';
    loadFeed();
  });


  // ==========================================================================
  // VIEW LOADERS: POST DETAIL
  // ==========================================================================
  async function loadPostDetail(id) {
    DOM.detailTitle.textContent = 'Loading publication...';
    DOM.detailContent.innerHTML = '<div class="spinner"></div>';
    DOM.detailTags.innerHTML = '';
    
    try {
      const post = await API.getPost(id);
      
      DOM.detailCoverImage.src = post.coverImage;
      DOM.detailCoverImage.alt = post.title;
      DOM.detailCategory.textContent = post.category;
      DOM.detailDate.textContent = post.date;
      DOM.detailReadTime.textContent = post.readTime;
      DOM.detailTitle.textContent = post.title;
      DOM.detailAuthor.textContent = post.author;
      
      // Parse markdown content safely
      DOM.detailContent.innerHTML = parseMarkdown(post.content);

      // Render tags
      if (post.tags && post.tags.length > 0) {
        DOM.detailTags.innerHTML = post.tags.map(tag => `
          <span class="post-tag">#${tag.trim()}</span>
        `).join('');
      } else {
        DOM.detailTags.innerHTML = '';
      }

      // Configure Action Buttons
      DOM.editPostBtn.href = `#/edit/${post.id}`;
      
      // Detach any previous event listeners to avoid duplicates
      const newDeleteBtn = DOM.deletePostBtn.cloneNode(true);
      DOM.deletePostBtn.parentNode.replaceChild(newDeleteBtn, DOM.deletePostBtn);
      DOM.deletePostBtn = newDeleteBtn; // update reference
      
      DOM.deletePostBtn.addEventListener('click', () => {
        openDeleteModal(post);
      });

    } catch (err) {
      console.error(err);
      DOM.detailTitle.textContent = 'Failed to load post';
      DOM.detailContent.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-face-frown empty-icon"></i>
          <h3>Article unavailable</h3>
          <p>The post you are trying to read could not be retrieved from the server database.</p>
          <a href="#/" class="btn btn-primary" style="margin-top: 15px;">Return Home</a>
        </div>
      `;
      showToast('Error reading post content', 'error');
    }
  }


  // ==========================================================================
  // VIEW LOADERS: WRITE/EDIT EDITOR
  // ==========================================================================
  async function initEditor(postId = null) {
    // Reset form
    DOM.editorForm.reset();
    DOM.formPostId.value = '';
    DOM.editorPreviewPane.style.display = 'none';
    DOM.formContent.style.display = 'block';
    DOM.btnTabWrite.classList.add('active');
    DOM.btnTabPreview.classList.remove('active');
    
    // Default values
    DOM.formAuthor.value = localStorage.getItem('zap-author-name') || 'Antigravity Dev';
    
    if (postId) {
      // EDIT MODE
      DOM.editorViewTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Refine Article';
      DOM.btnEditorSubmit.innerHTML = '<i class="fa-solid fa-save"></i> Save Changes';
      
      try {
        const post = await API.getPost(postId);
        
        DOM.formPostId.value = post.id;
        DOM.formTitle.value = post.title;
        DOM.formCategory.value = post.category || 'Design';
        DOM.formSummary.value = post.summary || '';
        DOM.formAuthor.value = post.author || '';
        DOM.formCover.value = post.coverImage || '';
        DOM.formTags.value = post.tags ? post.tags.join(', ') : '';
        DOM.formContent.value = post.content || '';
        
      } catch (err) {
        showToast('Error retrieving post data for editor', 'error');
        window.location.hash = '#/';
      }
    } else {
      // CREATE MODE
      DOM.editorViewTitle.innerHTML = '<i class="fa-solid fa-feather-pointed"></i> Craft New Article';
      DOM.btnEditorSubmit.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Publish Post';
    }
  }

  // Tab switching: Write vs. Preview
  DOM.btnTabWrite.addEventListener('click', () => {
    DOM.btnTabWrite.classList.add('active');
    DOM.btnTabPreview.classList.remove('active');
    DOM.editorPreviewPane.style.display = 'none';
    DOM.formContent.style.display = 'block';
  });

  DOM.btnTabPreview.addEventListener('click', () => {
    DOM.btnTabWrite.classList.remove('active');
    DOM.btnTabPreview.classList.add('active');
    
    const markdownText = DOM.formContent.value;
    DOM.editorPreviewPane.innerHTML = parseMarkdown(markdownText) || '<p style="color: var(--text-muted); font-style: italic;">Nothing to preview yet. Start typing...</p>';
    
    DOM.formContent.style.display = 'none';
    DOM.editorPreviewPane.style.display = 'block';
  });

  // Editor Cancel
  function cancelEditing() {
    const id = DOM.formPostId.value;
    if (id) {
      window.location.hash = `#/post/${id}`;
    } else {
      window.location.hash = '#/';
    }
  }
  DOM.btnEditorCancel.addEventListener('click', cancelEditing);
  DOM.btnEditorCancel.addEventListener('click', (e) => e.preventDefault()); // avoid form triggers

  // Editor Submission
  DOM.editorForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = DOM.formPostId.value;
    const title = DOM.formTitle.value.trim();
    const category = DOM.formCategory.value;
    const summary = DOM.formSummary.value.trim();
    const author = DOM.formAuthor.value.trim();
    const coverImage = DOM.formCover.value.trim();
    const content = DOM.formContent.value;
    
    // Parse tags array
    const tagsString = DOM.formTags.value;
    const tags = tagsString 
      ? tagsString.split(',').map(t => t.trim()).filter(t => t.length > 0)
      : [];

    const postData = {
      title,
      category,
      summary,
      author,
      coverImage: coverImage || undefined, // backend sets default if empty
      content,
      tags
    };

    // Store author name locally for user comfort in next writes
    if (author) {
      localStorage.setItem('zap-author-name', author);
    }

    try {
      DOM.btnEditorSubmit.disabled = true;
      DOM.btnEditorSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
      
      let savedPost;
      if (id) {
        // Update API
        savedPost = await API.updatePost(id, postData);
        showToast('Article updated successfully!');
      } else {
        // Create API
        savedPost = await API.createPost(postData);
        showToast('Article published successfully!');
      }

      // Redirect to reading the article
      window.location.hash = `#/post/${savedPost.id}`;

    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to save post', 'error');
    } finally {
      DOM.btnEditorSubmit.disabled = false;
    }
  });


  // ==========================================================================
  // VIEW LOADERS: ADMIN DASHBOARD
  // ==========================================================================
  async function loadAdminDashboard() {
    DOM.adminPostsTableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 40px;"><div class="spinner" style="margin: 0 auto;"></div></td></tr>';
    
    try {
      const posts = await API.getPosts();
      
      // Calculate Stats Metrics
      const totalPosts = posts.length;
      
      const categoriesSet = new Set(posts.map(p => p.category).filter(Boolean));
      const totalCategories = categoriesSet.size;
      
      const authorsSet = new Set(posts.map(p => p.author).filter(Boolean));
      const totalAuthors = authorsSet.size;

      // Update UI Stats Cards
      DOM.statsTotalPosts.textContent = totalPosts;
      DOM.statsTotalCategories.textContent = totalCategories;
      DOM.statsTotalAuthors.textContent = totalAuthors;

      if (posts.length === 0) {
        DOM.adminPostsTableBody.innerHTML = `
          <tr>
            <td colspan="5" style="text-align: center; padding: 40px; color: var(--text-secondary);">
              <i class="fa-regular fa-folder-open" style="font-size: 2rem; margin-bottom: 8px; display: block; color: var(--text-muted);"></i>
              No publications in database yet. Write your first post!
            </td>
          </tr>
        `;
        return;
      }

      // Render Table Rows
      DOM.adminPostsTableBody.innerHTML = posts.map(post => `
        <tr>
          <td><div class="admin-title-cell" title="${post.title}">${post.title}</div></td>
          <td><span class="card-tag" style="position: static; font-size: 0.7rem; border-color: rgba(255,255,255,0.05);">${post.category}</span></td>
          <td>${post.date}</td>
          <td>${post.author}</td>
          <td class="actions-col">
            <div class="table-actions">
              <a href="#/post/${post.id}" class="btn btn-secondary btn-table-action" title="View"><i class="fa-solid fa-eye"></i></a>
              <a href="#/edit/${post.id}" class="btn btn-outline-info btn-table-action" title="Edit"><i class="fa-solid fa-pen-to-square"></i></a>
              <button class="btn btn-outline-danger btn-table-action btn-admin-delete" data-id="${post.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `).join('');

      // Attach Delete Listeners on admin table buttons
      document.querySelectorAll('.btn-admin-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-id');
          const post = posts.find(p => p.id === id);
          if (post) {
            openDeleteModal(post);
          }
        });
      });

    } catch (err) {
      console.error(err);
      DOM.adminPostsTableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; padding: 40px; color: var(--danger);">
            <i class="fa-solid fa-circle-exclamation" style="font-size: 2rem; margin-bottom: 8px; display: block;"></i>
            Failed to connect to administrative server.
          </td>
        </tr>
      `;
      showToast('Error loading administration dashboard', 'error');
    }
  }


  // ==========================================================================
  // CONFIRMATION MODAL CONTROLLER
  // ==========================================================================
  function openDeleteModal(post) {
    state.postToDelete = post;
    DOM.deleteModalTitle.textContent = post.title;
    DOM.deleteModal.style.display = 'flex';
  }

  function closeDeleteModal() {
    state.postToDelete = null;
    DOM.deleteModal.style.display = 'none';
  }

  DOM.deleteModalCancel.addEventListener('click', closeDeleteModal);
  DOM.deleteModalClose.addEventListener('click', closeDeleteModal);
  
  DOM.deleteModalConfirm.addEventListener('click', async () => {
    if (!state.postToDelete) return;
    
    const id = state.postToDelete.id;
    try {
      DOM.deleteModalConfirm.disabled = true;
      DOM.deleteModalConfirm.textContent = 'Deleting...';
      
      await API.deletePost(id);
      
      showToast('Article deleted successfully!');
      closeDeleteModal();
      
      // If we are currently reading this post, navigate back home.
      // Otherwise if we are in admin dashboard, reload it.
      if (window.location.hash.startsWith('#/post/')) {
        window.location.hash = '#/';
      } else if (window.location.hash === '#/admin') {
        loadAdminDashboard();
      } else {
        loadFeed();
      }

    } catch (err) {
      console.error(err);
      showToast('Failed to delete article', 'error');
    } finally {
      DOM.deleteModalConfirm.disabled = false;
      DOM.deleteModalConfirm.textContent = 'Delete Post';
    }
  });


  // ==========================================================================
  // APP INITIALIZATION
  // ==========================================================================
  // Run once on load to route current hash
  handleRoute();
});
