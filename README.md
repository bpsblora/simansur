# SIMANSUR 3316 — Sistem Manajemen Nomor Surat & Kearsipan Digital
**Instansi:** Badan Pusat Statistik (BPS) Kabupaten Blora (3316)

## Struktur Paket Aplikasi
- `index.html` — Halaman utama aplikasi web (SPA responsif dengan Navigasi Tab Horizontal / Segmented Control).
- `css/style.css` — Tema korporat BPS, gaya *Segmented Control Tabs*, kartu pilihan sub-jenis surat, dan *Multi-Level Tree View*.
- `js/config.js` — Konfigurasi URL Web App Google Apps Script dan konstanta aplikasi.
- `js/kamus-data.js` — Dataset lengkap 701 kode klasifikasi arsip BPS (`kamus gabfas`) siap pakai.
- `js/kamus-tree.js` — Modul pohon hierarki bertingkat (`Fasilitatif/Substantif` -> `Rumpun` -> `KU.000 / KU.100` -> `KU.010 / KU.140` -> `KU.141`) dengan fitur *Expand/Collapse All* dan pencarian *real-time*.
- `js/export.js` — Modul ekspor buku agenda dan rekapitulasi tim ke Excel (`.xlsx`) dan PDF resmi.
- `js/app.js` — Logika autentikasi Ketua Tim, penerbitan nomor satuan & *bulk/batch*, *backdate* sisipan bertitik, serta manajemen arsip Google Drive.

## Cara Menggunakan
1. Buka `js/config.js` dan isi `DEFAULT_GAS_URL` dengan URL Web App Google Apps Script (`/exec`) Anda (atau masukkan langsung melalui tombol *Pengaturan koneksi* pada layar login).
2. Unggah seluruh isi folder ini ke repositori GitHub Anda dan aktifkan **GitHub Pages**.

## Pembaruan Keamanan & Operasional (revisi)
- Untuk antarmuka ini, gunakan Web App yang sudah mendukung sesi bertoken, `initData`, `getLogs`, `getCounters`, dan `previewNomor`. Berkas Apps Script dan database tidak perlu diunggah ke GitHub Pages.
- Tombol **Apa itu token tim?** membuka panduan pada halaman masuk. Jika belum dibaca, panduan tampil otomatis setelah login pertama di browser tersebut. Buka lagi melalui **Tentang token tim** di sidebar.
- Dashboard dan Buku Agenda memakai tahun dan filter yang sama. Klik **Belum diarsipkan** untuk meninjau surat yang perlu diarsipkan. Di Buku Agenda, **Tim saya** menyalakan atau mematikan filter tim aktif.
- Pustaka antarmuka berada di `vendor/` bersama lisensinya. Sertakan folder ini dan `surat.svg` saat menerbitkan. Font memakai Google Fonts dengan cadangan sistem. Pustaka ekspor Excel dan PDF dimuat dari folder lokal `vendor/` saat tombol ekspor ditekan.
- Login kini menghasilkan **token sesi** (berlaku 6 jam). Semua aksi selain `initData` dan `login` ditolak tanpa token yang valid; identitas tim diambil dari sesi, bukan dari kiriman klien. Sesi lama di browser otomatis dianggap kedaluwarsa dan pengguna diminta login ulang.
- PIN salah 5 kali mengunci login tim tersebut selama 15 menit.
- Penerbitan nomor memakai `request_id` sehingga klik ganda atau ulang setelah timeout tidak menerbitkan nomor dua kali. Maksimal 200 nomor per penerbitan (`MAX_BATCH`, sinkronkan nilainya di `js/config.js` dan `Code.gs`).
- `initData` tidak lagi mengirim `nip_ketua`. Tim berstatus tidak aktif otomatis tidak bisa login atau memakai sesi.
- Daftar tahun, jumlah jenis per tab, jumlah kategori, dan rentang tim kini dihitung dari data server.
- Endpoint baru `getCounters` memberi nomor terakhir per kategori agar estimasi nomor memakai nomor berikutnya yang sebenarnya.

## Penomoran Tanggal Mundur (Otomatis)
- Mode default **Otomatis**: bila tanggal surat >= tanggal nomor terakhir, nomor baru diambil seperti biasa.
- Bila tanggal surat **lebih mundur** (mis. surat 20 Agustus yang baru dibuat Desember), sistem mencari nomor non-void terakhir yang bertanggal <= tanggal surat, lalu menyisipkan dengan akhiran huruf: `0112.A`, `0112.B`, dst. Induknya ikut sisipan sebelumnya berdasarkan tanggal, jadi surat 25 Agustus setelah `0112.A` (20 Agustus) tetap berinduk `0112` dan mendapat `.B`.
- Bila belum ada nomor bertanggal sebelum itu, dipakai nomor baru yang ditandai backdate.
- Pilihan lain ada di **Opsi lanjutan**: "Selalu nomor baru" dan "Sisipan manual".
- Keterbatasan: huruf sisipan diberikan menurut urutan pembuatan, tidak disusun ulang menurut tanggal. Bila surat 20 Agustus dibuat lebih dulu daripada surat 15 Agustus, hasilnya `.A` (20 Agt) dan `.B` (15 Agt).

## Paket kegiatan SPK dan BAST

Menu muncul saat API `initData` memberikan `paket_ready: true`. Dengan API lama, aplikasi tetap menggunakan formulir lama. Kode Apps Script, template instansi, ID folder, dan data mitra disimpan di luar repositori publik.

Pada API versi 2, pilih **Ambil Nomor → SPK Mitra Rutin** untuk mengusulkan pekerjaan per bulan kontrak. Tim memasukkan kegiatan, periode kegiatan, jenis pekerjaan, tarif, jabatan dan target. PPK dapat menambah pekerjaan langsung dan menerbitkan nomor dari rekap lintas tim. Seluruh usulan aktif seorang mitra dalam satu bulan masuk ke satu SPK rutin. Hanya PPK yang menerbitkan SPK dan BAST rutin.

Untuk nonrutin dan pengolahan dokumen berikutnya gunakan langkah berikut.

1. Pilih SPK nonrutin di **Ambil Nomor**. Pilih paket yang sudah ada atau isi kegiatan dan periode baru. Tentukan tanggal pelaksanaan, cari mitra Kepka, lalu sesuaikan jabatan per kegiatan.
2. Buka **Paket Kegiatan** untuk mengisi pekerjaan, tarif, dan target tiap SPK. Isi volume dapat ditempel dari Excel atau diimpor dari XLSX dengan kolom ID Sobat, email atau nama lengkap yang unik dan kolom sesuai nama pekerjaan.
3. Pilih **Ambil nomor BAST** untuk SPK yang telah selesai. Isikan realisasi pada paket yang sama.
4. Pilih **Lanjut ke Word** untuk memuat template resmi atau mengunggah DOCX. Sorot teks dalam satu paragraf dan tandai kolomnya. Periksa teks tetap dan tata letak di Word sebelum mencetak. Hasil gabungan berupa ZIP berisi satu DOCX per mitra.
5. PPK dapat membuka dokumen semua paket. Editor resmi ditentukan oleh server. Akses paket dan pengubahan draf diperiksa di server berdasarkan sesi.

Pemrosesan DOCX menggunakan fflate 0.8.3 (MIT, lihat `vendor/fflate-LICENSE.txt`). Pastikan berkas yang diimpor berasal dari sumber tepercaya.
