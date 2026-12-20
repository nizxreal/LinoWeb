(function () {
  'use strict';

  const KEYS = {
    inventory: 'lino_inventory_v2',
    members: 'lino_members_v2',
    logs: 'lino_logs_v2'
  };

  const VIEW_META = {
    dashboard: { title: 'Overview', sub: 'Ringkasan stok & status bengkel LeoInnovation' },
    inventory: { title: 'Inventaris', sub: 'Kelola komponen, stok minimum, dan posisi rak' },
    racks: { title: 'Peta Rak', sub: 'Distribusi zona & laci penyimpanan bengkel' },
    members: { title: 'Anggota Tim', sub: 'Daftar personel & penanggung jawab lab' },
    activity: { title: 'Log Aktivitas', sub: 'Riwayat mutasi stok & sesi sistem' }
  };

  const data = window.LinoData || {
    storageRacks: [],
    initialInventory: [],
    initialMembers: []
  };

  const state = {
    session: null,
    view: 'dashboard',
    inventory: [],
    members: [],
    logs: [],
    search: '',
    filterCategory: 'ALL',
    filterRack: 'ALL',
    filterStatus: 'ALL'
  };

  const $ = (id) => document.getElementById(id);

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  }

  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage quota errors
    }
  }

  function addLog(message) {
    const entry = {
      id: Date.now(),
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      date: new Date().toLocaleDateString('id-ID'),
      user: state.session ? state.session.username : 'system',
      message
    };
    state.logs.unshift(entry);
    if (state.logs.length > 50) state.logs.length = 50;
    saveJSON(KEYS.logs, state.logs);
  }

  function toast(msg) {
    const box = $('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getStockStatus(item) {
    const stock = Number(item.stock) || 0;
    const min = Number(item.minStock) || 0;
    if (stock <= 0) return { key: 'EMPTY', label: 'Habis', cls: 'status-empty' };
    if (stock <= min) return { key: 'LOW', label: 'Menipis', cls: 'status-low' };
    return { key: 'SAFE', label: 'Aman', cls: 'status-safe' };
  }

  /* ========================================================================
     AUTH GATE
     ======================================================================== */
  function showApp(session) {
    state.session = session;
    $('auth-gate').hidden = true;
    $('app-shell').hidden = false;

    const initials = (session.name || session.username || 'AD')
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    $('user-avatar').textContent = initials;
    $('user-name').textContent = session.name;
    $('user-role').textContent = `${session.role} • ${session.division}`;

    loadState();
    renderAll();
  }

  function showAuth() {
    state.session = null;
    $('app-shell').hidden = true;
    $('auth-gate').hidden = false;
    $('login-password').value = '';
    $('login-error').hidden = true;
  }

  function initAuth() {
    const existing = window.LinoAuth && window.LinoAuth.getSession();
    if (existing) {
      showApp(existing);
    } else {
      showAuth();
    }

    $('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const user = $('login-username').value;
      const pass = $('login-password').value;
      const remember = $('login-remember').checked;
      const res = window.LinoAuth.login(user, pass, remember);
      if (!res.ok) {
        $('login-error').textContent = res.error;
        $('login-error').hidden = false;
        return;
      }
      state.session = res.session;
      loadState();
      addLog(`Login berhasil sebagai ${res.session.name} (${res.session.role})`);
      showApp(res.session);
      toast(`Selamat datang, ${res.session.name}`);
    });

    $('toggle-password').addEventListener('click', () => {
      const inp = $('login-password');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    document.querySelectorAll('.demo-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('login-username').value = btn.dataset.user;
        $('login-password').value = btn.dataset.pass;
        $('login-error').hidden = true;
      });
    });

    $('btn-logout').addEventListener('click', () => {
      addLog('Logout dari sistem');
      window.LinoAuth.logout();
      showAuth();
      toast('Anda telah keluar dari sistem.');
    });
  }

  /* ========================================================================
     STATE & RENDERING
     ======================================================================== */
  function loadState() {
    state.inventory = loadJSON(KEYS.inventory, data.initialInventory || []);
    state.members = loadJSON(KEYS.members, data.initialMembers || []);
    state.logs = loadJSON(KEYS.logs, []);
  }

  function switchView(view) {
    state.view = view;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('is-active', sec.id === `view-${view}`);
    });
    const meta = VIEW_META[view] || VIEW_META.dashboard;
    $('page-title').textContent = meta.title;
    $('page-subtitle').textContent = meta.sub;
    closeMobileSidebar();
  }

  function renderAll() {
    populateFilters();
    renderDashboard();
    renderInventory();
    renderRacks();
    renderMembers();
    renderLogs();
  }

  function populateFilters() {
    const categories = [...new Set(state.inventory.map((i) => i.category).filter(Boolean))].sort();
    const catSel = $('filter-category');
    const prevCat = catSel.value;
    catSel.innerHTML = '<option value="ALL">Semua Kategori</option>' +
      categories.map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
    if (categories.includes(prevCat)) catSel.value = prevCat;

    const racks = data.storageRacks || [];
    const rackSel = $('filter-rack');
    const prevRack = rackSel.value;
    rackSel.innerHTML = '<option value="ALL">Semua Rak</option>' +
      racks.map((r) => `<option value="${escapeHTML(r.id)}">${escapeHTML(r.name)}</option>`).join('');
    if (racks.some((r) => r.id === prevRack)) rackSel.value = prevRack;

    const modalRack = $('item-rack');
    modalRack.innerHTML = racks.map((r) => `<option value="${escapeHTML(r.id)}">${escapeHTML(r.name)} (${escapeHTML(r.zone)})</option>`).join('');
  }

  function renderDashboard() {
    const totalItems = state.inventory.length;
    const totalUnits = state.inventory.reduce((sum, i) => sum + (Number(i.stock) || 0), 0);
    const lowItems = state.inventory.filter((i) => getStockStatus(i).key !== 'SAFE');

    $('kpi-total-items').textContent = totalItems;
    $('kpi-total-units').textContent = totalUnits.toLocaleString('id-ID');
    $('kpi-low-stock').textContent = lowItems.length;
    $('kpi-members').textContent = state.members.length;

    const badge = $('nav-badge-low');
    badge.textContent = lowItems.length;
    badge.hidden = lowItems.length === 0;

    // Low stock list
    const lowBox = $('dashboard-low-list');
    if (lowItems.length === 0) {
      lowBox.innerHTML = '<p class="muted-text">Semua stok komponen dalam kondisi aman.</p>';
    } else {
      lowBox.innerHTML = lowItems.slice(0, 5).map((item) => {
        const st = getStockStatus(item);
        return `
          <div class="low-item">
            <div class="low-item-info">
              <strong>${escapeHTML(item.name)}</strong>
              <span>${escapeHTML(item.location || item.rackId)} • Min: ${item.minStock} ${escapeHTML(item.unit)}</span>
            </div>
            <span class="status-pill ${st.cls}">${item.stock} ${escapeHTML(item.unit)}</span>
          </div>
        `;
      }).join('');
    }

    // Category distribution
    const catMap = {};
    state.inventory.forEach((i) => {
      const c = i.category || 'Lainnya';
      catMap[c] = (catMap[c] || 0) + 1;
    });
    const catBox = $('dashboard-category-bars');
    const entries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
    catBox.innerHTML = entries.map(([cat, count]) => {
      const pct = totalItems ? Math.round((count / totalItems) * 100) : 0;
      return `
        <div>
          <div class="cat-row-head">
            <span>${escapeHTML(cat)}</span>
            <span class="muted-text">${count} item (${pct}%)</span>
          </div>
          <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');

    // Recent logs
    const recentBox = $('dashboard-recent-logs');
    recentBox.innerHTML = state.logs.length
      ? state.logs.slice(0, 4).map(renderLogRow).join('')
      : '<p class="muted-text">Belum ada aktivitas tercatat.</p>';
  }

  function renderInventory() {
    const q = state.search.trim().toLowerCase();
    const filtered = state.inventory.filter((item) => {
      if (state.filterCategory !== 'ALL' && item.category !== state.filterCategory) return false;
      if (state.filterRack !== 'ALL' && item.rackId !== state.filterRack) return false;
      if (state.filterStatus !== 'ALL' && getStockStatus(item).key !== state.filterStatus) return false;
      if (q) {
        const hay = `${item.id} ${item.name} ${item.spec} ${item.category} ${item.location}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('inventory-count').textContent = `${filtered.length} dari ${state.inventory.length} item`;
    const tbody = $('inventory-tbody');

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="muted-text" style="text-align:center;padding:32px;">Tidak ada komponen yang cocok dengan filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((item) => {
      const st = getStockStatus(item);
      return `
        <tr>
          <td><span class="code-badge">${escapeHTML(item.id)}</span></td>
          <td>
            <span class="item-name">${escapeHTML(item.name)}</span>
            <span class="item-spec">${escapeHTML(item.spec || '-')}</span>
          </td>
          <td>${escapeHTML(item.category)}</td>
          <td>${escapeHTML(item.location || `${item.rackId} - ${item.slot}`)}</td>
          <td>
            <div class="stock-stepper">
              <button class="step-btn" data-step="-1" data-id="${escapeHTML(item.id)}" aria-label="Kurangi stok">-</button>
              <span class="stock-num">${item.stock}</span>
              <button class="step-btn" data-step="1" data-id="${escapeHTML(item.id)}" aria-label="Tambah stok">+</button>
            </div>
          </td>
          <td><span class="status-pill ${st.cls}">${st.label}</span></td>
          <td class="text-right">
            <div class="row-actions">
              <button class="icon-btn" data-edit="${escapeHTML(item.id)}" title="Edit">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="icon-btn" data-delete="${escapeHTML(item.id)}" title="Hapus">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderRacks() {
    const racks = data.storageRacks || [];
    $('racks-grid').innerHTML = racks.map((rack) => {
      const itemsInRack = state.inventory.filter((i) => i.rackId === rack.id);
      return `
        <article class="rack-card">
          <div class="rack-head">
            <div>
              <span class="rack-zone">${escapeHTML(rack.zone)}</span>
              <h3>${escapeHTML(rack.name)}</h3>
            </div>
            <span class="code-badge">${itemsInRack.length} item</span>
          </div>
          <p class="rack-desc">${escapeHTML(rack.description)}</p>
          <div class="rack-slots">
            ${(rack.slots || []).map((s) => `<span class="slot-chip">${escapeHTML(s)}</span>`).join('')}
          </div>
        </article>
      `;
    }).join('');
  }

  function renderMembers() {
    $('members-grid').innerHTML = state.members.map((m) => {
      const initials = (m.name || 'AN').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
      return `
        <article class="member-card">
          <div class="member-top">
            <div class="member-avatar">${escapeHTML(initials)}</div>
            <div>
              <h4>${escapeHTML(m.name)}</h4>
              <span class="muted-text">${escapeHTML(m.role)}</span>
            </div>
          </div>
          <div class="rack-slots">
            <span class="slot-chip">${escapeHTML(m.division || 'Lab Member')}</span>
            <span class="slot-chip">${escapeHTML(m.status || 'Aktif')}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderLogRow(log) {
    return `
      <div class="log-row">
        <div>
          <strong>${escapeHTML(log.user)}</strong> — ${escapeHTML(log.message)}
        </div>
        <span class="log-time">${escapeHTML(log.time)}</span>
      </div>
    `;
  }

  function renderLogs() {
    $('full-log-list').innerHTML = state.logs.length
      ? state.logs.map(renderLogRow).join('')
      : '<p class="muted-text">Belum ada aktivitas tercatat.</p>';
  }

  /* ========================================================================
     MODALS & ACTIONS
     ======================================================================== */
  function openModal(id) { $(id).hidden = false; }
  function closeModal(id) { $(id).hidden = true; }

  function openItemModal(item) {
    $('item-edit-id').value = item ? item.id : '';
    $('item-modal-title').textContent = item ? 'Edit Komponen' : 'Tambah Komponen';
    $('item-id').value = item ? item.id : '';
    $('item-id').disabled = Boolean(item);
    $('item-name').value = item ? item.name : '';
    $('item-category').value = item ? item.category : '';
    $('item-stock').value = item ? item.stock : 0;
    $('item-min').value = item ? item.minStock : 5;
    $('item-unit').value = item ? item.unit : 'pcs';
    $('item-rack').value = item && item.rackId ? item.rackId : (data.storageRacks[0]?.id || 'RAK-A');
    $('item-slot').value = item ? item.slot : 'Laci 01';
    $('item-spec').value = item ? (item.spec || '') : '';
    openModal('item-modal');
  }

  function closeMobileSidebar() {
    $('sidebar').classList.remove('is-open');
    $('sidebar-backdrop').hidden = true;
  }

  function bindEvents() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.jump));
    });

    // Mobile sidebar
    $('open-sidebar').addEventListener('click', () => {
      $('sidebar').classList.add('is-open');
      $('sidebar-backdrop').hidden = false;
    });
    $('close-sidebar').addEventListener('click', closeMobileSidebar);
    $('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    // Search & Filters
    $('global-search').addEventListener('input', (e) => {
      state.search = e.target.value;
      if (state.view !== 'inventory' && state.search.trim()) {
        switchView('inventory');
      }
      renderInventory();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        $('global-search').focus();
      }
    });

    $('filter-category').addEventListener('change', (e) => { state.filterCategory = e.target.value; renderInventory(); });
    $('filter-rack').addEventListener('change', (e) => { state.filterRack = e.target.value; renderInventory(); });
    $('filter-status').addEventListener('change', (e) => { state.filterStatus = e.target.value; renderInventory(); });

    // Table actions (stepper, edit, delete)
    $('inventory-tbody').addEventListener('click', (e) => {
      const stepBtn = e.target.closest('[data-step]');
      if (stepBtn) {
        const id = stepBtn.dataset.id;
        const delta = Number(stepBtn.dataset.step);
        const item = state.inventory.find((i) => i.id === id);
        if (!item) return;
        item.stock = Math.max(0, (Number(item.stock) || 0) + delta);
        saveJSON(KEYS.inventory, state.inventory);
        addLog(`Ubah stok ${item.name} (${delta > 0 ? '+1' : '-1'}) → ${item.stock} ${item.unit}`);
        renderAll();
        return;
      }

      const editBtn = e.target.closest('[data-edit]');
      if (editBtn) {
        const item = state.inventory.find((i) => i.id === editBtn.dataset.edit);
        if (item) openItemModal(item);
        return;
      }

      const delBtn = e.target.closest('[data-delete]');
      if (delBtn) {
        const id = delBtn.dataset.delete;
        const item = state.inventory.find((i) => i.id === id);
        if (!item) return;
        state.inventory = state.inventory.filter((i) => i.id !== id);
        saveJSON(KEYS.inventory, state.inventory);
        addLog(`Hapus komponen ${item.name} (${item.id})`);
        renderAll();
        toast(`Komponen ${item.name} dihapus.`);
      }
    });

    // Modals close
    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeModal(el.dataset.closeModal));
    });

    // Add item
    $('btn-add-item').addEventListener('click', () => openItemModal(null));
    $('item-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = $('item-edit-id').value;
      const rackObj = (data.storageRacks || []).find((r) => r.id === $('item-rack').value);
      const rackName = rackObj ? rackObj.name : $('item-rack').value;
      const slot = $('item-slot').value.trim();

      const payload = {
        id: $('item-id').value.trim(),
        name: $('item-name').value.trim(),
        category: $('item-category').value.trim(),
        stock: Number($('item-stock').value) || 0,
        minStock: Number($('item-min').value) || 0,
        unit: $('item-unit').value.trim() || 'pcs',
        rackId: $('item-rack').value,
        slot,
        location: `${rackName} - ${slot}`,
        spec: $('item-spec').value.trim()
      };

      if (editId) {
        const idx = state.inventory.findIndex((i) => i.id === editId);
        if (idx !== -1) state.inventory[idx] = payload;
        addLog(`Perbarui komponen ${payload.name}`);
        toast('Komponen diperbarui.');
      } else {
        if (state.inventory.some((i) => i.id === payload.id)) {
          toast('Kode barang sudah ada!');
          return;
        }
        state.inventory.unshift(payload);
        addLog(`Tambah komponen baru ${payload.name} (${payload.id})`);
        toast('Komponen ditambahkan.');
      }

      saveJSON(KEYS.inventory, state.inventory);
      closeModal('item-modal');
      renderAll();
    });

    // Add member
    $('btn-add-member').addEventListener('click', () => openModal('member-modal'));
    $('member-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const member = {
        name: $('member-name').value.trim(),
        role: $('member-role').value.trim(),
        division: $('member-division').value.trim(),
        status: 'Aktif'
      };
      state.members.push(member);
      saveJSON(KEYS.members, state.members);
      addLog(`Tambah anggota baru: ${member.name}`);
      closeModal('member-modal');
      $('member-form').reset();
      renderAll();
      toast(`Anggota ${member.name} ditambahkan.`);
    });

    // Export JSON
    $('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.inventory, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lino-inventory-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Data inventaris diexport ke JSON.');
    });

    // Reset Demo
    $('btn-reset-data').addEventListener('click', () => {
      state.inventory = structuredClone(data.initialInventory || []);
      state.members = structuredClone(data.initialMembers || []);
      saveJSON(KEYS.inventory, state.inventory);
      saveJSON(KEYS.members, state.members);
      addLog('Reset data ke pengaturan awal');
      renderAll();
      toast('Data dikembalikan ke data awal.');
    });

    // Clear logs
    $('btn-clear-logs').addEventListener('click', () => {
      state.logs = [];
      saveJSON(KEYS.logs, state.logs);
      renderAll();
      toast('Log aktivitas dibersihkan.');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    initAuth();
  });
})();
