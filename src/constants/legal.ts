import type { ReportReason } from '../types/loker';

export const FRAUD_WARNING_TITLE = 'PERINGATAN PENIPUAN!';

export const FRAUD_WARNING_BULLETS = [
  'Jangan pernah membayar biaya pendaftaran pekerjaan.',
  'Jangan membayar biaya administrasi, seragam, pelatihan, atau biaya penerimaan kerja.',
  'Jangan memberikan kode OTP, PIN, kata sandi, atau informasi rahasia perbankan.',
  'Periksa identitas perusahaan, alamat, dan kebenaran informasi pekerjaan sebelum melamar.',
];

export const FRAUD_WARNING_FOOTER =
  'Jika menjadi korban atau menemukan dugaan penipuan, simpan bukti komunikasi, nomor WhatsApp, dan bukti transaksi. Laporkan kepada kantor polisi terdekat atau melalui layanan resmi Kepolisian. LOKER.DI merupakan platform publikasi informasi dan pelaporan, bukan lembaga penegak hukum.';

export const REPORT_REASON_OPTIONS: { value: ReportReason; label: string }[] = [
  { value: 'lowongan_palsu', label: 'Lowongan pekerjaan palsu' },
  { value: 'meminta_uang', label: 'Meminta uang atau biaya pendaftaran' },
  { value: 'dugaan_penipuan', label: 'Dugaan penipuan' },
  { value: 'penyalahgunaan_identitas', label: 'Penyalahgunaan identitas atau foto' },
  { value: 'informasi_menyesatkan', label: 'Informasi pekerjaan menyesatkan' },
  { value: 'konten_melanggar_hukum', label: 'Konten melanggar hukum' },
  { value: 'lainnya', label: 'Lainnya' },
];

export const TERMS_AND_CONDITIONS = [
  {
    title: '1. Peran LOKER.DI',
    body: 'LOKER.DI merupakan sarana papan informasi publik yang mempertemukan pihak yang mencari pekerjaan dengan pihak yang membutuhkan karyawan. LOKER.DI bukan pemberi kerja, bukan agen penyalur tenaga kerja, bukan penyelenggara wawancara, dan bukan pihak yang menentukan penerimaan atau penolakan pekerja.',
  },
  {
    title: '2. Layanan Sepenuhnya Gratis',
    body: 'Pendaftaran akun, pembuatan postingan lowongan maupun penawaran keterampilan, pencarian informasi, serta perpanjangan masa berlaku 90 hari sepenuhnya gratis. Sumber pendapatan LOKER.DI hanya berasal dari iklan Google AdMob.',
  },
  {
    title: '3. Tanggung Jawab Pengguna',
    body: 'Pengguna bertanggung jawab penuh atas kebenaran, keakuratan, dan legalitas informasi, foto, serta nomor WhatsApp yang dipublikasikan, dan wajib mematuhi hukum serta peraturan ketenagakerjaan yang berlaku di Republik Indonesia. Penjelasan ini tidak menghapus kewajiban hukum yang melekat pada pengelola maupun pengguna aplikasi.',
  },
  {
    title: '4. Moderasi & Masa Berlaku 90 Hari',
    body: 'Setiap postingan aktif selama 90 hari dan dapat diperpanjang gratis. Pengelola berhak menyembunyikan atau menghapus postingan yang melanggar hukum, terindikasi penipuan, atau memungut biaya rekrutmen, serta menangguhkan akun pelanggar.',
  },
];

export const PRIVACY_POLICY = [
  {
    title: '1. Data yang Dikumpulkan',
    body: 'LOKER.DI hanya meminta Nama Pengguna / Usaha dan Nomor HP (+62) untuk verifikasi OTP melalui Firebase Authentication, serta foto profil/postingan dan alamat/perkiraan lokasi opsional yang Anda berikan secara sukarela.',
  },
  {
    title: '2. Perlindungan Nomor HP & Lokasi',
    body: 'Nomor HP pribadi tidak dipublikasikan secara terbuka pada kartu daftar beranda. Koordinat GPS mentah tidak pernah disimpan atau ditampilkan kepada publik—sistem hanya memproses perkiraan jarak antar wilayah.',
  },
  {
    title: '3. Iklan Google AdMob & Persetujuan Privasi',
    body: 'Aplikasi menampilkan iklan Google AdMob (App Open, Native, dan Banner) sesuai kebijakan Google. Selama pengembangan digunakan unit iklan pengujian resmi Google sebelum unit produksi aktif.',
  },
  {
    title: '4. Hak Hapus Akun',
    body: 'Anda berhak mengubah profil, menghapus postingan, atau menghapus akun beserta seluruh data postingan Anda secara permanen kapan saja melalui menu Profil.',
  },
];
