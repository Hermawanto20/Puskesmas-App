const BTN_SIMPAN_USER_HTML = '<i class="bi bi-save me-1"></i>Simpan User';
const BTN_UPDATE_USER_HTML = '<i class="bi bi-check2-circle me-1"></i>Update User';

let _registeredUsers   = [];
let _onlineUserMap     = {};   // key: username (lowercase) -> presence obj
let _todayActivityMap  = {};   // key: nama petugas (lowercase) -> today activity summary
let _recentActivityMap = {};   // key: nama petugas (lowercase) -> latest activity across recent records
let _totalDocsToday    = 0;

// Cek harus admin
function cekAdmin() {
  const user = getUser();
  if (!user || user.role !== 'admin') {
    tampilkanPopup(
      'Halaman ini hanya dapat diakses oleh Admin.',
      'danger',
      'Akses Ditolak!',
      () => { window.location.href = 'dashboard.html'; }
    );
    return false;
  }
  return true;
}

function normKey(str) {
  return String(str || '').trim().toLowerCase();
}

function getInitials(nama) {
  const parts = String(nama || '?').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getRoleBadgeClass(role) {
  if (role === 'admin') return 'badge-blue';
  if (role === 'pimpinan') return 'badge-red';
  return 'badge-green';
}

function formatWaktuWibRelatif(isoTime) {
  if (!isoTime) return '-';
  const dt = new Date(isoTime);
  if (isNaN(dt.getTime())) return '-';

  const hariIni = getHariIni();
  const dtWib = new Date(dt.getTime() + (7 * 60 * 60 * 1000));
  const dtTgl = `${dtWib.getUTCFullYear()}-${String(dtWib.getUTCMonth() + 1).padStart(2, '0')}-${String(dtWib.getUTCDate()).padStart(2, '0')}`;

  const jam = dt.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta'
  }).replace('.', ':');

  if (dtTgl === hariIni) {
    const diffMin = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 60000));
    let relatif = 'Baru saja';
    if (diffMin >= 60) {
      const h = Math.floor(diffMin / 60);
      const m = diffMin % 60;
      relatif = m > 0 ? `${h} jam ${m} mnt lalu` : `${h} jam lalu`;
    } else if (diffMin >= 1) {
      relatif = `${diffMin} menit lalu`;
    }
    return `Hari ini, ${jam} WIB (${relatif})`;
  }

  const tglStr = dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  });
  return `${tglStr}, ${jam} WIB`;
}

function formatRingkasDokumen(act) {
  if (!act) return '';
  const parts = [];
  if (act.kw > 0) parts.push(`${act.kw} kwitansi`);
  if (act.ss > 0) parts.push(`${act.ss} surat sehat`);
  if (act.sk > 0) parts.push(`${act.sk} surat sakit`);
  return parts.join(', ');
}

