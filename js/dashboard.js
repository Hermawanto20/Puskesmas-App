initPage();

// Perbarui sapaan hero, tanggal WIB, dan tombol aksi cepat sesuai role
(function initDashboardHeader() {
  const user = getUser();
  const heroGreeting = document.getElementById('hero-greeting');
  if (heroGreeting && user && user.nama) {
    heroGreeting.textContent = `Selamat datang, ${user.nama} 👋`;
  }

  const tanggalEl = document.getElementById('tanggal-hari-ini');
  if (tanggalEl) {
    tanggalEl.textContent = new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta'
    });
  }

  if (user && user.role === 'pimpinan') {
    document.querySelectorAll('.quick-action-staff').forEach(el => {
      el.style.display = 'none';
    });
  }
})();

let grafikInstance = null;

// ==========================================
// LOAD DASHBOARD
// ==========================================
async function loadDashboard() {
  try {
    const stats = await getStatistikBulanIni();
    document.getElementById('total-ss').textContent = stats.totalSS;
    document.getElementById('total-sk').textContent = stats.totalSK;
    document.getElementById('total-kw').textContent = stats.totalKW;
  } catch (err) {
    console.error('Error statistik:', err);
  }

  await Promise.allSettled([
    loadRekapShift(),
    applyFilter(),
    loadRekap()
  ]);
}

// ==========================================
// REKAP SHIFT HARIAN
// ==========================================
async function loadRekapShift() {
  try {
    const hari = getHariIni();

    const { data, error } = await db
      .from('kwitansi')
      .select('jumlah, jam_bayar')
      .gte('tanggal', hari + 'T00:00:00+07:00')
      .lte('tanggal', hari + 'T23:59:59+07:00');

    if (error) throw error;

    const transaksi = data || [];

    let totalPagi  = 0, jmlPagi  = 0;
    let totalSore  = 0, jmlSore  = 0;
    let totalMalam = 0, jmlMalam = 0;

    transaksi.forEach(d => {
      const jumlah = d.jumlah || 0;
      const jam    = d.jam_bayar || '00:00';
      const jamInt = parseInt(jam.replace(':', ''));

      if (jamInt >= 0 && jamInt <= 1359) {
        totalPagi += jumlah;
        jmlPagi++;
      } else if (jamInt >= 1400 && jamInt <= 2100) {
        totalSore += jumlah;
        jmlSore++;
      } else if (jamInt >= 2101 && jamInt <= 2359) {
        totalMalam += jumlah;
        jmlMalam++;
      }
    });

    document.getElementById('shift-pagi').textContent         = formatRupiah(totalPagi);
    document.getElementById('shift-pagi-jumlah').textContent  = jmlPagi + ' transaksi';
    document.getElementById('shift-sore').textContent         = formatRupiah(totalSore);
    document.getElementById('shift-sore-jumlah').textContent  = jmlSore + ' transaksi';
    document.getElementById('shift-malam').textContent        = formatRupiah(totalMalam);
    document.getElementById('shift-malam-jumlah').textContent = jmlMalam + ' transaksi';

  } catch (err) {
    console.error('Error rekap shift:', err);
  }
}

// ==========================================
// FILTER DATA TERBARU
// ==========================================
async function applyFilter() {
  const bulan  = document.getElementById('filter-bulan').value;
  const tahun  = document.getElementById('filter-tahun').value;
  const jenis  = document.getElementById('filter-jenis').value;
  const nama   = document.getElementById('filter-nama').value.trim().toLowerCase();
  const period = `${tahun}-${bulan}`;

  const tbody = document.getElementById('tabel-data');
  tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;">
    Memuat data...</td></tr>`;

  try {
    const queries = [];

    if (jenis === 'semua' || jenis === 'surat_sehat') {
      queries.push(
        db.from('surat_sehat')
          .select('nomor, nama, tanggal, bulan')
          .eq('bulan', period)
          .order('tanggal', { ascending: false })
          .then(({ data }) => (data || []).map(d => ({ ...d, jenis: 'Surat Sehat' })))
      );
    }

    if (jenis === 'semua' || jenis === 'surat_sakit') {
      queries.push(
        db.from('surat_sakit')
          .select('nomor, nama, tanggal, bulan')
          .eq('bulan', period)
          .order('tanggal', { ascending: false })
          .then(({ data }) => (data || []).map(d => ({ ...d, jenis: 'Surat Sakit' })))
      );
    }

    if (jenis === 'semua' || jenis === 'kwitansi') {
      queries.push(
        db.from('kwitansi')
          .select('nomor, nama, tanggal, bulan')
          .eq('bulan', period)
          .order('tanggal', { ascending: false })
          .then(({ data }) => (data || []).map(d => ({ ...d, jenis: 'Kwitansi' })))
      );
    }

    const results = await Promise.all(queries);
    let semua = results.flat();

    if (nama) {
      semua = semua.filter(d => (d.nama || '').toLowerCase().includes(nama));
    }

    semua.sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));

    document.getElementById('info-total').textContent =
      `Menampilkan ${semua.length} data`;

    if (semua.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4"
        style="text-align:center;color:#999;">
        Tidak ada data ditemukan</td></tr>`;
      return;
    }

    tbody.innerHTML = semua.map(d => `
      <tr>
        <td><b>${escapeHtml(d.nomor)}</b></td>
        <td>${escapeHtml(d.nama)}</td>
        <td>
          <span class="badge ${getBadgeClass(d.jenis)}">${escapeHtml(d.jenis)}</span>
        </td>
        <td>${escapeHtml(formatTanggal(d.tanggal))}</td>
      </tr>
    `).join('');

  } catch (err) {
    console.error('Error filter:', err);
    tbody.innerHTML = `<tr><td colspan="4"
      style="text-align:center;color:red;">
      Gagal memuat data</td></tr>`;
  }
}

