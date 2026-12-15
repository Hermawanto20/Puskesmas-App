const _kwAuthorized = initPage();

const BTN_SIMPAN_KW_HTML = '<i class="bi bi-printer me-1"></i>Simpan &amp; Cetak';
const BTN_UPDATE_KW_HTML = '<i class="bi bi-check2-circle me-1"></i>Update Data';

// ==========================================
// WAKTU SEKARANG (WIB)
// ==========================================
function getWaktuSekarang() {
  const wib = getWibNow();
  return {
    tgl   : `${wib.getUTCFullYear()}-${String(wib.getUTCMonth() + 1).padStart(2, '0')}-${String(wib.getUTCDate()).padStart(2, '0')}`,
    jam   : String(wib.getUTCHours()).padStart(2, '0'),
    menit : String(wib.getUTCMinutes()).padStart(2, '0')
  };
}

// ==========================================
// INIT DROPDOWN JAM & MENIT (1x DOM write)
// ==========================================
function initDropdownWaktu() {
  const selJam   = document.getElementById('jam-bayar-jam');
  const selMenit = document.getElementById('jam-bayar-menit');
  if (!selJam || !selMenit) return;

  let jamHtml = '';
  for (let i = 0; i < 24; i++) {
    const val = String(i).padStart(2, '0');
    jamHtml += `<option value="${val}">${val}</option>`;
  }
  selJam.innerHTML = jamHtml;

  let menitHtml = '';
  for (let i = 0; i < 60; i++) {
    const val = String(i).padStart(2, '0');
    menitHtml += `<option value="${val}">${val}</option>`;
  }
  selMenit.innerHTML = menitHtml;
}

// ==========================================
// GET & SET JAM DARI DROPDOWN
// ==========================================
function getJamBayar() {
  const jam   = document.getElementById('jam-bayar-jam').value;
  const menit = document.getElementById('jam-bayar-menit').value;
  return `${jam}:${menit}`;
}

function setJamBayar(jamStr) {
  if (!jamStr) return;
  const parts = jamStr.split(':');
  document.getElementById('jam-bayar-jam').value   = parts[0] || '00';
  document.getElementById('jam-bayar-menit').value = parts[1] || '00';
}

// ==========================================
// AUTO FILL WAKTU DI INPUT
// ==========================================
function autoFillWaktu() {
  const w = getWaktuSekarang();
  document.getElementById('tgl-bayar').value = w.tgl;
  setJamBayar(`${w.jam}:${w.menit}`);
}

// ==========================================
// AUTO FILL JUMLAH BERDASARKAN LAYANAN
// ==========================================
function autoFillJumlah() {
  const layanan     = document.getElementById('layanan').value;
  const inputJumlah = document.getElementById('jumlah');

  const harga = {
    'Pendaftaran KTP Non Depok'  : 20000,
    'Surat Sehat KTP Depok'      : 25000,
    'Surat Sehat KTP Non Depok'  : 45000,
    'Psikolog KTP Depok'         : 30000,
    'Psikolog KTP Non Depok'     : 50000,
  };

  if (harga[layanan] !== undefined) {
    inputJumlah.value            = harga[layanan];
    inputJumlah.readOnly         = true;
    inputJumlah.style.background = '#f1f5f9';
    inputJumlah.style.color      = '#64748b';
  } else {
    inputJumlah.value            = '';
    inputJumlah.readOnly         = false;
    inputJumlah.style.background = '';
    inputJumlah.style.color      = '';
  }
}

// ==========================================
// RESET FORM KWITANSI
// ==========================================
function resetFormKwitansi() {
  document.getElementById('nama').value       = '';
  document.getElementById('ref-surat').value  = '';
  document.getElementById('layanan').value    = '';
  document.getElementById('keterangan').value = '';
  document.getElementById('metode').value     = 'Tunai';

  const inputJumlah            = document.getElementById('jumlah');
  inputJumlah.value            = '';
  inputJumlah.readOnly         = false;
  inputJumlah.style.background = '';
  inputJumlah.style.color      = '';

  // Keluar dari mode edit jika sedang aktif
  if (window.isEditModeKW) {
    window.editNomorKW  = null;
    window.isEditModeKW = false;
    const btn = document.getElementById('btn-simpan');
    if (btn) {
      btn.innerHTML = BTN_SIMPAN_KW_HTML;
      btn.onclick   = simpanKwitansi;
    }
    updatePreviewNomor();
  }

  autoFillWaktu();

  const pesanSukses = document.getElementById('pesan-sukses');
  if (pesanSukses) pesanSukses.style.display = 'none';
}

