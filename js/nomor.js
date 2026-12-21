// Generate nomor otomatis format: PREFIX-YYYY-MM-XXXX
function generateNomor(prefix, storageKey) {
  const now = new Date();
  const tahun = now.getFullYear();
  const bulan = String(now.getMonth() + 1).padStart(2, '0');
  const bulanIni = `${tahun}-${bulan}`;

  const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
  const dataBulanIni = data.filter(d => d.bulan === bulanIni);
  const urutan = String(dataBulanIni.length + 1).padStart(4, '0');

  return `${prefix}-${tahun}-${bulan}-${urutan}`;
}

function getWibNow() {
  const now = new Date();
  return new Date(now.getTime() + (7 * 60 * 60 * 1000));
}

function getBulanIni() {
  const wib = getWibNow();
  return `${wib.getUTCFullYear()}-${String(wib.getUTCMonth() + 1).padStart(2, '0')}`;
}

function getHariIni() {
  const wib = getWibNow();
  const tahun = wib.getUTCFullYear();
  const bulan = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const hari  = String(wib.getUTCDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsStr(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;')
    .replace(/\r?\n/g, ' ');
}

function setButtonLoading(btnId, isLoading, loadingText, defaultHtml) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  if (isLoading) {
    btn.dataset.prevHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>${escapeHtml(loadingText || 'Memproses...')}`;
  } else {
    btn.disabled = false;
    btn.innerHTML = defaultHtml || btn.dataset.prevHtml || btn.innerHTML;
  }
}

function formatRupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', minimumFractionDigits: 0
  }).format(angka);
}

function formatTanggal(tgl) {
  const d = new Date(tgl);
  const tanggal = d.toLocaleDateString('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric'
  });
  const jam = d.toLocaleTimeString('id-ID', {
    hour: '2-digit', minute: '2-digit',
    hour12: false
  }).replace('.', ':');
  return `${tanggal}, ${jam}`;
}

function resetForm() {
  document.querySelectorAll('input, textarea, select').forEach(el => {
    el.value = '';
  });
  const pesanSukses = document.getElementById('pesan-sukses');
  if (pesanSukses) pesanSukses.style.display = 'none';
}

async function logout(reason) {
  try {
    if (typeof untrackPresence === 'function') {
      await untrackPresence();
    }
  } catch (e) {}
  sessionStorage.removeItem('pkm_online_at');
  localStorage.removeItem('pkm_last_activity');
  localStorage.removeItem('isLogin');
  localStorage.removeItem('user');
  const suffix = reason === 'idle' ? '?reason=idle' : '';
  window.location.href = 'index.html' + suffix;
}

function ensureToastContainer() {
  let container = document.getElementById('pkm-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'pkm-toast-container';
    container.className = 'toast-container position-fixed top-0 end-0 p-3 pkm-toast-container';
    document.body.appendChild(container);
  }
  return container;
}

function ensureBootstrapModals() {
  if (!document.getElementById('popup-sukses')) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div class="modal fade pkm-modal" id="popup-sukses" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div id="popup-accent" class="pkm-modal-accent accent-success"></div>
            <div class="modal-header align-items-center">
              <div class="d-flex align-items-center gap-3">
                <div id="popup-icon-wrap" class="pkm-modal-icon icon-success">
                  <i id="popup-icon" class="bi bi-check-circle-fill"></i>
                </div>
                <div>
                  <h5 class="modal-title fw-bold mb-0 fs-6" id="popup-title">Berhasil!</h5>
                  <div class="text-muted" style="font-size: 0.76rem;">UPTD Puskesmas Sukmajaya</div>
                </div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button>
            </div>
            <div class="modal-body">
              <div class="pkm-modal-callout" id="popup-msg">Data berhasil disimpan!</div>
            </div>
            <div class="modal-footer">
              <button type="button" id="btn-popup-ok" class="btn btn-pkm-primary px-4" data-bs-dismiss="modal">OK, Mengerti</button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrapper.firstElementChild);
  }

  if (!document.getElementById('popup-hapus')) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div class="modal fade pkm-modal" id="popup-hapus" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="pkm-modal-accent accent-danger"></div>
            <div class="modal-header align-items-center">
              <div class="d-flex align-items-center gap-3">
                <div class="pkm-modal-icon icon-danger">
                  <i class="bi bi-trash3-fill"></i>
                </div>
                <div>
                  <h5 class="modal-title fw-bold mb-0 fs-6 text-danger" id="popup-hapus-title">Konfirmasi Hapus Data</h5>
                  <div class="text-muted" style="font-size: 0.76rem;">Tindakan ini tidak dapat dibatalkan</div>
                </div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button>
            </div>
            <div class="modal-body">
              <div class="pkm-modal-callout callout-danger" id="popup-hapus-msg">Yakin ingin menghapus data ini?</div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-light border px-3" data-bs-dismiss="modal" onclick="tutupPopupHapus()">Batal</button>
              <button type="button" id="btn-hapus-ok" class="btn btn-danger px-4">
                <i class="bi bi-trash3 me-1"></i>Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrapper.firstElementChild);
  }
}

function getNotifConfig(tipe) {
  const map = {
    success: {
      toastClass: 'toast-success',
      accentClass: 'pkm-modal-accent accent-success',
      toastIconClass: 'pkm-toast-icon icon-success',
      modalIconClass: 'pkm-modal-icon icon-success',
      iconClass: 'bi bi-check-circle-fill',
      defaultTitle: 'Berhasil!',
      btnClass: 'btn btn-pkm-primary px-4',
      calloutClass: 'pkm-modal-callout'
    },
    warning: {
      toastClass: 'toast-warning',
      accentClass: 'pkm-modal-accent accent-warning',
      toastIconClass: 'pkm-toast-icon icon-warning',
      modalIconClass: 'pkm-modal-icon icon-warning',
      iconClass: 'bi bi-exclamation-triangle-fill',
      defaultTitle: 'Perhatian!',
      btnClass: 'btn btn-warning text-dark px-4',
      calloutClass: 'pkm-modal-callout'
    },
    danger: {
      toastClass: 'toast-danger',
      accentClass: 'pkm-modal-accent accent-danger',
      toastIconClass: 'pkm-toast-icon icon-danger',
      modalIconClass: 'pkm-modal-icon icon-danger',
      iconClass: 'bi bi-x-circle-fill',
      defaultTitle: 'Terjadi Kesalahan',
      btnClass: 'btn btn-danger px-4',
      calloutClass: 'pkm-modal-callout callout-danger'
    },
    info: {
      toastClass: 'toast-info',
      accentClass: 'pkm-modal-accent accent-info',
      toastIconClass: 'pkm-toast-icon icon-info',
      modalIconClass: 'pkm-modal-icon icon-info',
      iconClass: 'bi bi-info-circle-fill',
      defaultTitle: 'Informasi',
      btnClass: 'btn btn-pkm-primary px-4',
      calloutClass: 'pkm-modal-callout'
    }
  };
  return map[tipe] || map.success;
}

// Notifikasi modern Bootstrap 5:
// - Default (non-blocking): Slide-in Toast di kanan atas dengan progress bar otomatis
// - Jika ada callback onTutup (mis. Akses Ditolak -> redirect): Modal Bootstrap 5 modern
function tampilkanPopup(pesan, tipe = 'success', judul = null, onTutup = null) {
  const cfg = getNotifConfig(tipe);

  // Gunakan Bootstrap 5 Toast untuk notifikasi cepat & modern
  if (typeof onTutup !== 'function' && window.bootstrap && bootstrap.Toast) {
    const container = ensureToastContainer();
    const toastEl = document.createElement('div');
    toastEl.className = `toast pkm-toast ${cfg.toastClass} border-0`;
    toastEl.setAttribute('role', 'alert');
    toastEl.setAttribute('aria-live', 'assertive');
    toastEl.setAttribute('aria-atomic', 'true');

    const safeTitle = judul || cfg.defaultTitle;
    toastEl.innerHTML = `
      <div class="toast-body p-3">
        <div class="d-flex align-items-start gap-3">
          <div class="${cfg.toastIconClass}">
            <i class="${cfg.iconClass}"></i>
          </div>
          <div class="flex-grow-1 min-w-0">
            <div class="d-flex align-items-center justify-content-between gap-2">
              <div class="pkm-toast-title"></div>
              <button type="button" class="btn-close" style="font-size: 0.72rem;" data-bs-dismiss="toast" aria-label="Tutup"></button>
            </div>
            <div class="pkm-toast-msg"></div>
          </div>
        </div>
      </div>
      <div class="pkm-toast-progress"></div>`;

    toastEl.querySelector('.pkm-toast-title').textContent = safeTitle;
    toastEl.querySelector('.pkm-toast-msg').textContent   = pesan;

    container.appendChild(toastEl);

    const toastInstance = new bootstrap.Toast(toastEl, {
      autohide: true,
      delay: 4200
    });

    toastEl.addEventListener('hidden.bs.toast', () => {
      toastEl.remove();
    });

    toastInstance.show();
    return;
  }

  // Fallback / Blocking Modal Bootstrap 5 (untuk redirect atau jika Toast tidak tersedia)
  ensureBootstrapModals();

  const modalEl  = document.getElementById('popup-sukses');
  const accentEl = document.getElementById('popup-accent');
  const iconWrap = document.getElementById('popup-icon-wrap');
  const iconEl   = document.getElementById('popup-icon');
  const titleEl  = document.getElementById('popup-title');
  const msgEl    = document.getElementById('popup-msg');
  const btnOK    = document.getElementById('btn-popup-ok');

  if (accentEl) accentEl.className = cfg.accentClass;
  if (iconWrap) iconWrap.className = cfg.modalIconClass;
  if (iconEl)   iconEl.className   = cfg.iconClass;
  if (titleEl)  titleEl.textContent = judul || cfg.defaultTitle;
  if (msgEl) {
    msgEl.className   = cfg.calloutClass;
    msgEl.textContent = pesan;
  }
  if (btnOK) {
    btnOK.className   = cfg.btnClass;
    btnOK.textContent = 'OK, Mengerti';
    btnOK.onclick     = tutupPopup;
  }

  if (typeof onTutup === 'function') {
    const handleHidden = () => {
      modalEl.removeEventListener('hidden.bs.modal', handleHidden);
      onTutup();
    };
    modalEl.addEventListener('hidden.bs.modal', handleHidden);
  }

  if (window.bootstrap && bootstrap.Modal) {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  } else {
    modalEl.style.display = 'block';
  }
}

function tutupPopup() {
  const modalEl = document.getElementById('popup-sukses');
  if (!modalEl) return;
  if (window.bootstrap && bootstrap.Modal) {
    bootstrap.Modal.getOrCreateInstance(modalEl).hide();
  } else {
    modalEl.style.display = 'none';
  }
}

function tampilkanPopupHapus(pesan, onKonfirmasi) {
  ensureBootstrapModals();

  const modalEl = document.getElementById('popup-hapus');
  const msgEl   = document.getElementById('popup-hapus-msg');
  const btnOk   = document.getElementById('btn-hapus-ok');

  if (msgEl) msgEl.textContent = pesan;
  if (btnOk) {
    btnOk.onclick = function() {
      tutupPopupHapus();
      if (typeof onKonfirmasi === 'function') onKonfirmasi();
    };
  }

  if (window.bootstrap && bootstrap.Modal) {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  } else {
    modalEl.style.display = 'block';
  }
}

function tutupPopupHapus() {
  const modalEl = document.getElementById('popup-hapus');
  if (!modalEl) return;
  if (window.bootstrap && bootstrap.Modal) {
    bootstrap.Modal.getOrCreateInstance(modalEl).hide();
  } else {
    modalEl.style.display = 'none';
  }
}

function initPage() {
  const user = getUser();
  if (!user) {
    window.location.href = 'index.html';
    return false;
  }

  // Cek apakah sesi sudah kadaluarsa (> 30 menit tanpa aktivitas)
  if (isSessionIdleExpired()) {
    logout('idle');
    return false;
  }

  const role = user.role;
  document.documentElement.dataset.role = role || '';

  // Redirect pimpinan kalau buka halaman selain dashboard & laporan
  const halamanSekarang = window.location.pathname.split('/').pop();
  const halamanDiizinkan = ['dashboard.html', 'laporan.html', ''];
  if (role === 'pimpinan' && !halamanDiizinkan.includes(halamanSekarang)) {
    tampilkanPopup(
      'Anda hanya bisa mengakses halaman Dashboard dan Laporan.',
      'danger',
      'Akses Ditolak!',
      () => { window.location.href = 'dashboard.html'; }
    );
    return false;
  }

  // Tampilkan nama user di navbar
  const namaEl = document.getElementById('nama-user');
  if (namaEl) {
    namaEl.textContent = `👤 ${user.nama} | ${user.posisi || '-'} | ${role}`;
  }

  // Sembunyikan menu berdasarkan role
  const menuSuratSehat = document.getElementById('menu-surat-sehat');
  const menuSuratSakit = document.getElementById('menu-surat-sakit');
  const menuKwitansi   = document.getElementById('menu-kwitansi');
  const menuUser       = document.getElementById('menu-user');

  if (role === 'pimpinan') {
    if (menuSuratSehat) menuSuratSehat.style.display = 'none';
    if (menuSuratSakit) menuSuratSakit.style.display = 'none';
    if (menuKwitansi)   menuKwitansi.style.display   = 'none';
    if (menuUser)       menuUser.style.display        = 'none';
  } else if (role !== 'admin') {
    if (menuUser) menuUser.style.display = 'none';
  }

  // Aktifkan auto-logout 30 menit tanpa aktivitas
  initIdleAutoLogout();

  // Aktifkan pelacakan Realtime Presence (user live online)
  initRealtimePresence(user);

  return true;
} // ← tutup initPage

// ==========================================
// AUTO-LOGOUT OTOMATIS 30 MENIT TANPA AKTIVITAS
// ==========================================
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 menit
const IDLE_WARN_MS    = 29 * 60 * 1000; // peringatan di menit ke-29
const IDLE_STORAGE_KEY = 'pkm_last_activity';

let _idleMonitorStarted = false;
let _idleWarnShown      = false;
let _lastActivityWrite  = 0;

function getLastActivityTime() {
  const raw = Number(localStorage.getItem(IDLE_STORAGE_KEY));
  return Number.isFinite(raw) && raw > 0 ? raw : Date.now();
}

function isSessionIdleExpired() {
  const raw = Number(localStorage.getItem(IDLE_STORAGE_KEY));
  if (!Number.isFinite(raw) || raw <= 0) return false;
  return (Date.now() - raw) >= IDLE_TIMEOUT_MS;
}

function recordUserActivity(force = false) {
  if (!force && isSessionIdleExpired()) {
    logout('idle');
    return;
  }
  const now = Date.now();
  if (!force && (now - _lastActivityWrite) < 5000) return;
  _lastActivityWrite = now;
  _idleWarnShown = false;
  try {
    localStorage.setItem(IDLE_STORAGE_KEY, String(now));
  } catch (e) {}
}

function checkIdleTimeout() {
  if (!getUser()) return;
  const elapsed = Date.now() - getLastActivityTime();

  if (elapsed >= IDLE_TIMEOUT_MS) {
    logout('idle');
    return;
  }

  if (elapsed >= IDLE_WARN_MS && !_idleWarnShown) {
    _idleWarnShown = true;
    tampilkanPopup(
      'Sesi akan logout otomatis dalam 1 menit karena tidak ada aktivitas. Gerakkan mouse atau tekan tombol untuk tetap masuk.',
      'warning',
      'Sesi Hampir Berakhir'
    );
  }
}

function initIdleAutoLogout() {
  if (_idleMonitorStarted) return;
  _idleMonitorStarted = true;

  // Catat waktu aktivitas awal halaman ini
  recordUserActivity(true);

  const activityEvents = [
    'mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click', 'input', 'change'
  ];
  activityEvents.forEach(evt => {
    window.addEventListener(evt, () => recordUserActivity(false), { passive: true });
  });

  // Sinkronisasi antar tab: jika tab lain logout atau aktif, ikut ter-update
  window.addEventListener('storage', (e) => {
    if (e.key === 'user' && !e.newValue) {
      window.location.href = 'index.html';
    } else if (e.key === IDLE_STORAGE_KEY) {
      _idleWarnShown = false;
    }
  });

  // Cek berkala setiap 15 detik + saat tab/komputer bangun dari sleep
  setInterval(checkIdleTimeout, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkIdleTimeout();
  });
  window.addEventListener('focus', checkIdleTimeout);
}

// ==========================================
// SUPABASE REALTIME PRESENCE (USER LIVE AKTIF)
// ==========================================
let _presenceChannel   = null;
let _presenceHeartbeat = null;
let _presenceStatus    = 'CONNECTING';
let _liveUsersList     = [];

function getNamaHalamanSekarang() {
  const file = (window.location.pathname.split('/').pop() || 'dashboard.html').toLowerCase();
  const map = {
    'dashboard.html'   : 'Dashboard',
    'surat-sehat.html' : 'Surat Sehat',
    'surat-sakit.html' : 'Surat Sakit',
    'kwitansi.html'    : 'Kwitansi',
    'laporan.html'     : 'Laporan',
    'users.html'       : 'Manajemen Users'
  };
  return map[file] || 'Dashboard';
}

function getLiveUsersList() {
  return _liveUsersList.slice();
}

function getPresenceStatus() {
  return _presenceStatus;
}

function notifyLiveUsersListeners() {
  window.dispatchEvent(new CustomEvent('pkm:live-users', {
    detail: { users: getLiveUsersList(), status: _presenceStatus }
  }));
}

function parsePresenceState(state) {
  const list = [];
  if (!state) return list;

  Object.keys(state).forEach(key => {
    const entries = state[key] || [];
    if (entries.length === 0) return;

    // Ambil entri paling baru untuk user ini
    const sorted = entries.slice().sort((a, b) =>
      new Date(b.last_seen || b.online_at || 0) - new Date(a.last_seen || a.online_at || 0)
    );
    const latest = sorted[0];
    const earliestOnline = entries.reduce((min, item) => {
      const t = item.online_at || item.last_seen;
      if (!t) return min;
      return !min || new Date(t) < new Date(min) ? t : min;
    }, latest.online_at || latest.last_seen || null);

    list.push({
      id        : latest.id || key,
      nama      : latest.nama || key,
      username  : latest.username || key,
      role      : latest.role || 'petugas',
      posisi    : latest.posisi || '-',
      halaman   : latest.halaman || '-',
      online_at : earliestOnline,
      last_seen : latest.last_seen || earliestOnline,
      tab_count : entries.length
    });
  });

  // Urutkan berdasarkan waktu aktivitas terbaru
  list.sort((a, b) => new Date(b.last_seen || 0) - new Date(a.last_seen || 0));
  return list;
}

function buildPresencePayload(user, onlineAt) {
  const presenceKey = user.username || String(user.id || 'guest');
  return {
    id        : user.id || null,
    nama      : user.nama || presenceKey,
    username  : user.username || presenceKey,
    role      : user.role || 'petugas',
    posisi    : user.posisi || '-',
    halaman   : getNamaHalamanSekarang(),
    online_at : onlineAt,
    last_seen : new Date().toISOString()
  };
}

function initRealtimePresence(user) {
  if (!user || typeof db === 'undefined' || !db.channel) return;
  if (_presenceChannel) return;

  const presenceKey = user.username || String(user.id || 'guest');
  let onlineAt = sessionStorage.getItem('pkm_online_at');
  if (!onlineAt) {
    onlineAt = new Date().toISOString();
    sessionStorage.setItem('pkm_online_at', onlineAt);
  }

  _presenceStatus = 'CONNECTING';
  notifyLiveUsersListeners();

  _presenceChannel = db.channel('pkm-online-users', {
    config: {
      presence: { key: presenceKey }
    }
  });

  _presenceChannel
    .on('presence', { event: 'sync' }, () => {
      _liveUsersList = parsePresenceState(_presenceChannel.presenceState());
      notifyLiveUsersListeners();
    })
    .on('presence', { event: 'join' }, () => {
      _liveUsersList = parsePresenceState(_presenceChannel.presenceState());
      notifyLiveUsersListeners();
    })
    .on('presence', { event: 'leave' }, () => {
      _liveUsersList = parsePresenceState(_presenceChannel.presenceState());
      notifyLiveUsersListeners();
    })
    .subscribe(async (status) => {
      _presenceStatus = status;
      if (status === 'SUBSCRIBED') {
        try {
          await _presenceChannel.track(buildPresencePayload(user, onlineAt));
        } catch (err) {
          console.error('Gagal track presence:', err);
        }
      }
      notifyLiveUsersListeners();
    });

  // Heartbeat tiap 60 detik saat tab aktif
  if (_presenceHeartbeat) clearInterval(_presenceHeartbeat);
  _presenceHeartbeat = setInterval(() => {
    if (_presenceChannel && _presenceStatus === 'SUBSCRIBED' && document.visibilityState === 'visible') {
      const current = getUser() || user;
      _presenceChannel.track(buildPresencePayload(current, onlineAt)).catch(() => {});
    }
  }, 60000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && _presenceChannel && _presenceStatus === 'SUBSCRIBED') {
      const current = getUser() || user;
      _presenceChannel.track(buildPresencePayload(current, onlineAt)).catch(() => {});
    }
  });

  window.addEventListener('pagehide', () => {
    if (_presenceChannel) {
      try { _presenceChannel.untrack(); } catch (e) {}
    }
  });
}

async function untrackPresence() {
  if (_presenceHeartbeat) {
    clearInterval(_presenceHeartbeat);
    _presenceHeartbeat = null;
  }
  if (!_presenceChannel) return;
  try {
    await _presenceChannel.untrack();
    await db.removeChannel(_presenceChannel);
  } catch (e) {}
  _presenceChannel = null;
}

function reconnectRealtimePresence() {
  const user = getUser();
  if (!user) return;
  if (_presenceHeartbeat) {
    clearInterval(_presenceHeartbeat);
    _presenceHeartbeat = null;
  }
  if (_presenceChannel) {
    try { db.removeChannel(_presenceChannel); } catch (e) {}
    _presenceChannel = null;
  }
  initRealtimePresence(user);
}

function getNamaDokter() {
  const user = getUser();
  return user ? user.nama_dokter || '' : '';
}

let _cachedDokterList = null;

async function loadDokter(forceRefresh = false) {
  const selectDokter = document.getElementById('dokter');
  if (!selectDokter) return;

  try {
    if (!_cachedDokterList || forceRefresh) {
      const { data, error } = await db
        .from('users')
        .select('nama_dokter')
        .not('nama_dokter', 'is', null)
        .neq('nama_dokter', '');

      if (error) throw error;
      _cachedDokterList = [...new Set((data || []).map(d => d.nama_dokter))];
    }

    selectDokter.innerHTML = '<option value="">-- Pilih Dokter --</option>';

    _cachedDokterList.forEach(nama => {
      const option = document.createElement('option');
      option.value = nama;
      option.textContent = nama;
      selectDokter.appendChild(option);
    });

    const namaDokterLogin = getNamaDokter();
    if (namaDokterLogin) {
      selectDokter.value = namaDokterLogin;
    }

  } catch (err) {
    console.error('Gagal load dokter:', err);
  }
}