// ==========================================
// MUAT AKTIVITAS USER HARI INI & TERAKHIR DARI DATABASE
// ==========================================
async function loadActivityFromDB() {
  const hariIni = getHariIni();
  const dari    = hariIni + 'T00:00:00+07:00';
  const sampai  = hariIni + 'T23:59:59+07:00';

  try {
    const [kwTodayRes, ssTodayRes, skTodayRes, kwRecRes, ssRecRes, skRecRes] = await Promise.all([
      db.from('kwitansi')
        .select('petugas, posisi, tanggal, tgl_bayar, jam_bayar')
        .or(`and(tanggal.gte.${dari},tanggal.lte.${sampai}),tgl_bayar.eq.${hariIni}`),
      db.from('surat_sehat')
        .select('petugas, posisi, tanggal')
        .gte('tanggal', dari)
        .lte('tanggal', sampai),
      db.from('surat_sakit')
        .select('petugas, posisi, tanggal')
        .gte('tanggal', dari)
        .lte('tanggal', sampai),
      db.from('kwitansi')
        .select('petugas, posisi, tanggal')
        .order('tanggal', { ascending: false })
        .limit(120),
      db.from('surat_sehat')
        .select('petugas, posisi, tanggal')
        .order('tanggal', { ascending: false })
        .limit(80),
      db.from('surat_sakit')
        .select('petugas, posisi, tanggal')
        .order('tanggal', { ascending: false })
        .limit(80)
    ]);

    const todayMap = {};
    let totalDocs = 0;

    function addToday(rows, jenisKey, jenisLabel) {
      (rows || []).forEach(r => {
        totalDocs++;
        const key = normKey(r.petugas);
        if (!key) return;
        if (!todayMap[key]) {
          todayMap[key] = {
            nama      : r.petugas.trim(),
            posisi    : r.posisi || '-',
            last_seen : r.tanggal || null,
            last_type : jenisLabel,
            kw: 0, ss: 0, sk: 0, total: 0
          };
        }
        todayMap[key][jenisKey]++;
        todayMap[key].total++;

        if (r.tanggal && (!todayMap[key].last_seen || new Date(r.tanggal) > new Date(todayMap[key].last_seen))) {
          todayMap[key].last_seen = r.tanggal;
          todayMap[key].last_type = jenisLabel;
          if (r.posisi) todayMap[key].posisi = r.posisi;
        }
      });
    }

    addToday(kwTodayRes.data, 'kw', 'Kwitansi');
    addToday(ssTodayRes.data, 'ss', 'Surat Sehat');
    addToday(skTodayRes.data, 'sk', 'Surat Sakit');

    const recentMap = {};
    function addRecent(rows, jenisLabel) {
      (rows || []).forEach(r => {
        const key = normKey(r.petugas);
        if (!key || !r.tanggal) return;
        if (!recentMap[key] || new Date(r.tanggal) > new Date(recentMap[key].last_seen)) {
          recentMap[key] = {
            nama      : r.petugas.trim(),
            posisi    : r.posisi || '-',
            last_seen : r.tanggal,
            last_type : jenisLabel
          };
        }
      });
    }

    addRecent(kwRecRes.data, 'Kwitansi');
    addRecent(ssRecRes.data, 'Surat Sehat');
    addRecent(skRecRes.data, 'Surat Sakit');

    _todayActivityMap  = todayMap;
    _recentActivityMap = recentMap;
    _totalDocsToday    = totalDocs;

    renderLiveUsers(getLiveUsersList(), getPresenceStatus());
  } catch (err) {
    console.error('Gagal memuat aktivitas user:', err);
  }
}

// ==========================================
// RENDER STATUS KONEKSI & USER LIVE AKTIF
// ==========================================
function renderConnectionStatus(status) {
  const el = document.getElementById('live-conn-status');
  if (!el) return;

  if (status === 'SUBSCRIBED') {
    el.className = 'live-status-pill is-online';
    el.innerHTML = '<span class="live-dot"></span><span>Terhubung Realtime</span>';
  } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
    el.className = 'live-status-pill is-error';
    el.innerHTML = '<i class="bi bi-wifi-off"></i><span>Realtime Terputus (Data DB Aktif)</span>';
  } else {
    el.className = 'live-status-pill is-connecting';
    el.innerHTML = '<span class="spinner-border spinner-border-sm" style="width:12px;height:12px;" role="status" aria-hidden="true"></span><span>Menghubungkan Realtime...</span>';
  }
}

function findRegisteredUserByNameOrUsername(nama, username) {
  const nKey = normKey(nama);
  const uKey = normKey(username);
  return _registeredUsers.find(u =>
    (uKey && normKey(u.username) === uKey) ||
    (nKey && normKey(u.nama) === nKey)
  ) || null;
}

