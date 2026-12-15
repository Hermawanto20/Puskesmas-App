const _ssAuthorized = initPage();

const BTN_SIMPAN_SS_HTML = '<i class="bi bi-printer me-1"></i>Simpan &amp; Cetak';
const BTN_UPDATE_SS_HTML = '<i class="bi bi-check2-circle me-1"></i>Update Data';

function resetFormSuratSehat() {
  resetForm();
  window.editNomorSS = null;
  window.isEditModeSS = false;

  const btn = document.getElementById('btn-simpan');
  if (btn) {
    btn.innerHTML = BTN_SIMPAN_SS_HTML;
    btn.onclick = simpanSuratSehat;
  }

  loadDokter();
  updatePreviewNomor();
}

async function simpanSuratSehat() {
  if (window.isEditModeSS) {
    await updateSS();
    return;
  }

  const nama = document.getElementById('nama').value.trim();
  const nik  = document.getElementById('nik').value.trim();

  if (!nama || !nik) {
    tampilkanPopup('Nama dan NIK wajib diisi!', 'warning');
    return;
  }

  setButtonLoading('btn-simpan', true, 'Menyimpan...');

  try {
    const nomor = await generateNomorOnline('SS', 'surat_sehat');

    const data = {
      nomor,
      nama,
      nik,
      tgl_lahir   : document.getElementById('tgl-lahir').value   || null,
      jk          : document.getElementById('jk').value          || null,
      alamat      : document.getElementById('alamat').value      || null,
      keperluan   : document.getElementById('keperluan').value   || null,
      tgl_periksa : document.getElementById('tgl-periksa').value || null,
      dokter      : document.getElementById('dokter').value      || null,
      keterangan  : document.getElementById('keterangan').value  || null,
      bulan       : getBulanIni(),
      posisi      : getPosisi(),
      petugas     : getNamaUser()
    };

    await simpanSuratSehatOnline(data);
    tampilkanPopup('Surat Sehat berhasil disimpan!\nNomor: ' + nomor);
    resetForm();
    loadDokter();
    await Promise.all([loadTabelSS(), updatePreviewNomor()]);
  } catch (err) {
    tampilkanPopup('Gagal simpan: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, BTN_SIMPAN_SS_HTML);
  }
}

async function loadTabelSS() {
  const tbody = document.getElementById('tabel-ss');
  tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">Memuat data...</td></tr>`;

  try {
    const { data, error } = await db
      .from('surat_sehat')
      .select('nomor, nama, keperluan, tanggal')
      .gte('tanggal', getHariIni() + 'T00:00:00+07:00')
      .lte('tanggal', getHariIni() + 'T23:59:59+07:00')
      .order('tanggal', { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#999;">Belum ada data hari ini</td></tr>`;
      return;
    }

    const canDelete = getRole() !== 'pimpinan';
    tbody.innerHTML = data.map(d => {
      const safeNomorJs = escapeJsStr(d.nomor);
      return `
      <tr>
        <td><b>${escapeHtml(d.nomor)}</b></td>
        <td>${escapeHtml(d.nama)}</td>
        <td>${escapeHtml(d.keperluan || '-')}</td>
        <td>${escapeHtml(formatTanggal(d.tanggal))}</td>
        <td class="text-nowrap">
          <button onclick="cetakSS('${safeNomorJs}')" class="btn-cetak" title="Cetak">🖨️</button>
          <button onclick="editSS('${safeNomorJs}')" class="btn-edit" title="Edit">✏️</button>
          ${canDelete ? `<button onclick="hapusSS('${safeNomorJs}')" class="btn-hapus" title="Hapus">🗑️</button>` : ''}
        </td>
      </tr>`;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:red;">Gagal memuat data</td></tr>`;
  }
}

async function hapusSS(nomor) {
  tampilkanPopupHapus(
    `Yakin ingin menghapus data ${nomor}?`,
    async () => {
      try {
        const { error } = await db.from('surat_sehat').delete().eq('nomor', nomor);
        if (error) throw error;
        tampilkanPopup('Data Surat Sehat berhasil dihapus!');
        await Promise.all([loadTabelSS(), updatePreviewNomor()]);
      } catch (err) {
        tampilkanPopup('Gagal hapus: ' + err.message, 'danger');
      }
    }
  );
}

async function editSS(nomor) {
  try {
    const { data, error } = await db.from('surat_sehat').select('*').eq('nomor', nomor).single();
    if (error || !data) return;

    document.getElementById('nama').value        = data.nama        || '';
    document.getElementById('nik').value         = data.nik         || '';
    document.getElementById('tgl-lahir').value   = data.tgl_lahir   || '';
    document.getElementById('jk').value          = data.jk          || '';
    document.getElementById('alamat').value      = data.alamat      || '';
    document.getElementById('keperluan').value   = data.keperluan   || '';
    document.getElementById('tgl-periksa').value = data.tgl_periksa || '';
    await loadDokter();
    document.getElementById('dokter').value      = data.dokter      || '';
    document.getElementById('keterangan').value  = data.keterangan  || '';

    document.getElementById('preview-nomor').textContent = data.nomor;
    window.editNomorSS = nomor;
    window.isEditModeSS = true;

    const btn = document.getElementById('btn-simpan');
    btn.innerHTML = BTN_UPDATE_SS_HTML;
    btn.onclick = updateSS;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    tampilkanPopup('Gagal memuat data edit: ' + err.message, 'danger');
  }
}

async function updateSS() {
  const nama = document.getElementById('nama').value.trim();
  const nik  = document.getElementById('nik').value.trim();

  if (!nama || !nik) {
    tampilkanPopup('Nama dan NIK wajib diisi!', 'warning');
    return;
  }

  const data = {
    nama,
    nik,
    tgl_lahir   : document.getElementById('tgl-lahir').value   || null,
    jk          : document.getElementById('jk').value          || null,
    alamat      : document.getElementById('alamat').value      || null,
    keperluan   : document.getElementById('keperluan').value   || null,
    tgl_periksa : document.getElementById('tgl-periksa').value || null,
    dokter      : document.getElementById('dokter').value      || null,
    keterangan  : document.getElementById('keterangan').value  || null,
  };

  setButtonLoading('btn-simpan', true, 'Mengupdate...');

  try {
    const { error } = await db.from('surat_sehat')
      .update(data).eq('nomor', window.editNomorSS);
    if (error) throw error;

    window.editNomorSS = null;
    window.isEditModeSS = false;

    const btn = document.getElementById('btn-simpan');
    btn.onclick = simpanSuratSehat;

    resetForm();
    loadDokter();
    await Promise.all([loadTabelSS(), updatePreviewNomor()]);

    tampilkanPopup('Data Surat Sehat berhasil diupdate!');
  } catch (err) {
    tampilkanPopup('Gagal update: ' + err.message, 'danger');
  } finally {
    setButtonLoading('btn-simpan', false, null, window.isEditModeSS ? BTN_UPDATE_SS_HTML : BTN_SIMPAN_SS_HTML);
  }
}

async function updatePreviewNomor() {
  const el = document.getElementById('preview-nomor');
  if (el) el.textContent = await generateNomorOnline('SS', 'surat_sehat');
}

async function cetakSS(nomor) {
  const { data } = await db.from('surat_sehat')
    .select('nomor, nama, nik, tgl_lahir, jk, alamat, keperluan, tgl_periksa, dokter, keterangan')
    .eq('nomor', nomor).single();
  if (!data) return;

  const params = new URLSearchParams({
    nomor      : data.nomor,
    nama       : data.nama,
    nik        : data.nik,
    tglLahir   : data.tgl_lahir   || '',
    jk         : data.jk          || '',
    alamat     : data.alamat      || '',
    keperluan  : data.keperluan   || '',
    tglPeriksa : data.tgl_periksa || '',
    dokter     : data.dokter      || '',
    keterangan : data.keterangan  || ''
  });

  window.open('cetak-surat-sehat.html?' + params.toString(), '_blank', 'noopener,noreferrer');
}

// Jalankan saat halaman dibuka
if (_ssAuthorized) {
  Promise.all([updatePreviewNomor(), loadTabelSS(), loadDokter()]);
}
