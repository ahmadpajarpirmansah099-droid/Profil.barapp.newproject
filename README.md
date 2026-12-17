# Profil Ahmad Pajar

Portofolio statis Ahmad Pajar. Situs ini memakai HTML, CSS, JavaScript, foto, maskot, dan font lokal tanpa langkah build.

## Struktur

- `index.html` — konten dan struktur halaman
- `style.css` — tata letak, tipografi, dan animasi CSS
- `script.js` — menu fullscreen, memuat `room.js` untuk intro 3D, parallax foto, efek miring 3D foto dan kartu, dan progress bar
- `room.js` — ruangan 3D di belakang halaman. Awalnya cuma kubus tertutup; klik kubusnya (atau tombol "Buka ruangan", atau mulai scroll) dan kubusnya lompat, mendarat di pulau rumput, lalu dinding dan barangnya jatuh satu per satu sampai jadi ruangan bar + meja Barapp. Ada jendela dengan sinar matahari, halaman luar (pohon, jalan batu, bangku, sepeda, pot, papan menu), dan pintu di dinding kiri. Ruangannya bisa diputar 360° dengan di-drag. Stool, kursi, tanaman, dan barang di halaman bisa diangkat dan dipindah (di HP ditahan sebentar dulu), dan tombol "Rapikan" mengembalikan semuanya; posisinya nggak disimpan. Pas scroll, kamera pindah ke objek tiap section (apron → Tentang, mesin kopi → Pengalaman, buku catatan → Sehari-hari, laptop → Barapp, papan BUKA → Kontak) dan section-nya jadi panel di samping ruangan. Lima objek itu bisa diklik (atau lewat titik bernomor 01–05). Barang lain juga bereaksi kalau diklik: stool dan kursi muter, sedangkan tanaman, grinder, dan barang di halaman goyang. Semua bentuknya dibuat dari kode pakai three.js, yang dimuat dari jsDelivr lewat import map di `index.html`. Kalau WebGL atau CDN-nya gagal, halaman balik ke layar judul biasa dan section bertumpuk.
- `room-kit.js` — bahan dasar ruangan: warna, material, bentuk kotak dan silinder, dan tekstur tulisan (menu, layar laptop, poster, papan BUKA)
- `room-props.js` — semua benda di ruangan dan halamannya, dari dinding dan bar sampai pohon dan pintu
- `room-logic.js` — hitungan tanpa three.js: jadwal animasi buka, denah pulau, tabrakan barang yang dipindah, dan arah putar kamera. Tesnya di `tests/room-logic.test.mjs`.
- `assets/` — foto, maskot, garis kontur (`contour.svg`), dan font (Manrope, DM Sans, Instrument Serif; lisensi Instrument Serif di `assets/fonts/OFL.txt`)
- `barapp/` — halaman proyek Barapp dengan panduan video. Halaman ini memakai `style.css` dan `script.js` dari root, ditambah gaya dan skrip videonya sendiri. Videonya di `barapp/video/`, salinan dari panduan di aplikasi Barapp, dan semua datanya contoh (outlet "Kopi Contoh"). Kalau klip di aplikasi direkam ulang, salin ulang ke sini.

## Menjalankan

Jalankan server statis lokal, misalnya `python -m http.server`. Ruangan 3D butuh server karena `room.js` dimuat sebagai modul; kalau `index.html` dibuka langsung dari file, halaman tetap jalan tanpa ruangan 3D. Semua aset tampilan ada di repo, kecuali three.js. Tombol Barapp membuka halaman `barapp/` di situs ini; tautan aplikasi Barapp dan Instagram membuka situs eksternal.

Tes logika ruangan (butuh Node): `node --test tests/room-logic.test.mjs`.

## GitHub Pages

Di Settings → Pages, pilih **Deploy from a branch**, branch `main`, folder `/(root)`. GitHub Pages akan memakai `index.html` di root. Setelah situs aktif, subdomain profil bisa disambungkan lewat Settings → Pages dan DNS tanpa mengubah aplikasi di `barapp.site`.