function renderLiveUsers(users, status) {
  renderConnectionStatus(status || getPresenceStatus());

  const presenceList = users || getLiveUsersList();
  _onlineUserMap = {};

  // Peta gabungan (deduplikasi berdasarkan username atau nama)
  const mergedMap = new Map();

  // 1. Masukkan semua user yang Online Realtime (WebSocket Presence)
  presenceList.forEach(u => {
    const uKey = normKey(u.username);
    const nKey = normKey(u.nama);
    if (uKey) _onlineUserMap[uKey] = u;
    if (nKey) _onlineUserMap[nKey] = u;

    const todayAct = _todayActivityMap[nKey] || _todayActivityMap[uKey] || null;
    const mapKey   = uKey || nKey;

    mergedMap.set(mapKey, {
      nama       : u.nama,
      username   : u.username,
      role       : u.role,
      posisi     : u.posisi && u.posisi !== '-' ? u.posisi : (todayAct ? todayAct.posisi : '-'),
      halaman    : u.halaman || '-',
      isOnline   : true,
      tab_count  : u.tab_count || 1,
      last_seen  : u.last_seen || u.online_at,
      online_at  : u.online_at,
      todayAct
    });
  });

  // 2. Gabungkan user yang sudah membuat kwitansi/surat HARI INI (meski belum refresh / sudah tutup tab)
  Object.keys(_todayActivityMap).forEach(nKey => {
    const act = _todayActivityMap[nKey];
    const reg = findRegisteredUserByNameOrUsername(act.nama, null);
    const uKey = reg ? normKey(reg.username) : nKey;

    if (mergedMap.has(uKey) || mergedMap.has(nKey)) {
      const existing = mergedMap.get(uKey) || mergedMap.get(nKey);
      if (!existing.todayAct) existing.todayAct = act;
      return;
    }

    mergedMap.set(uKey, {
      nama       : reg ? reg.nama : act.nama,
      username   : reg ? reg.username : '-',
      role       : reg ? reg.role : 'petugas',
      posisi     : act.posisi || '-',
      halaman    : `Terakhir input ${act.last_type}`,
      isOnline   : false,
      tab_count  : 0,
      last_seen  : act.last_seen,
      online_at  : act.last_seen,
      todayAct   : act
    });
  });

  // Urutkan: Online Realtime dulu, lalu waktu aktivitas terbaru
  const combinedList = Array.from(mergedMap.values()).sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return new Date(b.last_seen || 0) - new Date(a.last_seen || 0);
  });

  const onlineCount = combinedList.filter(u => u.isOnline).length;
  const activeCount = combinedList.length;

  const badgeCount = document.getElementById('badge-live-count');
  if (badgeCount) badgeCount.textContent = activeCount;

  const elTotal = document.getElementById('live-total');
  const elToday = document.getElementById('live-today');
  const elDocs  = document.getElementById('live-docs');
  if (elTotal) elTotal.textContent = onlineCount;
  if (elToday) elToday.textContent = activeCount;
  if (elDocs)  elDocs.textContent  = _totalDocsToday;

  const tbody = document.getElementById('tabel-live-users');
  if (tbody) {
    const currentUser = getUser();

    if (combinedList.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center text-muted py-4">
            <i class="bi bi-person-x fs-4 d-block mb-1 opacity-50"></i>
            Belum ada user yang aktif saat ini maupun hari ini
          </td>
        </tr>`;
    } else {
      tbody.innerHTML = combinedList.map((u, i) => {
        const isMe = currentUser && u.username !== '-' && normKey(u.username) === normKey(currentUser.username);
        const docSummary = formatRingkasDokumen(u.todayAct);

        const aktivitasHtml = u.isOnline
          ? `<div>
               <span class="badge bg-info-subtle text-info-emphasis">
                 <i class="bi bi-window me-1"></i>Sedang di ${escapeHtml(u.halaman)}
               </span>
               ${docSummary ? `<div class="text-muted mt-1" style="font-size:0.74rem;"><i class="bi bi-file-earmark-check me-1"></i>Hari ini: ${escapeHtml(docSummary)}</div>` : ''}
             </div>`
          : `<div>
               <span class="badge bg-light text-dark border">
                 <i class="bi bi-pencil-square me-1 text-primary"></i>${escapeHtml(u.halaman)}
               </span>
               ${docSummary ? `<div class="text-muted mt-1" style="font-size:0.74rem;"><i class="bi bi-file-earmark-check me-1"></i>Hari ini: ${escapeHtml(docSummary)}</div>` : ''}
             </div>`;

        const statusBadge = u.isOnline
          ? `<span class="live-status-pill is-online"><span class="live-dot"></span>Online Live</span>`
          : `<span class="live-status-pill is-active-today"><i class="bi bi-clock-history"></i>Aktif Hari Ini</span>`;

        return `
        <tr>
          <td>${i + 1}</td>
          <td>
            <div class="d-flex align-items-center gap-2">
              <div class="live-user-avatar">${escapeHtml(getInitials(u.nama))}</div>
              <div>
                <div class="fw-semibold text-dark d-flex align-items-center gap-1 flex-wrap">
                  <span>${escapeHtml(u.nama)}</span>
                  ${isMe ? '<span class="badge bg-primary-subtle text-primary" style="font-size:0.68rem;">Anda</span>' : ''}
                  ${u.tab_count > 1 ? `<span class="badge bg-secondary-subtle text-secondary" style="font-size:0.68rem;">${u.tab_count} tab</span>` : ''}
                </div>
                <div class="text-muted" style="font-size:0.75rem;">${u.username !== '-' ? '@' + escapeHtml(u.username) : 'Petugas'}</div>
              </div>
            </div>
          </td>
          <td>
            <span class="badge ${getRoleBadgeClass(u.role)}">${escapeHtml(u.role)}</span>
          </td>
          <td>
            <span class="badge bg-light text-dark border">
              <i class="bi bi-geo-alt me-1 text-primary"></i>${escapeHtml(u.posisi || '-')}
            </span>
          </td>
          <td>${aktivitasHtml}</td>
          <td class="text-nowrap text-muted small">${escapeHtml(formatWaktuWibRelatif(u.last_seen))}</td>
          <td>${statusBadge}</td>
        </tr>`;
      }).join('');
    }
  }

  // Perbarui kolom Status & Aktivitas Terakhir pada tabel Daftar User
  if (_registeredUsers.length > 0) {
    renderTabelUsers(_registeredUsers);
  }
}

function refreshLiveMonitoring() {
  reconnectRealtimePresence();
  loadActivityFromDB();
  tampilkanPopup('Memperbarui data user aktif & aktivitas hari ini...', 'info', 'Memuat Ulang');
}

// ==========================================
// CRUD USER
// ==========================================
async function simpanUser() {
  const nama     = document.getElementById('nama').value.trim();
  const username = document.getElementById('username-baru').value.trim();
  const password = document.getElementById('password-baru').value.trim();
  const role     = document.getElementById('role').value;

  if (!nama || !username || !password) {
    tampilkanPopup('Nama, username, dan password wajib diisi!', 'warning');
    return;
  }

  if (window.editUserId) {
    await updateUser(nama, username, password, role);
    return;
  }

  setButtonLoading('btn-simpan', true, 'Menyimpan...');

  try {
    const namaDokter = document.getElementById('nama-dokter-user').value.trim() || null;

    const { error } = await db.from('users').insert([{
      nama,
      username,
      password,
      role,
      nama_dokter: namaDokter
    }]);

    if (error) {
      if (error.message.includes('duplicate')) {
        tampilkanPopup('Username sudah dipakai! Gunakan username lain.', 'warning');
      } else {
        throw error;
      }
      return;
    }

    tampilkanPopup(`User ${nama} berhasil ditambahkan!`);
    resetFormUser();
    await loadUsers();

  } catch (err) {
    tampilkanPopup('Gagal simpan: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, BTN_SIMPAN_USER_HTML);
  }
}

function renderTabelUsers(data) {
  const tbody = document.getElementById('tabel-users');
  if (!tbody) return;

  if (!data || data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#999;">Belum ada user</td></tr>`;
    return;
  }

  const currentUser = getUser();

  tbody.innerHTML = data.map((d, i) => {
    const safeIdJs   = escapeJsStr(d.id);
    const safeNamaJs = escapeJsStr(d.nama);
    const uKey       = normKey(d.username);
    const nKey       = normKey(d.nama);
    const liveInfo   = _onlineUserMap[uKey] || _onlineUserMap[nKey];
    const todayInfo  = _todayActivityMap[nKey] || _todayActivityMap[uKey];
    const recentInfo = _recentActivityMap[nKey] || _recentActivityMap[uKey];

    let statusHtml;
    let lastActiveText = '<span class="text-muted">Belum tercatat</span>';

    if (liveInfo) {
      statusHtml = `<span class="live-status-pill is-online" title="Sedang di ${escapeHtml(liveInfo.halaman)} (${escapeHtml(liveInfo.posisi)})"><span class="live-dot"></span>Online Live</span>`;
      lastActiveText = `<span class="text-success fw-semibold">${escapeHtml(formatWaktuWibRelatif(liveInfo.last_seen || liveInfo.online_at))}</span>`;
    } else if (todayInfo) {
      statusHtml = `<span class="live-status-pill is-active-today" title="Terakhir input ${escapeHtml(todayInfo.last_type)} (${escapeHtml(todayInfo.posisi)})"><i class="bi bi-clock-history"></i>Aktif Hari Ini</span>`;
      lastActiveText = `<span class="text-primary fw-medium">${escapeHtml(formatWaktuWibRelatif(todayInfo.last_seen))}</span>`;
    } else {
      statusHtml = `<span class="live-status-pill is-offline"><span class="live-dot-offline"></span>Offline</span>`;
      if (recentInfo && recentInfo.last_seen) {
        lastActiveText = `<span class="text-muted">${escapeHtml(formatWaktuWibRelatif(recentInfo.last_seen))}</span>`;
      }
    }

    return `
    <tr>
      <td>${i + 1}</td>
      <td>${escapeHtml(d.nama)}</td>
      <td>${escapeHtml(d.username)}</td>
      <td>
        <span class="badge ${getRoleBadgeClass(d.role)}">
          ${escapeHtml(d.role)}
        </span>
      </td>
      <td>${statusHtml}</td>
      <td class="text-nowrap small">${lastActiveText}</td>
      <td class="text-nowrap small text-muted">${escapeHtml(formatTanggal(d.created_at))}</td>
      <td class="text-nowrap">
        <button onclick="editUser('${safeIdJs}')" class="btn-edit" title="Edit">✏️</button>
        ${d.username !== currentUser.username ?
          `<button onclick="hapusUser('${safeIdJs}', '${safeNamaJs}')" class="btn-hapus" title="Hapus">🗑️</button>` :
          `<span style="color:#999; font-size:12px;">Akun aktif</span>`
        }
      </td>
    </tr>`;
  }).join('');
}