// ==========================================
// REKAP KEUANGAN
// ==========================================
async function loadRekap() {
  const periode = document.getElementById('filter-rekap').value;
  const now     = new Date();
  const wib     = new Date(now.getTime() + (7 * 60 * 60 * 1000));

  let dari, sampai, labelPeriode;

  if (periode === 'harian') {
    const hari = getHariIni();
    dari         = hari + 'T00:00:00+07:00';
    sampai       = hari + 'T23:59:59+07:00';
    labelPeriode = 'Hari Ini';
  } else if (periode === 'mingguan') {
    const tglSampai = getHariIni();
    const tglDari   = new Date(wib);
    tglDari.setDate(tglDari.getUTCDate() - 6);
    const dd = String(tglDari.getUTCDate()).padStart(2, '0');
    const mm = String(tglDari.getUTCMonth() + 1).padStart(2, '0');
    const yy = tglDari.getUTCFullYear();
    dari         = `${yy}-${mm}-${dd}T00:00:00+07:00`;
    sampai       = tglSampai + 'T23:59:59+07:00';
    labelPeriode = '7 Hari Terakhir';
  } else {
    const tahun = wib.getUTCFullYear();
    const bulan = String(wib.getUTCMonth() + 1).padStart(2, '0');
    dari         = `${tahun}-${bulan}-01T00:00:00+07:00`;
    sampai       = getHariIni() + 'T23:59:59+07:00';
    labelPeriode = 'Bulan Ini';
  }

  try {
    const { data, error } = await db
      .from('kwitansi')
      .select('nomor, nama, layanan, jumlah, metode, petugas, posisi, tanggal')
      .gte('tanggal', dari)
      .lte('tanggal', sampai)
      .order('tanggal', { ascending: true });

    if (error) throw error;

    const transaksi = data || [];
    const total     = transaksi.reduce((sum, d) => sum + (d.jumlah || 0), 0);
    const jumlah    = transaksi.length;
    const rata      = jumlah > 0 ? Math.round(total / jumlah) : 0;

    document.getElementById('rekap-total').textContent  = formatRupiah(total);
    document.getElementById('rekap-jumlah').textContent = jumlah;
    document.getElementById('rekap-rata').textContent   = formatRupiah(rata);
    document.getElementById('rekap-label').textContent  = `Total Pendapatan (${labelPeriode})`;

    renderTabelRekap(transaksi);
    renderGrafik(transaksi, periode);

  } catch (err) {
    console.error('Error rekap:', err);
  }
}

// ==========================================
// RENDER TABEL REKAP
// ==========================================
function renderTabelRekap(data) {
  const tbody = document.getElementById('tabel-rekap');

  if (!data || data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9"
      style="text-align:center;color:#999;">
      Belum ada transaksi</td></tr>`;
    return;
  }

  tbody.innerHTML = data.slice().reverse().map((d, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><b>${escapeHtml(d.nomor)}</b></td>
      <td>${escapeHtml(d.nama)}</td>
      <td>${escapeHtml(d.layanan || '-')}</td>
      <td style="color:#16a34a; font-weight:600;">
        ${escapeHtml(formatRupiah(d.jumlah || 0))}
      </td>
      <td>${escapeHtml(d.metode || '-')}</td>
      <td>${escapeHtml(d.petugas || '-')}</td>
      <td>${escapeHtml(d.posisi || '-')}</td>
      <td>${escapeHtml(formatTanggal(d.tanggal))}</td>
    </tr>
  `).join('');
}

