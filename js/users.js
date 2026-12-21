const BTN_SIMPAN_USER_HTML = '<i class="bi bi-save me-1"></i>Simpan User';
const BTN_UPDATE_USER_HTML = '<i class="bi bi-check2-circle me-1"></i>Update User';

let _registeredUsers = [];
let _onlineUserMap   = {};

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

function formatAktifSejak(isoTime) {
  if (!isoTime) return '-';
  const dt = new Date(isoTime);
  if (isNaN(dt.getTime())) return '-';

  const jam = dt.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta'
  }).replace('.', ':');

  const diffMin = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 60000));
  let relatif = 'Baru saja';
  if (diffMin >= 60) {
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    relatif = m > 0 ? `${h} jam ${m} mnt lalu` : `${h} jam lalu`;
  } else if (diffMin >= 1) {
    relatif = `${diffMin} menit lalu`;
  }

  return `${jam} WIB (${relatif})`;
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
    el.innerHTML = '<i class="bi bi-wifi-off"></i><span>Koneksi Terputus</span>';
  } else {
    el.className = 'live-status-pill is-connecting';
    el.innerHTML = '<span class="spinner-border spinner-border-sm" style="width:12px;height:12px;" role="status" aria-hidden="true"></span><span>Menghubungkan Realtime...</span>';
  }
}

function renderLiveUsers(users, status) {
  renderConnectionStatus(status || getPresenceStatus());

  const list = users || getLiveUsersList();
  _onlineUserMap = {};
  list.forEach(u => {
    if (u.username) _onlineUserMap[u.username] = u;
  });

  // Update badge counter & kartu ringkasan
  const total   = list.length;
  const petugas = list.filter(u => u.role === 'petugas').length;
  const admin   = list.filter(u => u.role === 'admin' || u.role === 'pimpinan').length;

  const badgeCount = document.getElementById('badge-live-count');
  if (badgeCount) badgeCount.textContent = total;

  const elTotal   = document.getElementById('live-total');
  const elPetugas = document.getElementById('live-petugas');
  const elAdmin   = document.getElementById('live-admin');
  if (elTotal)   elTotal.textContent   = total;
  if (elPetugas) elPetugas.textContent = petugas;
  if (elAdmin)   elAdmin.textContent   = admin;

  // Render tabel live
  const tbody = document.getElementById('tabel-live-users');
  if (tbody) {
    const currentUser = getUser();

    if (total === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center text-muted py-4">
            <i class="bi bi-person-x fs-4 d-block mb-1 opacity-50"></i>
            Belum ada user yang terdeteksi aktif saat ini
          </td>
        </tr>`;
    } else {
      tbody.innerHTML = list.map((u, i) => {
        const isMe = currentUser && u.username === currentUser.username;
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
                <div class="text-muted" style="font-size:0.75rem;">@${escapeHtml(u.username)}</div>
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
          <td>
            <span class="badge bg-info-subtle text-info-emphasis">
              <i class="bi bi-window me-1"></i>${escapeHtml(u.halaman || '-')}
            </span>
          </td>
          <td class="text-nowrap text-muted small">${escapeHtml(formatAktifSejak(u.online_at))}</td>
          <td>
            <span class="live-status-pill is-online">
              <span class="live-dot"></span>Online
            </span>
          </td>
        </tr>`;
      }).join('');
    }
  }

  // Perbarui kolom status Online/Offline pada tabel Daftar User jika sudah dimuat
  if (_registeredUsers.length > 0) {
    renderTabelUsers(_registeredUsers);
  }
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

  // Cek mode edit atau tambah baru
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
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#999;">Belum ada user</td></tr>`;
    return;
  }

  const currentUser = getUser();

  tbody.innerHTML = data.map((d, i) => {
    const safeIdJs   = escapeJsStr(d.id);
    const safeNamaJs = escapeJsStr(d.nama);
    const liveInfo   = _onlineUserMap[d.username];
    const statusHtml = liveInfo
      ? `<span class="live-status-pill is-online" title="Sedang di ${escapeHtml(liveInfo.halaman)} (${escapeHtml(liveInfo.posisi)})"><span class="live-dot"></span>Online</span>`
      : `<span class="live-status-pill is-offline"><span class="live-dot-offline"></span>Offline</span>`;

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
      <td>${escapeHtml(formatTanggal(d.created_at))}</td>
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
  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;">Memuat data...</td></tr>`;

  try {
    const { data, error } = await db
      .from('users')
      .select('id, nama, username, role, nama_dokter, created_at')
      .order('created_at', { ascending: true });

    if (error) throw error;

    _registeredUsers = data || [];
    renderTabelUsers(_registeredUsers);

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:red;">Gagal memuat data</td></tr>`;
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

    // Pastikan pindah ke tab Kelola User bila dipicu dari tempat lain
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

    // Update localStorage kalau edit akun sendiri (tanpa password)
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

// Perbarui teks durasi relatif ("5 menit lalu") setiap 30 detik
setInterval(() => {
  if (getLiveUsersList().length > 0) {
    renderLiveUsers(getLiveUsersList(), getPresenceStatus());
  }
}, 30000);

// Jalankan saat halaman dibuka
if (initPage() && cekAdmin()) {
  loadUsers();
  renderLiveUsers(getLiveUsersList(), getPresenceStatus());
}
