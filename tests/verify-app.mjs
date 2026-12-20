import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();

function loadDataModule() {
  const dataPath = path.join(root, 'js', 'data.js');
  assert.ok(fs.existsSync(dataPath), 'js/data.js harus ada');
  const code = fs.readFileSync(dataPath, 'utf8');
  const sandbox = { window: {}, globalThis: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox.window.LINO_DATA;
}

function testDataLayer() {
  const data = loadDataModule();
  assert.ok(data, 'window.LINO_DATA harus terdefinisi');
  assert.equal(data.labInfo.shortName, 'LINO');
  assert.ok(data.labInfo.fullName.includes('LeoInnovation'), 'fullName harus memuat LeoInnovation');

  assert.ok(Array.isArray(data.initialInventory) && data.initialInventory.length >= 16, 'minimal 16 komponen awal realistis');
  const joinedNames = data.initialInventory.map((i) => i.name.toLowerCase()).join(' | ');
  for (const kw of ['1n4007', '1n4148', 'led', '220', '1k', '10k', 'kapasitor', 'kabel', 'esp32', 'ultrasonic', 'relay', 'dht22', 'baut m3', 'mur', 'servo', 'roda']) {
    assert.ok(joinedNames.includes(kw), `komponen awal harus mencakup "${kw}"`);
  }

  const rackIds = new Set(data.storageRacks.map((r) => r.id));
  for (const item of data.initialInventory) {
    assert.ok(item.id && item.name && item.category && item.unit && item.spec && item.location && item.rackId, `field wajib kurang pada ${item.id}`);
    assert.equal(typeof item.stock, 'number');
    assert.equal(typeof item.minStock, 'number');
    assert.ok(rackIds.has(item.rackId), `rackId ${item.rackId} tidak ditemukan di storageRacks`);
  }

  const divisions = new Set(data.initialMembers.map((m) => m.division));
  for (const div of ['Elektro', 'Mekanik', 'Pemrograman/IoT', 'Desain/3D', 'Logistik/Manajemen']) {
    assert.ok(divisions.has(div), `divisi ${div} harus ada di initialMembers`);
  }

  for (const file of ['js/data.js', 'README.md']) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.ok(!content.includes('\u2014'), `${file} tidak boleh mengandung em dash`);
  }

  console.log('Task 1 data checks: PASS');
}

function testHtmlAndCss() {
  const htmlPath = path.join(root, 'index.html');
  const cssPath = path.join(root, 'css', 'style.css');
  assert.ok(fs.existsSync(htmlPath), 'index.html harus ada');
  assert.ok(fs.existsSync(cssPath), 'css/style.css harus ada');

  const html = fs.readFileSync(htmlPath, 'utf8');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(!html.includes('\u2014'), 'index.html tidak boleh mengandung em dash');
  assert.ok(!css.includes('\u2014'), 'css/style.css tidak boleh mengandung em dash');
  assert.ok(html.includes('<html lang="id">'), 'harus memiliki lang="id"');
  assert.ok(!/user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i.test(html), 'tidak boleh memblokir zoom');
  assert.ok(html.includes('href="./css/style.css"'), 'harus memakai relative path ./css/style.css');
  assert.ok(html.includes('src="./js/data.js"'), 'harus memakai relative path ./js/data.js');
  assert.ok(html.includes('src="./js/app.js"'), 'harus memakai relative path ./js/app.js');

  const h1Matches = html.match(/<h1[\s>]/gi) || [];
  assert.equal(h1Matches.length, 1, 'dokumen harus memiliki tepat 1 tag <h1>');

  for (const landmark of ['<header', '<nav', '<main', '<footer']) {
    assert.ok(html.includes(landmark), `landmark ${landmark} harus ada`);
  }

  for (const viewId of ['view-dashboard', 'view-inventory', 'view-members', 'view-racks']) {
    assert.ok(html.includes(`id="${viewId}"`), `section ${viewId} harus ada`);
  }

  assert.ok(css.includes('prefers-reduced-motion'), 'CSS harus menghormati prefers-reduced-motion');
  assert.ok(css.includes(':focus-visible'), 'CSS harus memiliki aturan :focus-visible');
  assert.ok(css.includes('cursor: pointer'), 'CSS base harus mengatur cursor: pointer');
  assert.ok(css.includes('backdrop-filter'), 'CSS harus memakai glassmorphism backdrop-filter');
  assert.ok(css.includes('radial-gradient'), 'CSS harus memiliki radial ambient glow');
  assert.ok(css.includes('@keyframes cardReveal') || css.includes('@keyframes pcbDrift'), 'CSS harus memiliki animasi keyframes');
  assert.ok(html.includes('id="nav-backdrop"'), 'index.html harus memiliki backdrop overlay untuk drawer mobile');
  assert.ok(html.includes('id="mobile-nav-close"'), 'index.html harus memiliki tombol tutup drawer mobile');

  console.log('Task 2 HTML & CSS checks: PASS');
}