// ==========================================
// SIMPAN KWITANSI
// ==========================================
async function simpanKwitansi() {
  if (window.isEditModeKW) {
    await updateKW();
    return;
  }

  const nama      = document.getElementById('nama').value.trim();
  const jumlahRaw = document.getElementById('jumlah').value;
  const layanan   = document.getElementById('layanan').value;
  const jumlahInt = parseInt(jumlahRaw, 10);

  if (!nama || !jumlahRaw || !layanan) {
    tampilkanPopup('Nama, jenis layanan, dan jumlah bayar wajib diisi!', 'warning');
    return;
  }

  if (isNaN(jumlahInt) || jumlahInt < 0) {
    tampilkanPopup('Jumlah bayar harus berupa angka valid (minimal 0)!', 'warning');
    return;
  }

  setButtonLoading('btn-simpan', true, 'Menyimpan...');

  try {
    const nomor     = await generateNomorOnline('KW', 'kwitansi');
    const waktu     = getWaktuSekarang();
    const tglBayar  = document.getElementById('tgl-bayar').value || waktu.tgl;
    const jamBayar  = getJamBayar() || `${waktu.jam}:${waktu.menit}`;

    const data = {
      nomor,
      nama,
      ref_surat  : document.getElementById('ref-surat').value  || null,
      layanan,
      jumlah     : jumlahInt,
      metode     : document.getElementById('metode').value     || 'Tunai',
      tgl_bayar  : tglBayar,
      jam_bayar  : jamBayar,
      keterangan : document.getElementById('keterangan').value || null,
      bulan      : getBulanIni(),
      posisi     : getPosisi(),
      petugas    : getNamaUser()
    };

    await simpanKwitansiOnline(data);
    tampilkanPopup('Kwitansi berhasil disimpan!\nNomor: ' + nomor);
    resetFormKwitansi();
    await Promise.all([loadTabelKW(), updatePreviewNomor()]);
  } catch (err) {
    tampilkanPopup('Gagal simpan: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, BTN_SIMPAN_KW_HTML);
  }
}

// ==========================================
// LOAD TABEL
// ==========================================
async function loadTabelKW() {
  const tbody = document.getElementById('tabel-kw');
  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Memuat data...</td></tr>`;

  try {
    const { data, error } = await db
      .from('kwitansi')
      .select('nomor, nama, layanan, jumlah, tgl_bayar, jam_bayar, tanggal')
      .gte('tanggal', getHariIni() + 'T00:00:00+07:00')
      .lte('tanggal', getHariIni() + 'T23:59:59+07:00')
      .order('tanggal', { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#999;">Belum ada data hari ini</td></tr>`;
      return;
    }

    const canDelete = getRole() !== 'pimpinan';
    tbody.innerHTML = data.map(d => {
      const safeNomorJs = escapeJsStr(d.nomor);
      return `
      <tr>
        <td><b>${escapeHtml(d.nomor)}</b></td>
        <td>${escapeHtml(d.nama)}</td>
        <td>${escapeHtml(d.layanan || '-')}</td>
        <td class="text-nowrap fw-semibold text-success">${escapeHtml(formatRupiah(d.jumlah || 0))}</td>
        <td class="text-nowrap">
          ${d.tgl_bayar ? escapeHtml(formatTglSimple(d.tgl_bayar)) : '-'}
          ${d.jam_bayar ? ' ' + escapeHtml(d.jam_bayar) : ''}
        </td>
        <td class="text-nowrap">
          <button onclick="cetakKW('${safeNomorJs}')" class="btn-cetak" title="Cetak">🖨️</button>
          <button onclick="editKW('${safeNomorJs}')" class="btn-edit" title="Edit">✏️</button>
          ${canDelete ? `<button onclick="hapusKW('${safeNomorJs}')" class="btn-hapus" title="Hapus">🗑️</button>` : ''}
        </td>
      </tr>`;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:red;">Gagal memuat data</td></tr>`;
  }
}

// ==========================================
// HAPUS
// ==========================================
async function hapusKW(nomor) {
  tampilkanPopupHapus(
    `Yakin ingin menghapus data ${nomor}?`,
    async () => {
      try {
        const { error } = await db.from('kwitansi').delete().eq('nomor', nomor);
        if (error) throw error;
        tampilkanPopup('Data Kwitansi berhasil dihapus!');
        await Promise.all([loadTabelKW(), updatePreviewNomor()]);
      } catch (err) {
        tampilkanPopup('Gagal hapus: ' + err.message, 'danger');
      }
    }
  );
}

// ==========================================
// EDIT
// ==========================================
async function editKW(nomor) {
  try {
    const { data, error } = await db.from('kwitansi').select('*').eq('nomor', nomor).single();
    if (error || !data) return;

    document.getElementById('nama').value       = data.nama       || '';
    document.getElementById('ref-surat').value  = data.ref_surat  || '';
    document.getElementById('layanan').value    = data.layanan    || '';
    document.getElementById('jumlah').value     = data.jumlah     || '';
    document.getElementById('metode').value     = data.metode     || 'Tunai';
    document.getElementById('tgl-bayar').value  = data.tgl_bayar  || '';
    document.getElementById('keterangan').value = data.keterangan || '';

    setJamBayar(data.jam_bayar || '00:00');

    const inputJumlah            = document.getElementById('jumlah');
    inputJumlah.readOnly         = false;
    inputJumlah.style.background = '';
    inputJumlah.style.color      = '';

    document.getElementById('preview-nomor').textContent = data.nomor;
    window.editNomorKW  = nomor;
    window.isEditModeKW = true;

    const btn     = document.getElementById('btn-simpan');
    btn.innerHTML = BTN_UPDATE_KW_HTML;
    btn.onclick   = updateKW;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    tampilkanPopup('Gagal memuat data edit: ' + err.message, 'danger');
  }
}

// ==========================================
// UPDATE
// ==========================================
async function updateKW() {
  const nama      = document.getElementById('nama').value.trim();
  const jumlahRaw = document.getElementById('jumlah').value;
  const jumlahInt = parseInt(jumlahRaw, 10);

  if (!nama || !jumlahRaw) {
    tampilkanPopup('Nama dan jumlah bayar wajib diisi!', 'warning');
    return;
  }

  if (isNaN(jumlahInt) || jumlahInt < 0) {
    tampilkanPopup('Jumlah bayar harus berupa angka valid (minimal 0)!', 'warning');
    return;
  }

  const data = {
    nama,
    ref_surat  : document.getElementById('ref-surat').value  || null,
    layanan    : document.getElementById('layanan').value    || null,
    jumlah     : jumlahInt,
    metode     : document.getElementById('metode').value     || 'Tunai',
    tgl_bayar  : document.getElementById('tgl-bayar').value  || null,
    jam_bayar  : getJamBayar(),
    keterangan : document.getElementById('keterangan').value || null,
  };

  setButtonLoading('btn-simpan', true, 'Mengupdate...');

  try {
    const { error } = await db.from('kwitansi')
      .update(data).eq('nomor', window.editNomorKW);
    if (error) throw error;

    window.editNomorKW  = null;
    window.isEditModeKW = false;

    const btn   = document.getElementById('btn-simpan');
    btn.onclick = simpanKwitansi;

    resetFormKwitansi();
    await Promise.all([loadTabelKW(), updatePreviewNomor()]);

    tampilkanPopup('Data Kwitansi berhasil diupdate!');
  } catch (err) {
    tampilkanPopup('Gagal update: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, window.isEditModeKW ? BTN_UPDATE_KW_HTML : BTN_SIMPAN_KW_HTML);
  }
}

// ==========================================
// PREVIEW NOMOR
// ==========================================
async function updatePreviewNomor() {
  const el = document.getElementById('preview-nomor');
  if (el) el.textContent = await generateNomorOnline('KW', 'kwitansi');
}

// ==========================================
// CETAK
// ==========================================
async function cetakKW(nomor) {
  const { data } = await db.from('kwitansi')
    .select('nomor, nama, ref_surat, layanan, jumlah, metode, tgl_bayar, jam_bayar')
    .eq('nomor', nomor).single();
  if (!data) return;

  const params = new URLSearchParams({
    nomor    : data.nomor,
    nama     : data.nama,
    refSurat : data.ref_surat || '',
    layanan  : data.layanan   || '',
    jumlah   : data.jumlah    || 0,
    metode   : data.metode    || '',
    tglBayar : data.tgl_bayar || '',
    jamBayar : data.jam_bayar || '',
  });

  window.open('cetak-kwitansi.html?' + params.toString(), '_blank', 'noopener,noreferrer');
}

// ==========================================
// FORMAT TANGGAL SIMPLE
// ==========================================
function formatTglSimple(tgl) {
  return new Date(tgl).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric'
  });
}

// ==========================================
// JALANKAN SAAT HALAMAN DIBUKA
// ==========================================
if (_kwAuthorized) {
  initDropdownWaktu();
  autoFillWaktu();
  Promise.all([updatePreviewNomor(), loadTabelKW()]);
}