async function loadUsers() {
  const tbody = document.getElementById('tabel-users');
  tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;">Memuat data...</td></tr>`;

  try {
    const { data, error } = await db
      .from('users')
      .select('id, nama, username, role, nama_dokter, created_at')
      .order('created_at', { ascending: true });

    if (error) throw error;

    _registeredUsers = data || [];
    renderLiveUsers(getLiveUsersList(), getPresenceStatus());

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:red;">Gagal memuat data</td></tr>`;
  }
}

async function editUser(id) {
  try {
    const { data, error } = await db.from('users')
      .select('id, nama, username, password, role, nama_dokter')
      .eq('id', id).single();
    if (error || !data) return;

    document.getElementById('nama').value              = data.nama || '';
    document.getElementById('username-baru').value     = data.username || '';
    document.getElementById('password-baru').value     = data.password || '';
    document.getElementById('role').value              = data.role || 'petugas';
    document.getElementById('nama-dokter-user').value  = data.nama_dokter || '';

    window.editUserId = id;

    const btn = document.getElementById('btn-simpan');
    btn.innerHTML = BTN_UPDATE_USER_HTML;
    btn.onclick = simpanUser;

    const tabKelola = document.getElementById('tab-kelola-user');
    if (tabKelola && window.bootstrap && bootstrap.Tab) {
      bootstrap.Tab.getOrCreateInstance(tabKelola).show();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    tampilkanPopup('Gagal memuat user: ' + err.message, 'danger');
  }
}

async function updateUser(nama, username, password, role) {
  setButtonLoading('btn-simpan', true, 'Mengupdate...');

  try {
    const namaDokter = document.getElementById('nama-dokter-user').value.trim() || null;

    const { error } = await db.from('users')
      .update({ nama, username, password, role, nama_dokter: namaDokter })
      .eq('id', window.editUserId);

    if (error) throw error;

    const currentUser = getUser();
    if (currentUser && String(currentUser.id) === String(window.editUserId)) {
      setUser({ ...currentUser, nama, username, role, nama_dokter: namaDokter });
      initPage();
    }

    window.editUserId = null;
    resetFormUser();
    await loadUsers();
    tampilkanPopup(`User ${nama} berhasil diupdate!`);

  } catch (err) {
    tampilkanPopup('Gagal update: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, window.editUserId ? BTN_UPDATE_USER_HTML : BTN_SIMPAN_USER_HTML);
  }
}

function hapusUser(id, nama) {
  tampilkanPopupHapus(
    `Yakin ingin menghapus user "${nama}"?`,
    async () => {
      try {
        const { error } = await db.from('users').delete().eq('id', id);
        if (error) throw error;
        tampilkanPopup(`User ${nama} berhasil dihapus!`);
        await loadUsers();
      } catch (err) {
        tampilkanPopup('Gagal hapus: ' + err.message, 'danger');
      }
    }
  );
}

function resetFormUser() {
  document.getElementById('nama').value              = '';
  document.getElementById('username-baru').value     = '';
  document.getElementById('password-baru').value     = '';
  document.getElementById('role').value              = 'petugas';
  document.getElementById('nama-dokter-user').value  = '';
  window.editUserId = null;

  const btn = document.getElementById('btn-simpan');
  if (btn) {
    btn.innerHTML = BTN_SIMPAN_USER_HTML;
    btn.onclick = simpanUser;
  }
}

// Dengarkan pembaruan Realtime Presence dari nomor.js
window.addEventListener('pkm:live-users', (e) => {
  const detail = e.detail || {};
  renderLiveUsers(detail.users, detail.status);
});

// Auto-refresh aktivitas DB & durasi relatif tiap 30 detik
setInterval(() => {
  loadActivityFromDB();
}, 30000);

// Jalankan saat halaman dibuka
if (initPage() && cekAdmin()) {
  Promise.all([loadUsers(), loadActivityFromDB()]);
}
