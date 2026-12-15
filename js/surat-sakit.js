const _skAuthorized = initPage();

const BTN_SIMPAN_SK_HTML = '<i class="bi bi-printer me-1"></i>Simpan &amp; Cetak';
const BTN_UPDATE_SK_HTML = '<i class="bi bi-check2-circle me-1"></i>Update Data';

// ==========================================
// AUTO FILL TANGGAL SEKARANG
// ==========================================
function autoFillTanggal() {
  const hari = getHariIni();
  document.getElementById('tgl-mulai').value   = hari;
  document.getElementById('tgl-selesai').value = hari;
  hitungLamaIstirahat();
}

// ==========================================
// HITUNG LAMA ISTIRAHAT OTOMATIS
// ==========================================
function hitungLamaIstirahat() {
  const tglMulai   = document.getElementById('tgl-mulai').value;
  const tglSelesai = document.getElementById('tgl-selesai').value;
  const inputLama  = document.getElementById('lama-sakit');

  if (!tglMulai || !tglSelesai) {
    inputLama.value = '';
    return;
  }

  const mulai   = new Date(tglMulai);
  const selesai = new Date(tglSelesai);

  if (selesai < mulai) {
    tampilkanPopup('Tanggal selesai tidak boleh sebelum tanggal mulai!', 'warning');
    document.getElementById('tgl-selesai').value = tglMulai;
    inputLama.value = 1;
    return;
  }

  const selisih   = Math.round((selesai - mulai) / (1000 * 60 * 60 * 24)) + 1;
  inputLama.value = selisih;
}

// ==========================================
// RESET FORM SURAT SAKIT
// ==========================================
function resetFormSuratSakit() {
  document.getElementById('nama').value       = '';
  document.getElementById('nik').value        = '';
  document.getElementById('tgl-lahir').value  = '';
  document.getElementById('jk').value         = '';
  document.getElementById('alamat').value     = '';
  document.getElementById('diagnosis').value  = '';
  document.getElementById('keterangan').value = '';
  document.getElementById('lama-sakit').value = '';
  document.getElementById('dokter').value     = '';

  // Keluar dari mode edit jika sedang aktif
  if (window.isEditModeSK) {
    window.editNomorSK  = null;
    window.isEditModeSK = false;
    const btn = document.getElementById('btn-simpan');
    if (btn) {
      btn.innerHTML = BTN_SIMPAN_SK_HTML;
      btn.onclick   = simpanSuratSakit;
    }
    updatePreviewNomor();
  }

  autoFillTanggal();
  loadDokter();

  const pesanSukses = document.getElementById('pesan-sukses');
  if (pesanSukses) pesanSukses.style.display = 'none';
}