// ==========================================
// RENDER GRAFIK
// ==========================================
function renderGrafik(data, periode) {
  const canvas = document.getElementById('grafikPendapatan');
  const emptyState = document.getElementById('grafik-empty');
  if (!canvas || typeof Chart === 'undefined') return;

  const existingChart = Chart.getChart(canvas);
  if (existingChart) {
    existingChart.destroy();
  }
  if (grafikInstance) {
    try { grafikInstance.destroy(); } catch (e) {}
    grafikInstance = null;
  }

  const grupData = {};

  (data || []).forEach(d => {
    if (!d.tanggal) return;
    const tgl = new Date(d.tanggal);
    if (isNaN(tgl.getTime())) return;

    const wib = new Date(tgl.getTime() + (7 * 60 * 60 * 1000));

    let label;
    if (periode === 'harian') {
      label = String(wib.getUTCHours()).padStart(2, '0') + ':00';
    } else if (periode === 'mingguan') {
      label = tgl.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        timeZone: 'Asia/Jakarta'
      });
    } else {
      label = String(wib.getUTCDate()).padStart(2, '0') + '/' +
              String(wib.getUTCMonth() + 1).padStart(2, '0');
    }

    grupData[label] = (grupData[label] || 0) + (Number(d.jumlah) || 0);
  });

  const labels = Object.keys(grupData);
  const values = Object.values(grupData);

  if (labels.length === 0) {
    if (emptyState) emptyState.style.display = 'flex';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';

  const ctx = canvas.getContext('2d');

  grafikInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Pendapatan (Rp)',
        data: values,
        backgroundColor: context => {
          const chart = context.chart;
          const { ctx: chartCtx, chartArea } = chart;
          if (!chartArea) return 'rgba(2, 132, 199, 0.85)';
          const grad = chartCtx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          grad.addColorStop(0, 'rgba(2, 132, 199, 0.92)');
          grad.addColorStop(1, 'rgba(13, 148, 136, 0.38)');
          return grad;
        },
        hoverBackgroundColor: 'rgba(2, 132, 199, 1)',
        borderWidth: 0,
        borderRadius: 8,
        maxBarThickness: 46,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0f172a',
          titleFont: { family: "'Plus Jakarta Sans', sans-serif", size: 12, weight: '600' },
          bodyFont: { family: "'Plus Jakarta Sans', sans-serif", size: 13, weight: '700' },
          padding: 12,
          cornerRadius: 10,
          displayColors: false,
          callbacks: {
            label: item => formatRupiah(item.raw || 0)
          }
        }
      },
      scales: {
        x: {
          border: { display: false },
          grid: { display: false },
          ticks: {
            color: '#64748b',
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 12 }
          }
        },
        y: {
          beginAtZero: true,
          border: { display: false, dash: [4, 4] },
          grid: {
            color: '#eef2f7',
            tickLength: 0
          },
          ticks: {
            precision: 0,
            color: '#64748b',
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 12 },
            callback: val => formatRupiah(val)
          }
        }
      }
    }
  });
}

// ==========================================
// HELPER
// ==========================================
function getBadgeClass(jenis) {
  if (jenis === 'Surat Sehat') return 'badge-blue';
  if (jenis === 'Surat Sakit') return 'badge-red';
  if (jenis === 'Kwitansi')    return 'badge-green';
  return '';
}

function initFilter() {
  const wib = getWibNow();
  document.getElementById('filter-bulan').value =
    String(wib.getUTCMonth() + 1).padStart(2, '0');
  document.getElementById('filter-tahun').value =
    String(wib.getUTCFullYear());

  const inputNama = document.getElementById('filter-nama');
  if (inputNama && !inputNama.dataset.boundEnter) {
    inputNama.dataset.boundEnter = '1';
    inputNama.addEventListener('keydown', e => {
      if (e.key === 'Enter') applyFilter();
    });
  }
}

function resetFilter() {
  initFilter();
  document.getElementById('filter-jenis').value = 'semua';
  document.getElementById('filter-nama').value  = '';
  applyFilter();
}

function logout() {
  localStorage.removeItem('user');
  localStorage.removeItem('isLogin');
  window.location.href = 'index.html';
}

// ==========================================
// JALANKAN SAAT HALAMAN DIBUKA
// ==========================================
initFilter();
loadDashboard();