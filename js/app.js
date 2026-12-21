// Cek login
function cekLogin() {
  const user = getUser();
  if (!user) {
    window.location.href = 'index.html';
  }
}

// Simpan user ke localStorage
function setUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

// Ambil user dari localStorage
function getUser() {
  return JSON.parse(localStorage.getItem('user') || 'null');
}

// Ambil role user
function getRole() {
  const user = getUser();
  return user ? user.role : null;
}

// Ambil posisi user
function getPosisi() {
  const user = getUser();
  return user ? user.posisi : null;
}

// Ambil nama user
function getNamaUser() {
  const user = getUser();
  return user ? user.nama : null;
}

// Logout
function logout(reason) {
  localStorage.removeItem('user');
  localStorage.removeItem('isLogin');
  localStorage.removeItem('pkm_last_activity');
  sessionStorage.removeItem('pkm_online_at');
  const suffix = reason === 'idle' ? '?reason=idle' : '';
  window.location.href = 'index.html' + suffix;
}

// Toast modern untuk halaman Login
function tampilkanLoginNotif(pesan, tipe = 'danger') {
  const errEl = document.getElementById('error-msg');
  if (errEl) {
    errEl.textContent = pesan;
    errEl.style.display = 'block';
  }

  if (window.bootstrap && bootstrap.Toast) {
    let container = document.getElementById('pkm-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'pkm-toast-container';
      container.className = 'toast-container position-fixed top-0 end-0 p-3 pkm-toast-container';
      document.body.appendChild(container);
    }

    const isWarn = tipe === 'warning';
    const toastEl = document.createElement('div');
    toastEl.className = `toast pkm-toast ${isWarn ? 'toast-warning' : 'toast-danger'} border-0`;
    toastEl.setAttribute('role', 'alert');
    toastEl.innerHTML = `
      <div class="toast-body p-3">
        <div class="d-flex align-items-start gap-3">
          <div class="pkm-toast-icon ${isWarn ? 'icon-warning' : 'icon-danger'}">
            <i class="bi ${isWarn ? 'bi-exclamation-triangle-fill' : 'bi-x-circle-fill'}"></i>
          </div>
          <div class="flex-grow-1 min-w-0">
            <div class="d-flex align-items-center justify-content-between gap-2">
              <div class="pkm-toast-title">${isWarn ? 'Perhatian!' : 'Login Gagal'}</div>
              <button type="button" class="btn-close" style="font-size: 0.72rem;" data-bs-dismiss="toast" aria-label="Tutup"></button>
            </div>
            <div class="pkm-toast-msg"></div>
          </div>
        </div>
      </div>
      <div class="pkm-toast-progress"></div>`;

    toastEl.querySelector('.pkm-toast-msg').textContent = pesan;
    container.appendChild(toastEl);

    const toast = new bootstrap.Toast(toastEl, { autohide: true, delay: 4200 });
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    toast.show();
  }
}

// Login
let _isLoggingIn = false;

async function login() {
  const usernameEl = document.getElementById('username');
  const passwordEl = document.getElementById('password');
  const posisiEl   = document.getElementById('posisi');
  if (!usernameEl || !passwordEl || !posisiEl || _isLoggingIn) return;

  const username = usernameEl.value.trim();
  const password = passwordEl.value.trim();
  const posisi   = posisiEl.value;

  if (!username || !password) {
    tampilkanLoginNotif('Username dan password wajib diisi!', 'warning');
    return;
  }

  if (!posisi) {
    tampilkanLoginNotif('Pilih posisi tugas terlebih dahulu!', 'warning');
    return;
  }

  _isLoggingIn = true;
  const loginBtn = document.querySelector('.login-form-panel .btn-pkm-primary');
  const prevBtnHtml = loginBtn ? loginBtn.innerHTML : '';
  if (loginBtn) {
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Memproses...';
  }

  try {
    const { data, error } = await db
      .from('users')
      .select('id, nama, username, role, nama_dokter')
      .eq('username', username)
      .eq('password', password)
      .single();

    if (error || !data) {
      tampilkanLoginNotif('Username atau password salah!', 'danger');
      return;
    }

    // Simpan profil user tanpa password ke localStorage & catat aktivitas awal
    setUser({ ...data, posisi });
    localStorage.setItem('pkm_last_activity', String(Date.now()));
    window.location.href = 'dashboard.html';

  } catch (err) {
    tampilkanLoginNotif('Gagal login: ' + err.message, 'danger');
  } finally {
    _isLoggingIn = false;
    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.innerHTML = prevBtnHtml;
    }
  }
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && document.getElementById('username')) {
    login();
  }
});

// Tampilkan pesan jika baru saja logout otomatis karena idle 30 menit
(function cekPesanIdleLogout() {
  if (!document.getElementById('username')) return;
  const params = new URLSearchParams(window.location.search);
  if (params.get('reason') === 'idle') {
    tampilkanLoginNotif(
      'Sesi Anda berakhir otomatis karena tidak ada aktivitas selama 30 menit. Silakan login kembali.',
      'warning'
    );
    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (e) {}
  }
})();