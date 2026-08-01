/**
 * MerchantPortal - Seller-facing account, product submission and review tracking.
 *
 * Renders one of four states into #portalRoot depending on the visitor:
 *   signed out            -> apply / sign in
 *   signed in, no seller  -> apply (account already exists)
 *   seller                -> dashboard (submit, submissions, profile)
 */
class MerchantPortal {
  constructor(apiClient, notificationManager) {
    this.api = apiClient;
    this.notify = notificationManager;

    this.root = document.getElementById('portalRoot');
    this.user = null;
    this.merchant = null;
    this.stats = null;
    this.submissions = [];
    this.activeTab = 'submit';
    this.pendingFiles = [];
    this.editingId = null;

    this.MAX_IMAGES = 6;
    this.MAX_FILE_BYTES = 5 * 1024 * 1024;

    this.categories = [
      'processors', 'memory', 'storage', 'graphics', 'networking', 'accessories',
      'neural-tech', 'displays', 'cybernetics', 'ar-vr', 'gaming', 'security', 'power'
    ];
  }

  async initialize() {
    if (!this.root) return;

    const token = localStorage.getItem('authToken');
    if (token) {
      this.api.setToken(token);
      await this.loadSession();
    }

    this.render();

    // Deep link straight to the dashboard when asked
    if (window.location.hash === '#dashboard' && this.merchant) {
      this.root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // --- data ---------------------------------------------------------------

  async loadSession() {
    try {
      const profile = await this.api.auth.verify();
      this.user = profile.data.user;
    } catch (error) {
      // Expired or invalid token: fall back to the signed-out view
      this.api.setToken(null);
      this.user = null;
      return;
    }

    try {
      const response = await this.api.merchants.me();
      this.merchant = response.data.merchant;
      this.stats = response.data.stats;

      if (this.merchant) {
        await this.loadSubmissions();
      }
    } catch (error) {
      console.warn('Failed to load seller profile:', error);
    }
  }

  async loadSubmissions() {
    try {
      const response = await this.api.merchants.getSubmissions();
      this.submissions = response.data.submissions || [];
      this.stats = response.data.stats || this.stats;
    } catch (error) {
      console.warn('Failed to load submissions:', error);
      this.submissions = [];
    }
  }

  // --- helpers ------------------------------------------------------------

  escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  toast(message, type = 'info') {
    if (this.notify) {
      this.notify.show(message, type);
    } else {
      alert(message);
    }
  }

  formatDate(value) {
    if (!value) return '';
    const date = new Date(value.replace(' ', 'T'));
    if (isNaN(date)) return this.escapeHtml(value);
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  titleCase(value) {
    return String(value || '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  categoryOptions(selected = '') {
    return this.categories
      .map(c => `<option value="${c}" ${c === selected ? 'selected' : ''}>${this.titleCase(c)}</option>`)
      .join('');
  }

  // --- rendering ----------------------------------------------------------

  render() {
    if (!this.user) {
      this.renderSignedOut();
    } else if (!this.merchant) {
      this.renderApplyOnly();
    } else {
      this.renderDashboard();
    }
  }

  renderSignedOut() {
    this.root.innerHTML = `
      <div class="portal-grid">
        <aside class="portal-side">
          <div class="portal-card">
            <h3>Why sell here</h3>
            <p>Curated catalogue, no listing fee, and your business name on every product you publish.</p>
          </div>
          <div class="portal-card">
            <h3>What you'll need</h3>
            <p>Your business details, a product description, a price, and at least one clear photograph.</p>
          </div>
        </aside>

        <div>
          <div class="portal-tabs" role="tablist">
            <button class="portal-tab active" data-auth-tab="apply" role="tab">Apply to sell</button>
            <button class="portal-tab" data-auth-tab="signin" role="tab">I already have an account</button>
          </div>

          <div class="portal-panel active" data-auth-panel="apply">
            <div class="portal-card">
              <h3>Create your seller account</h3>
              <p>One form creates both your login and your seller profile.</p>
              <form id="applyForm" style="margin-top:24px">
                <h4 class="eyebrow" style="margin-top:8px">Business details</h4>
                <div class="form-group">
                  <label class="form-label" for="businessName">Business name *</label>
                  <input class="form-input" id="businessName" name="businessName" required maxlength="120">
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label" for="contactEmail">Contact email *</label>
                    <input class="form-input" type="email" id="contactEmail" name="contactEmail" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="contactPhone">Contact phone</label>
                    <input class="form-input" id="contactPhone" name="contactPhone">
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="website">Website</label>
                  <input class="form-input" id="website" name="website" placeholder="https://">
                </div>
                <div class="form-group">
                  <label class="form-label" for="description">What do you make?</label>
                  <textarea class="form-textarea" id="description" name="description" rows="3"
                    placeholder="A sentence or two about your workshop and products."></textarea>
                </div>

                <h4 class="eyebrow" style="margin-top:28px">Your login</h4>
                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label" for="firstName">First name *</label>
                    <input class="form-input" id="firstName" name="firstName" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="lastName">Last name *</label>
                    <input class="form-input" id="lastName" name="lastName" required>
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label class="form-label" for="email">Email *</label>
                    <input class="form-input" type="email" id="email" name="email" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="password">Password *</label>
                    <input class="form-input" type="password" id="password" name="password" required
                      minlength="8" autocomplete="new-password">
                    <span class="form-hint">At least 8 characters, with letters and numbers.</span>
                  </div>
                </div>

                <button type="submit" class="btn btn-primary btn-block" style="margin-top:12px">
                  <span>Create seller account</span>
                </button>
              </form>
            </div>
          </div>

          <div class="portal-panel" data-auth-panel="signin">
            <div class="portal-card">
              <h3>Sign in</h3>
              <p>Use your existing NEXUS account. If it isn't a seller account yet, you can apply after signing in.</p>
              <form id="signInForm" style="margin-top:24px">
                <div class="form-group">
                  <label class="form-label" for="signInEmail">Email</label>
                  <input class="form-input" type="email" id="signInEmail" name="email" required>
                </div>
                <div class="form-group">
                  <label class="form-label" for="signInPassword">Password</label>
                  <input class="form-input" type="password" id="signInPassword" name="password" required
                    autocomplete="current-password">
                </div>
                <button type="submit" class="btn btn-primary btn-block" style="margin-top:12px">
                  <span>Sign in</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindAuthTabs();
    this.root.querySelector('#applyForm').addEventListener('submit', e => this.handleApply(e));
    this.root.querySelector('#signInForm').addEventListener('submit', e => this.handleSignIn(e));
  }

  renderApplyOnly() {
    this.root.innerHTML = `
      <div class="portal-grid">
        <aside class="portal-side">
          <div class="portal-card">
            <h3>Signed in</h3>
            <p>${this.escapeHtml(this.user.firstName)} ${this.escapeHtml(this.user.lastName)}<br>
              <span style="color:var(--ink-mute)">${this.escapeHtml(this.user.email)}</span></p>
            <button class="btn btn-secondary btn-sm btn-block" id="signOutBtn" style="margin-top:16px">Sign out</button>
          </div>
        </aside>

        <div class="portal-card">
          <h3>Add your seller profile</h3>
          <p>Your account exists — we just need your business details before you can list products.</p>
          <form id="applyForm" style="margin-top:24px">
            <div class="form-group">
              <label class="form-label" for="businessName">Business name *</label>
              <input class="form-input" id="businessName" name="businessName" required maxlength="120">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="contactEmail">Contact email *</label>
                <input class="form-input" type="email" id="contactEmail" name="contactEmail" required
                  value="${this.escapeHtml(this.user.email)}">
              </div>
              <div class="form-group">
                <label class="form-label" for="contactPhone">Contact phone</label>
                <input class="form-input" id="contactPhone" name="contactPhone">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="website">Website</label>
              <input class="form-input" id="website" name="website" placeholder="https://">
            </div>
            <div class="form-group">
              <label class="form-label" for="description">What do you make?</label>
              <textarea class="form-textarea" id="description" name="description" rows="3"></textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-block" style="margin-top:12px">
              <span>Create seller profile</span>
            </button>
          </form>
        </div>
      </div>
    `;

    this.root.querySelector('#applyForm').addEventListener('submit', e => this.handleApply(e));
    this.root.querySelector('#signOutBtn').addEventListener('click', () => this.signOut());
  }

  renderDashboard() {
    const stats = this.stats || {};
    const statusLabel = {
      pending: 'Review pending',
      approved: 'Approved seller',
      suspended: 'Suspended'
    }[this.merchant.status] || this.merchant.status;

    this.root.innerHTML = `
      <div class="portal-grid">
        <aside class="portal-side">
          <div class="portal-card">
            <h3>${this.escapeHtml(this.merchant.businessName)}</h3>
            <p style="margin-bottom:14px">${this.escapeHtml(this.merchant.contactEmail)}</p>
            <span class="status-badge ${this.escapeHtml(this.merchant.status)}">${this.escapeHtml(statusLabel)}</span>
            <button class="btn btn-secondary btn-sm btn-block" id="signOutBtn" style="margin-top:20px">Sign out</button>
          </div>
          <div class="portal-card">
            <h3>Need a hand?</h3>
            <p>Email <strong>sellers@nexustech.store</strong> and we'll get back to you the same day.</p>
          </div>
        </aside>

        <div>
          <div class="merchant-stats">
            <div class="merchant-stat"><strong>${stats.totalSubmissions || 0}</strong><span>Submissions</span></div>
            <div class="merchant-stat"><strong>${stats.pendingSubmissions || 0}</strong><span>In review</span></div>
            <div class="merchant-stat"><strong>${stats.approvedSubmissions || 0}</strong><span>Approved</span></div>
            <div class="merchant-stat"><strong>${stats.liveProducts || 0}</strong><span>Live products</span></div>
          </div>

          ${this.merchant.status === 'suspended' ? `
            <div class="notice is-warning">
              Your seller account is suspended, so new submissions are paused. Contact
              <strong>sellers@nexustech.store</strong> to resolve it.
            </div>` : ''}

          <div class="portal-tabs" role="tablist">
            <button class="portal-tab ${this.activeTab === 'submit' ? 'active' : ''}" data-tab="submit" role="tab">
              ${this.editingId ? 'Edit submission' : 'Submit a product'}
            </button>
            <button class="portal-tab ${this.activeTab === 'submissions' ? 'active' : ''}" data-tab="submissions" role="tab">
              My submissions (${this.submissions.length})
            </button>
            <button class="portal-tab ${this.activeTab === 'profile' ? 'active' : ''}" data-tab="profile" role="tab">
              Business profile
            </button>
          </div>

          <div class="portal-panel ${this.activeTab === 'submit' ? 'active' : ''}" data-panel="submit">
            ${this.submitFormMarkup()}
          </div>
          <div class="portal-panel ${this.activeTab === 'submissions' ? 'active' : ''}" data-panel="submissions">
            ${this.submissionsMarkup()}
          </div>
          <div class="portal-panel ${this.activeTab === 'profile' ? 'active' : ''}" data-panel="profile">
            ${this.profileFormMarkup()}
          </div>
        </div>
      </div>
    `;

    this.bindDashboard();
  }

  submitFormMarkup() {
    const editing = this.editingId
      ? this.submissions.find(s => s.id === this.editingId)
      : null;

    return `
      <div class="portal-card">
        <h3>${editing ? 'Revise your submission' : 'Submit a product for review'}</h3>
        <p>${editing
          ? 'Saving your changes puts the listing back into the review queue.'
          : 'Give us everything a customer would want to know. Listings usually clear review within two business days.'}</p>

        <form id="submissionForm" style="margin-top:24px" novalidate>
          <div class="form-group">
            <label class="form-label" for="name">Product name *</label>
            <input class="form-input" id="name" name="name" required maxlength="140"
              value="${editing ? this.escapeHtml(editing.name) : ''}">
          </div>

          <div class="form-group">
            <label class="form-label" for="submissionDescription">Description *</label>
            <textarea class="form-textarea" id="submissionDescription" name="description" required rows="4"
              placeholder="What it does, what's in the box, who it's for.">${editing ? this.escapeHtml(editing.description) : ''}</textarea>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="price">Price (USD) *</label>
              <input class="form-input" type="number" id="price" name="price" required min="0.01" step="0.01"
                value="${editing ? this.escapeHtml(editing.price) : ''}">
            </div>
            <div class="form-group">
              <label class="form-label" for="category">Category *</label>
              <select class="form-select" id="category" name="category" required>
                <option value="">Choose a category</option>
                ${this.categoryOptions(editing ? editing.category : '')}
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="inventory">Units available</label>
              <input class="form-input" type="number" id="inventory" name="inventory" min="0" step="1"
                value="${editing ? this.escapeHtml(editing.inventory) : '0'}">
            </div>
            <div class="form-group">
              <label class="form-label" for="sku">Your SKU</label>
              <input class="form-input" id="sku" name="sku" placeholder="Optional"
                value="${editing && editing.sku ? this.escapeHtml(editing.sku) : ''}">
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="specifications">Specifications</label>
            <textarea class="form-textarea" id="specifications" name="specifications" rows="3"
              placeholder='{"Weight": "1.2kg", "Battery": "18h"}'>${editing && editing.specifications && Object.keys(editing.specifications).length
                ? this.escapeHtml(JSON.stringify(editing.specifications, null, 2)) : ''}</textarea>
            <span class="form-hint">Optional. JSON object of key/value pairs shown on the product page.</span>
          </div>

          <div class="form-group">
            <label class="form-label">Product images ${editing ? '' : '*'}</label>
            <label class="dropzone" id="dropzone">
              <i class="fas fa-cloud-arrow-up"></i>
              <strong>Drop images here or browse</strong>
              <span>JPG, PNG, GIF or WebP · up to ${this.MAX_IMAGES} images · 5MB each</span>
              <input type="file" id="imageInput" accept="image/jpeg,image/png,image/gif,image/webp" multiple>
            </label>
            <div class="upload-previews" id="uploadPreviews"></div>
            ${editing && editing.images.length ? `
              <span class="form-hint">
                ${editing.images.length} image${editing.images.length === 1 ? '' : 's'} already attached —
                uploading new ones replaces them.
              </span>` : ''}
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
            <button type="submit" class="btn btn-primary" id="submitBtn">
              <span>${editing ? 'Save and resubmit' : 'Submit for review'}</span>
            </button>
            ${editing ? '<button type="button" class="btn btn-secondary" id="cancelEditBtn">Cancel edit</button>' : ''}
          </div>
        </form>
      </div>
    `;
  }

  submissionsMarkup() {
    if (this.submissions.length === 0) {
      return `
        <div class="empty-state portal-card">
          <i class="fas fa-inbox"></i>
          <h3>No submissions yet</h3>
          <p>Once you submit a product it will appear here with its review status.</p>
        </div>
      `;
    }

    return `<div class="submission-list">${this.submissions.map(s => this.submissionCard(s)).join('')}</div>`;
  }

  submissionCard(submission) {
    const thumb = submission.images && submission.images.length
      ? `<img src="${this.escapeHtml(submission.images[0])}" alt="">`
      : '<i class="fas fa-image"></i>';

    const statusLabel = {
      pending: 'In review',
      approved: 'Live',
      rejected: 'Changes requested'
    }[submission.status] || submission.status;

    const canEdit = submission.status !== 'approved';

    return `
      <article class="submission-card">
        <div class="submission-thumb">${thumb}</div>
        <div class="submission-body">
          <h4>${this.escapeHtml(submission.name)}</h4>
          <div class="submission-meta">
            <span>$${Number(submission.price).toFixed(2)}</span>
            <span>${this.escapeHtml(this.titleCase(submission.category))}</span>
            <span>${submission.inventory} in stock</span>
            <span>Submitted ${this.formatDate(submission.createdAt)}</span>
          </div>
          <p>${this.escapeHtml(submission.description)}</p>
          ${submission.reviewNotes ? `
            <div class="review-note ${submission.status === 'approved' ? 'is-positive' : ''}">
              <strong>Reviewer:</strong> ${this.escapeHtml(submission.reviewNotes)}
            </div>` : ''}
        </div>
        <div class="submission-side">
          <span class="status-badge ${this.escapeHtml(submission.status)}">${this.escapeHtml(statusLabel)}</span>
          ${canEdit ? `
            <button class="btn btn-secondary btn-sm" data-edit="${submission.id}">Edit</button>
            <button class="btn btn-danger btn-sm" data-withdraw="${submission.id}">Withdraw</button>
          ` : `<a class="btn btn-secondary btn-sm" href="index.html#products">View in store</a>`}
        </div>
      </article>
    `;
  }

  profileFormMarkup() {
    const m = this.merchant;
    return `
      <div class="portal-card">
        <h3>Business profile</h3>
        <p>This is what customers see next to your products.</p>
        <form id="profileForm" style="margin-top:24px">
          <div class="form-group">
            <label class="form-label" for="profileBusinessName">Business name *</label>
            <input class="form-input" id="profileBusinessName" name="businessName" required
              value="${this.escapeHtml(m.businessName)}">
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="profileContactEmail">Contact email *</label>
              <input class="form-input" type="email" id="profileContactEmail" name="contactEmail" required
                value="${this.escapeHtml(m.contactEmail)}">
            </div>
            <div class="form-group">
              <label class="form-label" for="profileContactPhone">Contact phone</label>
              <input class="form-input" id="profileContactPhone" name="contactPhone"
                value="${this.escapeHtml(m.contactPhone || '')}">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="profileWebsite">Website</label>
            <input class="form-input" id="profileWebsite" name="website"
              value="${this.escapeHtml(m.website || '')}">
          </div>
          <div class="form-group">
            <label class="form-label" for="profileDescription">About your business</label>
            <textarea class="form-textarea" id="profileDescription" name="description"
              rows="3">${this.escapeHtml(m.description || '')}</textarea>
          </div>
          <button type="submit" class="btn btn-primary" style="margin-top:12px"><span>Save profile</span></button>
        </form>
      </div>
    `;
  }

  // --- event wiring -------------------------------------------------------

  bindAuthTabs() {
    this.root.querySelectorAll('[data-auth-tab]').forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.authTab;
        this.root.querySelectorAll('[data-auth-tab]').forEach(t => t.classList.toggle('active', t === tab));
        this.root.querySelectorAll('[data-auth-panel]').forEach(panel => {
          panel.classList.toggle('active', panel.dataset.authPanel === target);
        });
      });
    });
  }

  bindDashboard() {
    this.root.querySelectorAll('[data-tab]').forEach(tab => {
      tab.addEventListener('click', () => {
        this.activeTab = tab.dataset.tab;
        this.root.querySelectorAll('[data-tab]').forEach(t => t.classList.toggle('active', t === tab));
        this.root.querySelectorAll('[data-panel]').forEach(panel => {
          panel.classList.toggle('active', panel.dataset.panel === this.activeTab);
        });
      });
    });

    this.root.querySelector('#signOutBtn').addEventListener('click', () => this.signOut());

    const submissionForm = this.root.querySelector('#submissionForm');
    if (submissionForm) {
      submissionForm.addEventListener('submit', e => this.handleSubmission(e));
      this.setupDropzone();
    }

    const cancelEdit = this.root.querySelector('#cancelEditBtn');
    if (cancelEdit) {
      cancelEdit.addEventListener('click', () => {
        this.editingId = null;
        this.clearPendingFiles();
        this.renderDashboard();
      });
    }

    const profileForm = this.root.querySelector('#profileForm');
    if (profileForm) {
      profileForm.addEventListener('submit', e => this.handleProfileSave(e));
    }

    this.root.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => this.startEdit(parseInt(btn.dataset.edit)));
    });

    this.root.querySelectorAll('[data-withdraw]').forEach(btn => {
      btn.addEventListener('click', () => this.withdraw(parseInt(btn.dataset.withdraw)));
    });
  }

  setupDropzone() {
    const dropzone = this.root.querySelector('#dropzone');
    const input = this.root.querySelector('#imageInput');
    if (!dropzone || !input) return;

    input.addEventListener('change', () => {
      this.addFiles(Array.from(input.files));
      input.value = '';
    });

    ['dragenter', 'dragover'].forEach(type => {
      dropzone.addEventListener(type, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragging');
      });
    });

    ['dragleave', 'drop'].forEach(type => {
      dropzone.addEventListener(type, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragging');
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
      this.addFiles(files);
    });

    this.renderPreviews();
  }

  addFiles(files) {
    for (const file of files) {
      if (this.pendingFiles.length >= this.MAX_IMAGES) {
        this.toast(`You can attach up to ${this.MAX_IMAGES} images`, 'warning');
        break;
      }
      if (file.size > this.MAX_FILE_BYTES) {
        this.toast(`"${file.name}" is larger than 5MB`, 'error');
        continue;
      }
      this.pendingFiles.push({ file, url: URL.createObjectURL(file) });
    }
    this.renderPreviews();
  }

  removeFile(index) {
    const [removed] = this.pendingFiles.splice(index, 1);
    if (removed) URL.revokeObjectURL(removed.url);
    this.renderPreviews();
  }

  clearPendingFiles() {
    this.pendingFiles.forEach(item => URL.revokeObjectURL(item.url));
    this.pendingFiles = [];
  }

  renderPreviews() {
    const container = this.root.querySelector('#uploadPreviews');
    if (!container) return;

    container.innerHTML = this.pendingFiles.map((item, index) => `
      <div class="upload-preview">
        <img src="${item.url}" alt="${this.escapeHtml(item.file.name)}">
        <button type="button" data-remove="${index}" aria-label="Remove image">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `).join('');

    container.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', () => this.removeFile(parseInt(btn.dataset.remove)));
    });
  }

  // --- actions ------------------------------------------------------------

  async handleApply(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const payload = Object.fromEntries(new FormData(form).entries());

    button.disabled = true;
    try {
      const response = await this.api.merchants.apply(payload);

      if (response.data.token) {
        this.api.setToken(response.data.token);
      }

      this.user = response.data.user;
      this.merchant = response.data.merchant;
      this.activeTab = 'submit';

      await this.loadSubmissions();
      this.render();
      this.toast(response.data.message, 'success');
      this.root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      this.toast(error.message || 'Could not submit your application', 'error');
    } finally {
      button.disabled = false;
    }
  }

  async handleSignIn(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const { email, password } = Object.fromEntries(new FormData(form).entries());

    button.disabled = true;
    try {
      const response = await this.api.auth.login(email, password);
      this.api.setToken(response.data.token);
      this.user = response.data.user;

      const profile = await this.api.merchants.me();
      this.merchant = profile.data.merchant;
      this.stats = profile.data.stats;

      if (this.merchant) {
        await this.loadSubmissions();
      }

      this.render();
      this.toast(`Signed in as ${this.user.firstName}`, 'success');
    } catch (error) {
      this.toast(error.message || 'Sign in failed', 'error');
    } finally {
      button.disabled = false;
    }
  }

  signOut() {
    this.api.setToken(null);
    this.user = null;
    this.merchant = null;
    this.submissions = [];
    this.stats = null;
    this.editingId = null;
    this.clearPendingFiles();
    this.render();
    this.toast('Signed out', 'info');
  }

  async handleSubmission(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('#submitBtn');

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    if (!this.editingId && this.pendingFiles.length === 0) {
      this.toast('Please add at least one product image', 'error');
      return;
    }

    // Validate the specs JSON here so the seller gets an immediate answer
    const specs = form.querySelector('#specifications').value.trim();
    if (specs) {
      try {
        JSON.parse(specs);
      } catch (error) {
        this.toast('Specifications must be valid JSON, e.g. {"Weight": "1.2kg"}', 'error');
        return;
      }
    }

    const formData = new FormData();
    ['name', 'description', 'price', 'category', 'inventory', 'sku', 'specifications'].forEach(field => {
      const input = form.querySelector(`[name="${field}"]`);
      if (input) formData.append(field, input.value);
    });
    this.pendingFiles.forEach(item => formData.append('images', item.file));

    button.disabled = true;
    try {
      const response = this.editingId
        ? await this.api.merchants.updateSubmission(this.editingId, formData)
        : await this.api.merchants.createSubmission(formData);

      this.clearPendingFiles();
      this.editingId = null;
      this.activeTab = 'submissions';

      await this.loadSubmissions();
      this.renderDashboard();
      this.toast(response.data.message, 'success');
    } catch (error) {
      this.toast(error.message || 'Could not submit the product', 'error');
    } finally {
      button.disabled = false;
    }
  }

  startEdit(id) {
    this.editingId = id;
    this.activeTab = 'submit';
    this.clearPendingFiles();
    this.renderDashboard();
    this.root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async withdraw(id) {
    const submission = this.submissions.find(s => s.id === id);
    const name = submission ? submission.name : 'this submission';

    if (!window.confirm(`Withdraw "${name}"? This deletes the submission and its images.`)) {
      return;
    }

    try {
      await this.api.merchants.withdrawSubmission(id);
      if (this.editingId === id) this.editingId = null;
      await this.loadSubmissions();
      this.renderDashboard();
      this.toast('Submission withdrawn', 'info');
    } catch (error) {
      this.toast(error.message || 'Could not withdraw the submission', 'error');
    }
  }

  async handleProfileSave(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const payload = Object.fromEntries(new FormData(form).entries());

    button.disabled = true;
    try {
      const response = await this.api.merchants.updateProfile(payload);
      this.merchant = response.data.merchant;
      this.renderDashboard();
      this.toast('Profile updated', 'success');
    } catch (error) {
      this.toast(error.message || 'Could not save your profile', 'error');
    } finally {
      button.disabled = false;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const apiClient = new ApiClient();
  const notificationManager = new NotificationManager();

  window.apiClient = apiClient;
  window.notificationManager = notificationManager;
  window.merchantPortal = new MerchantPortal(apiClient, notificationManager);
  window.merchantPortal.initialize();
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MerchantPortal;
}
