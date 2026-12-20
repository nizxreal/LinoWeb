(function (global) {
  'use strict';

  const STORAGE_KEY = 'lino_inventory_v1';
  const VIEW_MODE_KEY = 'lino_view_mode_v1';

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function computeStockStatus(stock, minStock) {
    const qty = Number(stock);
    const min = Number(minStock);
    if (!Number.isFinite(qty) || qty <= 0) return 'Habis';
    if (qty <= (Number.isFinite(min) ? min : 0)) return 'Menipis';
    return 'Tersedia';
  }

  function cloneList(list) {
    return list.map((item) => ({ ...item }));
  }

  function loadInventoryFromStorage(storage, fallbackItems) {
    if (!storage) return cloneList(fallbackItems);
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return cloneList(fallbackItems);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return cloneList(fallbackItems);
      return parsed;
    } catch (_err) {
      return cloneList(fallbackItems);
    }
  }

  function saveInventoryToStorage(storage, items) {
    if (!storage) return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(items));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function filterInventory(items, filters) {
    const q = (filters.query || '').trim().toLowerCase();
    const category = filters.category || 'ALL';
    const rackId = filters.rackId || 'ALL';
    const status = filters.status || 'ALL';

    return items.filter((item) => {
      const itemStatus = computeStockStatus(item.stock, item.minStock);
      if (category !== 'ALL' && item.category !== category) return false;
      if (rackId !== 'ALL' && item.rackId !== rackId) return false;
      if (status === 'ALERT') {
        if (itemStatus !== 'Menipis' && itemStatus !== 'Habis') return false;
      } else if (status !== 'ALL' && itemStatus !== status) {
        return false;
      }
      if (q) {
        const haystack = [
          item.id,
          item.name,
          item.category,
          item.spec,
          item.location,
          item.notes || ''
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function filterMembers(members, query, division) {
    const q = (query || '').trim().toLowerCase();
    const div = division || 'ALL';
    return members.filter((member) => {
      if (div !== 'ALL' && member.division !== div) return false;
      if (q) {
        const haystack = [
          member.name,
          member.division,
          member.role,
          (member.skills || []).join(' ')
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function computeSummary(items, racks, members) {
    const totalTypes = items.length;
    const totalUnits = items.reduce((sum, item) => sum + Math.max(0, Number(item.stock) || 0), 0);
    const lowOrEmptyCount = items.filter((item) => {
      const st = computeStockStatus(item.stock, item.minStock);
      return st === 'Menipis' || st === 'Habis';
    }).length;
    const activeMembers = members.filter((m) => m.status === 'Aktif').length;
    return {
      totalTypes,
      totalUnits,
      lowOrEmptyCount,
      totalRacks: racks.length,
      activeMembers
    };
  }

  function buildExportPayload(items) {
    return JSON.stringify({
      lab: 'LeoInnovation (LINO)',
      exportedAt: new Date().toISOString(),
      totalItems: items.length,
      items
    }, null, 2);
  }

  function validateItemInput(input, existingItems, originalId) {
    const id = (input.id || '').trim();
    const name = (input.name || '').trim();
    const category = (input.category || '').trim();
    const unit = (input.unit || '').trim();
    const rackId = (input.rackId || '').trim();
    const slot = (input.slot || '').trim();
    const spec = (input.spec || '').trim();
    const stock = Number(input.stock);
    const minStock = Number(input.minStock);

    if (!id || !name || !category || !unit || !rackId || !slot || !spec) {
      return { error: 'Lengkapi semua kolom wajib (ID, nama, kategori, satuan, rak, laci, spesifikasi).' };
    }
    if (!Number.isInteger(stock) || stock < 0) {
      return { error: 'Jumlah stok harus berupa bilangan bulat 0 atau lebih.' };
    }
    if (!Number.isInteger(minStock) || minStock < 0) {
      return { error: 'Batas stok menipis harus berupa bilangan bulat 0 atau lebih.' };
    }
    const duplicate = existingItems.some(
      (item) => item.id.toLowerCase() === id.toLowerCase() && item.id !== originalId
    );
    if (duplicate) {
      return { error: `Kode "${id}" sudah digunakan oleh komponen lain.` };
    }
    return { error: null };
  }

  global.LINO_CORE = {
    STORAGE_KEY,
    VIEW_MODE_KEY,
    escapeHtml,
    computeStockStatus,
    loadInventoryFromStorage,
    saveInventoryToStorage,
    filterInventory,
    filterMembers,
    computeSummary,
    buildExportPayload,
    validateItemInput
  };

  /* ==================== UI CONTROLLER ==================== */

  function initApp() {
    const data = global.LINO_DATA;
    if (!data || typeof document === 'undefined') return;

    const storage = (() => {
      try {
        return global.localStorage;
      } catch (_err) {
        return null;
      }
    })();

    const statusEl = document.getElementById('system-status-text');
    if (statusEl && !storage) {
      statusEl.textContent = 'Sistem Aktif: Mode Memori Sementara (localStorage nonaktif)';
    }

    const state = {
      activeTab: 'dashboard',
      viewMode: (storage && storage.getItem(VIEW_MODE_KEY)) === 'table' ? 'table' : 'grid',
      inventory: loadInventoryFromStorage(storage, data.initialInventory),
      filters: {
        query: '',
        category: 'ALL',
        rackId: 'ALL',
        status: 'ALL'
      },
      memberQuery: '',
      memberDivision: 'ALL',
      selectedRackId: data.storageRacks[0]?.id || '',
      activeDetailId: null,
      lastFocusedTrigger: null,
      confirmAction: null,
      countersAnimated: false
    };

    const el = {
      navButtons: Array.from(document.querySelectorAll('[data-nav]')),
      viewPanels: Array.from(document.querySelectorAll('.view-panel')),
      mobileMenuBtn: document.getElementById('mobile-menu-btn'),
      mobileNavClose: document.getElementById('mobile-nav-close'),
      navBackdrop: document.getElementById('nav-backdrop'),
      primaryNav: document.getElementById('primary-nav'),
      brandLink: document.querySelector('.brand'),
      jumpButtons: Array.from(document.querySelectorAll('[data-jump]')),

      statTypes: document.getElementById('stat-total-types'),
      statUnits: document.getElementById('stat-total-units'),
      statLow: document.getElementById('stat-low-stock'),
      statMembers: document.getElementById('stat-active-members'),
      dashboardRackSummary: document.getElementById('dashboard-rack-summary'),
      lowStockList: document.getElementById('low-stock-list'),

      invSearch: document.getElementById('inv-search'),
      invCategory: document.getElementById('inv-category'),
      invRack: document.getElementById('inv-rack'),
      invStatus: document.getElementById('inv-status'),
      invCountLabel: document.getElementById('inv-count-label'),
      btnClearFilters: document.getElementById('btn-clear-inv-filters'),
      viewGridBtn: document.getElementById('view-mode-grid'),
      viewTableBtn: document.getElementById('view-mode-table'),
      inventoryContainer: document.getElementById('inventory-container'),
      btnAddItem: document.getElementById('btn-add-item'),
      btnExportJson: document.getElementById('btn-export-json'),
      btnResetData: document.getElementById('btn-reset-data'),

      memberSearch: document.getElementById('member-search'),
      divisionChips: document.getElementById('division-filter-chips'),
      memberCountLabel: document.getElementById('member-count-label'),
      membersGrid: document.getElementById('members-grid'),

      rackMapGrid: document.getElementById('rack-map-grid'),
      rackInspectorContent: document.getElementById('rack-inspector-content'),

      detailModal: document.getElementById('detail-modal'),
      detailModalId: document.getElementById('detail-modal-id'),
      detailModalTitle: document.getElementById('detail-modal-title'),
      detailModalBody: document.getElementById('detail-modal-body'),
      detailEditBtn: document.getElementById('detail-edit-btn'),
      detailDeleteBtn: document.getElementById('detail-delete-btn'),

      itemModal: document.getElementById('item-modal'),
      itemModalTitle: document.getElementById('item-modal-title'),
      itemForm: document.getElementById('item-form'),
      formOriginalId: document.getElementById('form-original-id'),
      formId: document.getElementById('form-id'),
      formCategory: document.getElementById('form-category'),
      formName: document.getElementById('form-name'),
      formStock: document.getElementById('form-stock'),
      formMinStock: document.getElementById('form-min-stock'),
      formUnit: document.getElementById('form-unit'),
      formRack: document.getElementById('form-rack'),
      formSlot: document.getElementById('form-slot'),
      formSpec: document.getElementById('form-spec'),
      formNotes: document.getElementById('form-notes'),
      formError: document.getElementById('form-error'),

      confirmModal: document.getElementById('confirm-modal'),
      confirmModalMessage: document.getElementById('confirm-modal-message'),
      confirmAcceptBtn: document.getElementById('confirm-accept-btn'),

      toastRegion: document.getElementById('toast-region')
    };

    function showToast(message) {
      if (!el.toastRegion) return;
      const toast = document.createElement('div');
      toast.className = 'toast';
      toast.textContent = message;
      el.toastRegion.appendChild(toast);
      global.setTimeout(() => {
        toast.remove();
      }, 3200);
    }

    function statusClass(status) {
      if (status === 'Tersedia') return 'status-available';
      if (status === 'Menipis') return 'status-low';
      return 'status-empty';
    }

    function getRackName(rackId) {
      const found = data.storageRacks.find((r) => r.id === rackId);
      return found ? found.name : rackId;
    }

    function animateCounter(node, target) {
      const prefersReduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced || state.countersAnimated) {
        node.textContent = String(target);
        return;
      }
      const duration = 520;
      const start = performance.now();
      function step(now) {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        node.textContent = String(Math.round(target * eased));
        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          node.textContent = String(target);
        }
      }
      requestAnimationFrame(step);
    }

    function setMobileDrawer(open) {
      if (!el.primaryNav || !el.mobileMenuBtn) return;
      el.primaryNav.classList.toggle('is-open', open);
      el.mobileMenuBtn.setAttribute('aria-expanded', String(open));
      if (el.navBackdrop) {
        el.navBackdrop.hidden = !open;
      }
      document.body.classList.toggle('drawer-open', open);
      if (open && el.mobileNavClose) {
        el.mobileNavClose.focus();
      } else if (!open && document.activeElement && el.primaryNav.contains(document.activeElement)) {
        el.mobileMenuBtn.focus();
      }
    }

    function switchTab(tabName) {
      state.activeTab = tabName;
      el.navButtons.forEach((btn) => {
        const active = btn.dataset.nav === tabName;
        btn.classList.toggle('is-active', active);
        if (active) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });
      el.viewPanels.forEach((panel) => {
        const active = panel.id === `view-${tabName}`;
        panel.hidden = !active;
        panel.classList.toggle('is-active', active);
      });
      setMobileDrawer(false);
    }

    function populateFilterSelects() {
      const categories = Array.from(new Set(data.initialInventory.map((i) => i.category).concat(state.inventory.map((i) => i.category))));
      el.invCategory.innerHTML = '<option value="ALL">Semua Kategori</option>' +
        categories.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('');
      el.invCategory.value = state.filters.category;

      const rackOptions = data.storageRacks
        .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (${escapeHtml(r.zone)})</option>`)
        .join('');
      el.invRack.innerHTML = '<option value="ALL">Semua Rak</option>' + rackOptions;
      el.invRack.value = state.filters.rackId;

      el.formRack.innerHTML = data.storageRacks
        .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`)
        .join('');
    }

    function renderDashboard() {
      const summary = computeSummary(state.inventory, data.storageRacks, data.initialMembers);
      animateCounter(el.statTypes, summary.totalTypes);
      animateCounter(el.statUnits, summary.totalUnits);
      animateCounter(el.statLow, summary.lowOrEmptyCount);
      animateCounter(el.statMembers, summary.activeMembers);
      state.countersAnimated = true;

      el.dashboardRackSummary.innerHTML = data.storageRacks.map((rack) => {
        const count = state.inventory.filter((i) => i.rackId === rack.id).length;
        return `<li class="readout-item"><span>${escapeHtml(rack.name)} (${escapeHtml(rack.zone)})</span><strong>${count} jenis</strong></li>`;
      }).join('');

      const alerts = state.inventory.filter((item) => {
        const st = computeStockStatus(item.stock, item.minStock);
        return st === 'Menipis' || st === 'Habis';
      });

      if (alerts.length === 0) {
        el.lowStockList.innerHTML = `
          <div class="empty-state">
            <p>Semua komponen berada di atas batas stok minimum.</p>
          </div>`;
        return;
      }

      el.lowStockList.innerHTML = alerts.map((item) => {
        const st = computeStockStatus(item.stock, item.minStock);
        return `
          <div class="low-stock-row">
            <div class="low-stock-info">
              <span class="low-stock-title">${escapeHtml(item.name)} <span class="mono inv-code">(${escapeHtml(item.id)})</span></span>
              <span class="low-stock-meta">Lokasi: ${escapeHtml(item.location)} | Sisa: ${item.stock} ${escapeHtml(item.unit)} (min ${item.minStock})</span>
            </div>
            <div class="low-stock-actions">
              <span class="status-badge ${statusClass(st)}">${escapeHtml(st)}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-open-detail="${escapeHtml(item.id)}">Detail</button>
            </div>
          </div>`;
      }).join('');
    }

    function renderInventory() {
      const list = filterInventory(state.inventory, state.filters);
      const hasActiveFilter = Boolean(
        state.filters.query.trim() ||
        state.filters.category !== 'ALL' ||
        state.filters.rackId !== 'ALL' ||
        state.filters.status !== 'ALL'
      );

      el.invCountLabel.textContent = `Menampilkan ${list.length} dari ${state.inventory.length} komponen`;
      el.btnClearFilters.hidden = !hasActiveFilter;

      el.viewGridBtn.classList.toggle('is-active', state.viewMode === 'grid');
      el.viewGridBtn.setAttribute('aria-pressed', String(state.viewMode === 'grid'));
      el.viewTableBtn.classList.toggle('is-active', state.viewMode === 'table');
      el.viewTableBtn.setAttribute('aria-pressed', String(state.viewMode === 'table'));

      if (list.length === 0) {
        const reason = state.inventory.length === 0
          ? 'Belum ada komponen tersimpan di inventaris.'
          : 'Tidak ada komponen yang cocok dengan kombinasi pencarian dan filter saat ini.';
        const actionBtn = state.inventory.length === 0
          ? '<button type="button" class="btn btn-primary" data-empty-add="true">+ Tambah Komponen Pertama</button>'
          : '<button type="button" class="btn btn-secondary" data-empty-reset-filter="true">Reset Filter Pencarian</button>';
        el.inventoryContainer.innerHTML = `
          <div class="empty-state">
            <p>${escapeHtml(reason)}</p>
            ${actionBtn}
          </div>`;
        return;
      }

      if (state.viewMode === 'grid') {
        el.inventoryContainer.innerHTML = `<div class="inventory-grid">${list.map((item, idx) => {
          const st = computeStockStatus(item.stock, item.minStock);
          return `
            <article class="inv-card" style="--stagger: ${idx};">
              <div>
                <div class="inv-card-top">
                  <div>
                    <span class="mono inv-code">${escapeHtml(item.id)}</span>
                    <h3 class="inv-title">${escapeHtml(item.name)}</h3>
                    <span class="inv-category">${escapeHtml(item.category)}</span>
                  </div>
                  <span class="status-badge ${statusClass(st)}">${escapeHtml(st)}</span>
                </div>
                <p class="inv-spec">${escapeHtml(item.spec)}</p>
              </div>
              <div>
                <div class="inv-meta-row">
                  <div>
                    <span class="inv-meta-label">Stok</span>
                    <span class="inv-meta-val">${item.stock} ${escapeHtml(item.unit)}</span>
                  </div>
                  <div>
                    <span class="inv-meta-label">Lokasi</span>
                    <span class="inv-meta-val">${escapeHtml(item.location)}</span>
                  </div>
                </div>
                <div class="inv-card-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-open-detail="${escapeHtml(item.id)}">Detail</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-edit-item="${escapeHtml(item.id)}">Edit</button>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-delete-item="${escapeHtml(item.id)}">Hapus</button>
                </div>
              </div>
            </article>`;
        }).join('')}</div>`;
      } else {
        el.inventoryContainer.innerHTML = `
          <div class="table-scroll">
            <table class="inv-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Komponen</th>
                  <th>Kategori</th>
                  <th>Stok</th>
                  <th>Status</th>
                  <th>Lokasi Rak</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((item) => {
                  const st = computeStockStatus(item.stock, item.minStock);
                  return `
                    <tr>
                      <td class="mono inv-code">${escapeHtml(item.id)}</td>
                      <td>
                        <strong>${escapeHtml(item.name)}</strong><br>
                        <span class="inv-category">${escapeHtml(item.spec)}</span>
                      </td>
                      <td>${escapeHtml(item.category)}</td>
                      <td class="mono">${item.stock} ${escapeHtml(item.unit)}</td>
                      <td><span class="status-badge ${statusClass(st)}">${escapeHtml(st)}</span></td>
                      <td class="mono">${escapeHtml(item.location)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-secondary btn-sm" data-open-detail="${escapeHtml(item.id)}">Detail</button>
                          <button type="button" class="btn btn-ghost btn-sm" data-edit-item="${escapeHtml(item.id)}">Edit</button>
                          <button type="button" class="btn btn-danger-outline btn-sm" data-delete-item="${escapeHtml(item.id)}">Hapus</button>
                        </div>
                      </td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>`;
      }
    }

    function renderMembers() {
      const chips = ['ALL'].concat(data.divisions.map((d) => d.id));
      el.divisionChips.innerHTML = chips.map((divId) => {
        const label = divId === 'ALL' ? 'Semua Divisi' : divId;
        const active = state.memberDivision === divId;
        return `<button type="button" class="chip-btn ${active ? 'is-active' : ''}" data-div-filter="${escapeHtml(divId)}" aria-pressed="${active}">${escapeHtml(label)}</button>`;
      }).join('');

      const list = filterMembers(data.initialMembers, state.memberQuery, state.memberDivision);
      el.memberCountLabel.textContent = `Menampilkan ${list.length} dari ${data.initialMembers.length} anggota`;

      if (list.length === 0) {
        el.membersGrid.innerHTML = `
          <div class="empty-state">
            <p>Tidak ada anggota yang cocok dengan pencarian atau filter divisi.</p>
            <button type="button" class="btn btn-secondary" id="btn-reset-member-filter">Tampilkan Semua Anggota</button>
          </div>`;
        return;
      }

      el.membersGrid.innerHTML = list.map((member, idx) => {
        const divMeta = data.divisions.find((d) => d.id === member.division);
        const colorClass = divMeta ? `div-${divMeta.colorToken}` : 'div-cyan';
        const statusCls = member.status === 'Aktif' ? 'status-available' : 'status-low';
        return `
          <article class="member-card" style="--stagger: ${idx};">
            <div class="member-head">
              <div class="avatar-initials" aria-hidden="true">${escapeHtml(member.initials)}</div>
              <div>
                <h3 class="member-name">${escapeHtml(member.name)}</h3>
                <p class="member-role">${escapeHtml(member.role)}</p>
              </div>
            </div>
            <div class="member-badges">
              <span class="div-badge ${colorClass}">${escapeHtml(member.division)}</span>
              <span class="status-badge ${statusCls}">${escapeHtml(member.status)}</span>
            </div>
            <ul class="skill-tags" aria-label="Keahlian utama">
              ${(member.skills || []).map((skill) => `<li class="skill-tag">${escapeHtml(skill)}</li>`).join('')}
            </ul>
          </article>`;
      }).join('');
    }

    function renderRacks() {
      el.rackMapGrid.innerHTML = data.storageRacks.map((rack, idx) => {
        const itemsInRack = state.inventory.filter((i) => i.rackId === rack.id);
        const lowCount = itemsInRack.filter((i) => computeStockStatus(i.stock, i.minStock) !== 'Tersedia').length;
        const selected = state.selectedRackId === rack.id;
        return `
          <button
            type="button"
            class="rack-tile ${selected ? 'is-selected' : ''}"
            data-select-rack="${escapeHtml(rack.id)}"
            aria-pressed="${selected}"
            style="--stagger: ${idx};"
          >
            <div class="rack-tile-head">
              <span class="rack-tile-id">${escapeHtml(rack.id)}</span>
              <span class="rack-tile-count">${itemsInRack.length} item</span>
            </div>
            <span class="rack-tile-name">${escapeHtml(rack.name)}</span>
            <span class="rack-tile-zone">${escapeHtml(rack.zone)}</span>
            <span class="inv-category">${lowCount > 0 ? `${lowCount} item perlu restock` : 'Semua stok aman'}</span>
          </button>`;
      }).join('');

      const activeRack = data.storageRacks.find((r) => r.id === state.selectedRackId) || data.storageRacks[0];
      if (!activeRack) return;

      const rackItems = state.inventory.filter((i) => i.rackId === activeRack.id);
      el.rackInspectorContent.innerHTML = `
        <div class="section-head">
          <div>
            <span class="mono inv-code">${escapeHtml(activeRack.id)}</span>
            <h3>${escapeHtml(activeRack.name)}</h3>
            <p class="section-sub">${escapeHtml(activeRack.description)}</p>
          </div>
        </div>
        ${rackItems.length === 0
          ? `<div class="empty-state"><p>Belum ada komponen terdaftar pada ${escapeHtml(activeRack.name)}.</p></div>`
          : `<ul class="rack-items-list">
              ${rackItems.map((item) => {
                const st = computeStockStatus(item.stock, item.minStock);
                return `
                  <li>
                    <button type="button" class="rack-item-btn" data-open-detail="${escapeHtml(item.id)}">
                      <span>
                        <strong>${escapeHtml(item.name)}</strong><br>
                        <span class="inv-category">${escapeHtml(item.location)}</span>
                      </span>
                      <span class="status-badge ${statusClass(st)}">${item.stock} ${escapeHtml(item.unit)}</span>
                    </button>
                  </li>`;
              }).join('')}
            </ul>`}
        <button type="button" class="btn btn-primary" data-filter-rack-jump="${escapeHtml(activeRack.id)}">
          Filter ${escapeHtml(activeRack.name)} di Inventaris
        </button>`;
    }

    function renderAll() {
      populateFilterSelects();
      renderDashboard();
      renderInventory();
      renderMembers();
      renderRacks();
    }

    /* ==================== MODALS ==================== */

    function openModal(modalEl, triggerEl) {
      state.lastFocusedTrigger = triggerEl || document.activeElement;
      modalEl.hidden = false;
      const focusTarget = modalEl.querySelector('input:not([type="hidden"]), select, button');
      if (focusTarget) focusTarget.focus();
    }

    function closeModal(modalEl) {
      modalEl.hidden = true;
      if (state.lastFocusedTrigger && typeof state.lastFocusedTrigger.focus === 'function') {
        state.lastFocusedTrigger.focus();
      }
      state.lastFocusedTrigger = null;
    }

    function openDetailModal(itemId, triggerEl) {
      const item = state.inventory.find((i) => i.id === itemId);
      if (!item) return;
      state.activeDetailId = item.id;
      const st = computeStockStatus(item.stock, item.minStock);
      const rackMeta = data.storageRacks.find((r) => r.id === item.rackId);

      el.detailModalId.textContent = item.id;
      el.detailModalTitle.textContent = item.name;
      el.detailModalBody.innerHTML = `
        <div class="detail-grid">
          <div class="detail-location-card">
            <div>
              <span class="inv-meta-label">Label Lokasi Penyimpanan</span>
              <strong class="mono">${escapeHtml(item.location)}</strong>
              <div class="inv-category">${rackMeta ? escapeHtml(rackMeta.zone) : ''}</div>
            </div>
            <span class="status-badge ${statusClass(st)}">${escapeHtml(st)}</span>
          </div>
          <dl class="detail-dl">
            <div>
              <dt>Kategori</dt>
              <dd>${escapeHtml(item.category)}</dd>
            </div>
            <div>
              <dt>Jumlah Stok / Batas Minimum</dt>
              <dd class="mono">${item.stock} ${escapeHtml(item.unit)} (minimum ${item.minStock} ${escapeHtml(item.unit)})</dd>
            </div>
            <div>
              <dt>Spesifikasi Teknis</dt>
              <dd>${escapeHtml(item.spec)}</dd>
            </div>
            <div>
              <dt>Catatan Bengkel</dt>
              <dd>${escapeHtml(item.notes || 'Tidak ada catatan tambahan.')}</dd>
            </div>
          </dl>
        </div>`;
      openModal(el.detailModal, triggerEl);
    }

    function openItemFormModal(itemId, triggerEl) {
      el.formError.hidden = true;
      el.formError.textContent = '';

      if (itemId) {
        const item = state.inventory.find((i) => i.id === itemId);
        if (!item) return;
        el.itemModalTitle.textContent = `Edit ${item.name}`;
        el.formOriginalId.value = item.id;
        el.formId.value = item.id;
        el.formCategory.value = item.category;
        el.formName.value = item.name;
        el.formStock.value = String(item.stock);
        el.formMinStock.value = String(item.minStock);
        el.formUnit.value = item.unit;
        el.formRack.value = item.rackId;
        el.formSlot.value = item.slot || '';
        el.formSpec.value = item.spec;
        el.formNotes.value = item.notes || '';
      } else {
        el.itemModalTitle.textContent = 'Tambah Komponen Baru';
        el.itemForm.reset();
        el.formOriginalId.value = '';
        el.formStock.value = '0';
        el.formMinStock.value = '5';
        el.formUnit.value = 'pcs';
        el.formRack.value = data.storageRacks[0]?.id || 'RAK-A';
      }
      openModal(el.itemModal, triggerEl);
    }

    function openConfirmModal(message, onConfirm, triggerEl) {
      el.confirmModalMessage.textContent = message;
      state.confirmAction = onConfirm;
      openModal(el.confirmModal, triggerEl);
    }

    /* ==================== EVENT BINDINGS ==================== */

    el.navButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.nav));
    });

    if (el.brandLink) {
      el.brandLink.addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('dashboard');
      });
    }

    if (el.mobileMenuBtn && el.primaryNav) {
      el.mobileMenuBtn.addEventListener('click', () => {
        const willOpen = !el.primaryNav.classList.contains('is-open');
        setMobileDrawer(willOpen);
      });
    }

    if (el.mobileNavClose) {
      el.mobileNavClose.addEventListener('click', () => setMobileDrawer(false));
    }

    if (el.navBackdrop) {
      el.navBackdrop.addEventListener('click', () => setMobileDrawer(false));
    }

    el.jumpButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.jump;
        if (btn.dataset.filterAlert === 'true') {
          state.filters.status = 'ALERT';
          el.invStatus.value = 'ALERT';
        }
        switchTab(target);
        renderInventory();
      });
    });

    el.invSearch.addEventListener('input', (e) => {
      state.filters.query = e.target.value;
      renderInventory();
    });
    el.invCategory.addEventListener('change', (e) => {
      state.filters.category = e.target.value;
      renderInventory();
    });
    el.invRack.addEventListener('change', (e) => {
      state.filters.rackId = e.target.value;
      renderInventory();
    });
    el.invStatus.addEventListener('change', (e) => {
      state.filters.status = e.target.value;
      renderInventory();
    });

    el.btnClearFilters.addEventListener('click', () => {
      state.filters = { query: '', category: 'ALL', rackId: 'ALL', status: 'ALL' };
      el.invSearch.value = '';
      el.invCategory.value = 'ALL';
      el.invRack.value = 'ALL';
      el.invStatus.value = 'ALL';
      renderInventory();
    });

    el.viewGridBtn.addEventListener('click', () => {
      state.viewMode = 'grid';
      if (storage) storage.setItem(VIEW_MODE_KEY, 'grid');
      renderInventory();
    });
    el.viewTableBtn.addEventListener('click', () => {
      state.viewMode = 'table';
      if (storage) storage.setItem(VIEW_MODE_KEY, 'table');
      renderInventory();
    });

    el.btnAddItem.addEventListener('click', (e) => openItemFormModal(null, e.currentTarget));

    el.btnExportJson.addEventListener('click', () => {
      const jsonText = buildExportPayload(state.inventory);
      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lino-inventory-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('File JSON inventaris berhasil diunduh.');
    });

    el.btnResetData.addEventListener('click', (e) => {
      openConfirmModal(
        'Kembalikan semua data inventaris ke bawaan awal dari js/data.js? Perubahan sementara di browser akan ditimpa.',
        () => {
          state.inventory = cloneList(data.initialInventory);
          if (storage) storage.removeItem(STORAGE_KEY);
          renderAll();
          showToast('Data inventaris dikembalikan ke data awal.');
        },
        e.currentTarget
      );
    });

    el.memberSearch.addEventListener('input', (e) => {
      state.memberQuery = e.target.value;
      renderMembers();
    });

    document.addEventListener('click', (e) => {
      const closeTarget = e.target.closest('[data-close-modal]');
      if (closeTarget) {
        const modal = document.getElementById(closeTarget.dataset.closeModal);
        if (modal) closeModal(modal);
        return;
      }

      if (e.target.classList.contains('modal-backdrop')) {
        closeModal(e.target);
        return;
      }

      const detailBtn = e.target.closest('[data-open-detail]');
      if (detailBtn) {
        openDetailModal(detailBtn.dataset.openDetail, detailBtn);
        return;
      }

      const editBtn = e.target.closest('[data-edit-item]');
      if (editBtn) {
        openItemFormModal(editBtn.dataset.editItem, editBtn);
        return;
      }

      const delBtn = e.target.closest('[data-delete-item]');
      if (delBtn) {
        const id = delBtn.dataset.deleteItem;
        const item = state.inventory.find((i) => i.id === id);
        if (!item) return;
        openConfirmModal(
          `Hapus komponen "${item.name}" (${item.id}) dari penyimpanan lokal?`,
          () => {
            state.inventory = state.inventory.filter((i) => i.id !== id);
            saveInventoryToStorage(storage, state.inventory);
            renderAll();
            showToast(`Komponen ${item.id} dihapus.`);
          },
          delBtn
        );
        return;
      }

      if (e.target.closest('[data-empty-reset-filter]')) {
        el.btnClearFilters.click();
        return;
      }

      if (e.target.closest('[data-empty-add]')) {
        openItemFormModal(null, e.target);
        return;
      }

      const divBtn = e.target.closest('[data-div-filter]');
      if (divBtn) {
        state.memberDivision = divBtn.dataset.divFilter;
        renderMembers();
        return;
      }

      if (e.target.id === 'btn-reset-member-filter') {
        state.memberDivision = 'ALL';
        state.memberQuery = '';
        el.memberSearch.value = '';
        renderMembers();
        return;
      }

      const rackBtn = e.target.closest('[data-select-rack]');
      if (rackBtn) {
        state.selectedRackId = rackBtn.dataset.selectRack;
        renderRacks();
        return;
      }

      const rackJump = e.target.closest('[data-filter-rack-jump]');
      if (rackJump) {
        state.filters.rackId = rackJump.dataset.filterRackJump;
        el.invRack.value = state.filters.rackId;
        switchTab('inventory');
        renderInventory();
      }
    });

    el.detailEditBtn.addEventListener('click', (e) => {
      const id = state.activeDetailId;
      closeModal(el.detailModal);
      if (id) openItemFormModal(id, e.currentTarget);
    });

    el.detailDeleteBtn.addEventListener('click', (e) => {
      const id = state.activeDetailId;
      const item = state.inventory.find((i) => i.id === id);
      if (!item) return;
      closeModal(el.detailModal);
      openConfirmModal(
        `Hapus komponen "${item.name}" (${item.id}) dari penyimpanan lokal?`,
        () => {
          state.inventory = state.inventory.filter((i) => i.id !== id);
          saveInventoryToStorage(storage, state.inventory);
          renderAll();
          showToast(`Komponen ${item.id} dihapus.`);
        },
        e.currentTarget
      );
    });

    el.itemForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const originalId = el.formOriginalId.value.trim();
      const payload = {
        id: el.formId.value.trim(),
        name: el.formName.value.trim(),
        category: el.formCategory.value.trim(),
        stock: Number(el.formStock.value),
        minStock: Number(el.formMinStock.value),
        unit: el.formUnit.value.trim(),
        rackId: el.formRack.value,
        slot: el.formSlot.value.trim(),
        spec: el.formSpec.value.trim(),
        notes: el.formNotes.value.trim()
      };

      const check = validateItemInput(payload, state.inventory, originalId);
      if (check.error) {
        el.formError.textContent = check.error;
        el.formError.hidden = false;
        return;
      }

      const fullItem = {
        ...payload,
        location: `${getRackName(payload.rackId)} - ${payload.slot}`
      };

      if (originalId) {
        state.inventory = state.inventory.map((item) => (item.id === originalId ? fullItem : item));
        showToast(`Komponen ${fullItem.id} diperbarui.`);
      } else {
        state.inventory = [fullItem, ...state.inventory];
        showToast(`Komponen ${fullItem.id} ditambahkan.`);
      }

      saveInventoryToStorage(storage, state.inventory);
      closeModal(el.itemModal);
      renderAll();
    });

    el.confirmAcceptBtn.addEventListener('click', () => {
      const fn = state.confirmAction;
      state.confirmAction = null;
      closeModal(el.confirmModal);
      if (typeof fn === 'function') fn();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.primaryNav && el.primaryNav.classList.contains('is-open')) {
        setMobileDrawer(false);
        return;
      }

      const openModalEl = [el.confirmModal, el.itemModal, el.detailModal].find((m) => m && !m.hidden);
      if (!openModalEl) return;

      if (e.key === 'Escape') {
        closeModal(openModalEl);
        return;
      }

      if (e.key === 'Tab') {
        const focusables = Array.from(
          openModalEl.querySelectorAll('button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]')
        ).filter((node) => node.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    renderAll();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initApp);
  }
})(typeof window !== 'undefined' ? window : globalThis);
