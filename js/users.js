const BTN_SIMPAN_USER_HTML = '<i class="bi bi-save me-1"></i>Simpan User';
const BTN_UPDATE_USER_HTML = '<i class="bi bi-check2-circle me-1"></i>Update User';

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

async function loadUsers() {
  const tbody = document.getElementById('tabel-users');
  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Memuat data...</td></tr>`;

  try {
    const { data, error } = await db
      .from('users')
      .select('id, nama, username, role, nama_dokter, created_at')
      .order('created_at', { ascending: true });

    if (error) throw error;

    if (!data || data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#999;">Belum ada user</td></tr>`;
      return;
    }

    const currentUser = getUser();

    tbody.innerHTML = data.map((d, i) => {
      const safeIdJs   = escapeJsStr(d.id);
      const safeNamaJs = escapeJsStr(d.nama);
      return `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(d.nama)}</td>
        <td>${escapeHtml(d.username)}</td>
        <td>
          <span class="badge ${d.role === 'admin' ? 'badge-blue' : 'badge-green'}">
            ${escapeHtml(d.role)}
          </span>
        </td>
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

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:red;">Gagal memuat data</td></tr>`;
  }
}

async function editUser(id) {
  try {
    const { data, error } = await db.from('users')
      .select('id, nama, username, password, role, nama_dokter')
      .eq('id', id).single();
    if (error || !data) return;

    document.getElementById('nama').value            = data.nama || '';
    document.getElementById('username-baru').value   = data.username || '';
    document.getElementById('password-baru').value   = data.password || '';
    document.getElementById('role').value            = data.role || 'petugas';
    document.getElementById('nama-dokter-user').value = data.nama_dokter || '';

    window.editUserId = id;

    const btn = document.getElementById('btn-simpan');
    btn.innerHTML = BTN_UPDATE_USER_HTML;
    btn.onclick = simpanUser;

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
  document.getElementById('nama').value             = '';
  document.getElementById('username-baru').value    = '';
  document.getElementById('password-baru').value    = '';
  document.getElementById('role').value             = 'petugas';
  document.getElementById('nama-dokter-user').value = '';
  window.editUserId = null;

  const btn = document.getElementById('btn-simpan');
  if (btn) {
    btn.innerHTML = BTN_SIMPAN_USER_HTML;
    btn.onclick = simpanUser;
  }
}

// Jalankan saat halaman dibuka
if (initPage() && cekAdmin()) {
  loadUsers();
}