function loadAppCore() {
  const data = loadDataModule();
  const appPath = path.join(root, 'js', 'app.js');
  assert.ok(fs.existsSync(appPath), 'js/app.js harus ada');
  const appCode = fs.readFileSync(appPath, 'utf8');
  assert.ok(!appCode.includes('\u2014'), 'js/app.js tidak boleh mengandung em dash');

  const sandbox = {
    window: { LINO_DATA: data },
    document: { addEventListener: () => {} },
    localStorage: {
      _store: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
      setItem(k, v) { this._store[k] = String(v); },
      removeItem(k) { delete this._store[k]; }
    },
    console
  };
  sandbox.window.localStorage = sandbox.localStorage;
  vm.createContext(sandbox);
  vm.runInContext(appCode, sandbox);
  return { core: sandbox.window.LINO_CORE, data, storage: sandbox.localStorage };
}

function testAppCore() {
  const { core, data, storage } = loadAppCore();
  assert.ok(core, 'window.LINO_CORE harus tersedia untuk test');

  // 1. Status stok
  assert.equal(core.computeStockStatus(0, 5), 'Habis');
  assert.equal(core.computeStockStatus(5, 5), 'Menipis');
  assert.equal(core.computeStockStatus(6, 5), 'Tersedia');

  // 2. Escape HTML (XSS safety)
  const escaped = core.escapeHtml('<script>alert("x")</script>');
  assert.ok(!escaped.includes('<script>'), 'escapeHtml harus menetralkan tag script');

  // 3. Fallback localStorage korup
  storage.setItem(core.STORAGE_KEY, '{corrupt json');
  const fallbackList = core.loadInventoryFromStorage(storage, data.initialInventory);
  assert.equal(fallbackList.length, data.initialInventory.length);

  // 4. Filter gabungan termasuk hasil kosong dan ALERT
  const filteredEsp = core.filterInventory(fallbackList, { query: 'devkit', category: 'ALL', rackId: 'RAK-B', status: 'ALL' });
  assert.equal(filteredEsp.length, 1);
  assert.equal(filteredEsp[0].id, 'MD-MCU-011');

  const filteredAlert = core.filterInventory(fallbackList, { query: '', category: 'ALL', rackId: 'ALL', status: 'ALERT' });
  assert.ok(filteredAlert.some((i) => i.stock === 0) && filteredAlert.some((i) => i.stock > 0), 'filter ALERT harus mencakup Menipis dan Habis');

  const filteredEmpty = core.filterInventory(fallbackList, { query: 'komponen-tidak-ada', category: 'ALL', rackId: 'ALL', status: 'ALL' });
  assert.equal(filteredEmpty.length, 0);

  // 5. Ringkasan metrik dashboard
  const summary = core.computeSummary(fallbackList, data.storageRacks, data.initialMembers);
  assert.equal(summary.totalTypes, data.initialInventory.length);
  assert.ok(summary.totalUnits > 0);
  assert.ok(summary.lowOrEmptyCount >= 4);
  assert.equal(summary.activeMembers, 5);

  // 6. Export JSON payload valid
  const exported = JSON.parse(core.buildExportPayload(fallbackList));
  assert.equal(exported.lab, 'LeoInnovation (LINO)');
  assert.equal(exported.items.length, fallbackList.length);

  // 7. Validasi form item
  const invalidNeg = core.validateItemInput({ id: 'X-1', name: 'Test', category: 'Komponen Pasif', stock: -1, minStock: 2, unit: 'pcs', rackId: 'RAK-A', slot: 'Laci 01', spec: 'Test' }, fallbackList, '');
  assert.ok(invalidNeg.error, 'stok negatif harus ditolak');

  const dupId = core.validateItemInput({ id: 'EL-DIO-001', name: 'Duplikat', category: 'Komponen Pasif', stock: 5, minStock: 2, unit: 'pcs', rackId: 'RAK-A', slot: 'Laci 01', spec: 'Test' }, fallbackList, '');
  assert.ok(dupId.error, 'ID duplikat saat tambah baru harus ditolak');

  const validNew = core.validateItemInput({ id: 'EL-NEW-099', name: 'MOSFET IRLZ44N', category: 'Komponen Pasif', stock: 10, minStock: 3, unit: 'pcs', rackId: 'RAK-A', slot: 'Laci 01', spec: '55V 47A' }, fallbackList, '');
  assert.equal(validNew.error, null);

  console.log('Task 3 app core checks: PASS');
}

testDataLayer();
testHtmlAndCss();
testAppCore();
