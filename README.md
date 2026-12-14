# Profil Ahmad Pajar

Portofolio statis Ahmad Pajar. Situs ini memakai HTML, CSS, JavaScript, foto, maskot, dan font lokal tanpa langkah build.

## Struktur

- `index.html` — konten dan struktur halaman
- `style.css` — tata letak, tipografi, dan animasi CSS
- `script.js` — menu fullscreen, progress scroll intro 3D (dan memuat `room.js`), parallax foto, efek miring 3D foto dan kartu, dan progress bar
- `room.js` — ruangan 3D di intro: kubus yang berubah jadi ruangan bar + meja Barapp selama di-scroll. Mesin kopi dan laptopnya bisa diklik. Semua bentuknya dibuat dari kode pakai three.js, yang dimuat dari jsDelivr lewat import map di `index.html`. Kalau WebGL atau CDN-nya gagal, intro jadi layar judul biasa.
- `assets/` — foto, maskot, garis kontur (`contour.svg`), dan font (Manrope, DM Sans, Instrument Serif; lisensi Instrument Serif di `assets/fonts/OFL.txt`)
- `barapp/` — halaman proyek Barapp dengan panduan video. Halaman ini memakai `style.css` dan `script.js` dari root, ditambah gaya dan skrip videonya sendiri. Videonya di `barapp/video/`, salinan dari panduan di aplikasi Barapp, dan semua datanya contoh (outlet "Kopi Contoh"). Kalau klip di aplikasi direkam ulang, salin ulang ke sini.

## Menjalankan

Jalankan server statis lokal, misalnya `python -m http.server`. Ruangan 3D butuh server karena `room.js` dimuat sebagai modul; kalau `index.html` dibuka langsung dari file, halaman tetap jalan tanpa ruangan 3D. Semua aset tampilan ada di repo, kecuali three.js. Tombol Barapp membuka halaman `barapp/` di situs ini; tautan aplikasi Barapp dan Instagram membuka situs eksternal.

## GitHub Pages

Di Settings → Pages, pilih **Deploy from a branch**, branch `main`, folder `/(root)`. GitHub Pages akan memakai `index.html` di root. Setelah situs aktif, subdomain profil bisa disambungkan lewat Settings → Pages dan DNS tanpa mengubah aplikasi di `barapp.site`.