// ==========================================
// SIMPAN SURAT SAKIT
// ==========================================
async function simpanSuratSakit() {
  if (window.isEditModeSK) {
    await updateSK();
    return;
  }

  const nama       = document.getElementById('nama').value.trim();
  const nik        = document.getElementById('nik').value.trim();
  const diagnosis  = document.getElementById('diagnosis').value.trim();
  const keterangan = document.getElementById('keterangan').value.trim();

  if (!nama || !nik) {
    tampilkanPopup('Nama dan NIK wajib diisi!', 'warning');
    return;
  }

  if (!diagnosis) {
    tampilkanPopup('Diagnosis / Keluhan wajib diisi!', 'warning');
    return;
  }

  if (!keterangan) {
    tampilkanPopup('Keterangan Tambahan wajib diisi!', 'warning');
    return;
  }

  setButtonLoading('btn-simpan', true, 'Menyimpan...');

  try {
    const nomor = await generateNomorOnline('SK', 'surat_sakit');

    const data = {
      nomor,
      nama,
      nik,
      tgl_lahir   : document.getElementById('tgl-lahir').value   || null,
      jk          : document.getElementById('jk').value          || null,
      alamat      : document.getElementById('alamat').value      || null,
      diagnosis,
      lama_sakit  : parseInt(document.getElementById('lama-sakit').value, 10) || null,
      tgl_mulai   : document.getElementById('tgl-mulai').value   || null,
      tgl_selesai : document.getElementById('tgl-selesai').value || null,
      dokter      : document.getElementById('dokter').value      || null,
      keterangan,
      bulan       : getBulanIni(),
      posisi      : getPosisi(),
      petugas     : getNamaUser()
    };

    await simpanSuratSakitOnline(data);
    tampilkanPopup('Surat Sakit berhasil disimpan!\nNomor: ' + nomor);
    resetFormSuratSakit();
    await Promise.all([loadTabelSK(), updatePreviewNomor()]);
  } catch (err) {
    tampilkanPopup('Gagal simpan: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, BTN_SIMPAN_SK_HTML);
  }
}

// ==========================================
// LOAD TABEL
// ==========================================
async function loadTabelSK() {
  const tbody = document.getElementById('tabel-sk');
  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Memuat data...</td></tr>`;

  try {
    const { data, error } = await db
      .from('surat_sakit')
      .select('nomor, nama, diagnosis, lama_sakit, tanggal')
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
        <td>${escapeHtml(d.diagnosis || '-')}</td>
        <td>${d.lama_sakit ? escapeHtml(d.lama_sakit) + ' hari' : '-'}</td>
        <td>${escapeHtml(formatTanggal(d.tanggal))}</td>
        <td class="text-nowrap">
          <button onclick="cetakSK('${safeNomorJs}')" class="btn-cetak" title="Cetak">🖨️</button>
          <button onclick="editSK('${safeNomorJs}')" class="btn-edit" title="Edit">✏️</button>
          ${canDelete ? `<button onclick="hapusSK('${safeNomorJs}')" class="btn-hapus" title="Hapus">🗑️</button>` : ''}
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
async function hapusSK(nomor) {
  tampilkanPopupHapus(
    `Yakin ingin menghapus data ${nomor}?`,
    async () => {
      try {
        const { error } = await db.from('surat_sakit').delete().eq('nomor', nomor);
        if (error) throw error;
        tampilkanPopup('Data Surat Sakit berhasil dihapus!');
        await Promise.all([loadTabelSK(), updatePreviewNomor()]);
      } catch (err) {
        tampilkanPopup('Gagal hapus: ' + err.message, 'danger');
      }
    }
  );
}

// ==========================================
// EDIT
// ==========================================
async function editSK(nomor) {
  try {
    const { data, error } = await db.from('surat_sakit').select('*').eq('nomor', nomor).single();
    if (error || !data) return;

    document.getElementById('nama').value        = data.nama        || '';
    document.getElementById('nik').value         = data.nik         || '';
    document.getElementById('tgl-lahir').value   = data.tgl_lahir   || '';
    document.getElementById('jk').value          = data.jk          || '';
    document.getElementById('alamat').value      = data.alamat      || '';
    document.getElementById('diagnosis').value   = data.diagnosis   || '';
    document.getElementById('lama-sakit').value  = data.lama_sakit  || '';
    document.getElementById('tgl-mulai').value   = data.tgl_mulai   || '';
    document.getElementById('tgl-selesai').value = data.tgl_selesai || '';
    document.getElementById('keterangan').value  = data.keterangan  || '';

    await loadDokter();
    document.getElementById('dokter').value = data.dokter || '';

    document.getElementById('preview-nomor').textContent = data.nomor;
    window.editNomorSK  = nomor;
    window.isEditModeSK = true;

    const btn     = document.getElementById('btn-simpan');
    btn.innerHTML = BTN_UPDATE_SK_HTML;
    btn.onclick   = updateSK;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    tampilkanPopup('Gagal memuat data edit: ' + err.message, 'danger');
  }
}

// ==========================================
// UPDATE
// ==========================================
async function updateSK() {
  const nama       = document.getElementById('nama').value.trim();
  const nik        = document.getElementById('nik').value.trim();
  const keterangan = document.getElementById('keterangan').value.trim();

  if (!nama || !nik) {
    tampilkanPopup('Nama dan NIK wajib diisi!', 'warning');
    return;
  }

  if (!keterangan) {
    tampilkanPopup('Keterangan Tambahan wajib diisi!', 'warning');
    return;
  }

  const data = {
    nama,
    nik,
    tgl_lahir   : document.getElementById('tgl-lahir').value   || null,
    jk          : document.getElementById('jk').value          || null,
    alamat      : document.getElementById('alamat').value      || null,
    diagnosis   : document.getElementById('diagnosis').value   || null,
    lama_sakit  : parseInt(document.getElementById('lama-sakit').value, 10) || null,
    tgl_mulai   : document.getElementById('tgl-mulai').value   || null,
    tgl_selesai : document.getElementById('tgl-selesai').value || null,
    dokter      : document.getElementById('dokter').value      || null,
    keterangan,
  };

  setButtonLoading('btn-simpan', true, 'Mengupdate...');

  try {
    const { error } = await db.from('surat_sakit')
      .update(data).eq('nomor', window.editNomorSK);
    if (error) throw error;

    window.editNomorSK  = null;
    window.isEditModeSK = false;

    const btn   = document.getElementById('btn-simpan');
    btn.onclick = simpanSuratSakit;

    resetFormSuratSakit();
    await Promise.all([loadTabelSK(), updatePreviewNomor()]);

    tampilkanPopup('Data Surat Sakit berhasil diupdate!');
  } catch (err) {
    tampilkanPopup('Gagal update: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, window.isEditModeSK ? BTN_UPDATE_SK_HTML : BTN_SIMPAN_SK_HTML);
  }
}

// ==========================================
// PREVIEW NOMOR
// ==========================================
async function updatePreviewNomor() {
  const el = document.getElementById('preview-nomor');
  if (el) el.textContent = await generateNomorOnline('SK', 'surat_sakit');
}

// ==========================================
// CETAK
// ==========================================
async function cetakSK(nomor) {
  const { data } = await db.from('surat_sakit')
    .select('nomor, nama, nik, tgl_lahir, jk, alamat, diagnosis, lama_sakit, tgl_mulai, tgl_selesai, dokter, keterangan')
    .eq('nomor', nomor).single();
  if (!data) return;

  const params = new URLSearchParams({
    nomor      : data.nomor,
    nama       : data.nama,
    nik        : data.nik,
    tglLahir   : data.tgl_lahir   || '',
    jk         : data.jk          || '',
    alamat     : data.alamat      || '',
    diagnosis  : data.diagnosis   || '',
    lamaSakit  : data.lama_sakit  || '',
    tglMulai   : data.tgl_mulai   || '',
    tglSelesai : data.tgl_selesai || '',
    dokter     : data.dokter      || '',
    keterangan : data.keterangan  || ''
  });

  window.open('cetak-surat-sakit.html?' + params.toString(), '_blank', 'noopener,noreferrer');
}

// ==========================================
// JALANKAN SAAT HALAMAN DIBUKA
// ==========================================
if (_skAuthorized) {
  autoFillTanggal();
  Promise.all([updatePreviewNomor(), loadTabelSK(), loadDokter()]);
}
