# Profil Ahmad Pajar

Portofolio statis Ahmad Pajar. Situs ini memakai HTML, CSS, JavaScript, foto, maskot, dan font lokal tanpa langkah build.

## Struktur

- `index.html` — konten dan struktur halaman
- `style.css` — tata letak, tipografi, dan animasi CSS
- `script.js` — menu fullscreen, manifesto yang menyala saat di-scroll, parallax foto, efek miring 3D foto dan kartu, dan progress bar
- `assets/` — foto, maskot, garis kontur (`contour.svg`), dan font (Manrope, DM Sans, Instrument Serif; lisensi Instrument Serif di `assets/fonts/OFL.txt`)
- `barapp/` — halaman proyek Barapp dengan panduan video. Halaman ini memakai `style.css` dan `script.js` dari root, ditambah gaya dan skrip videonya sendiri. Videonya di `barapp/video/`, salinan dari panduan di aplikasi Barapp, dan semua datanya contoh (outlet "Kopi Contoh"). Kalau klip di aplikasi direkam ulang, salin ulang ke sini.

## Menjalankan

Buka `index.html` langsung di browser, atau jalankan server statis lokal. Semua aset tampilan tersedia di repo. Tombol Barapp membuka halaman `barapp/` di situs ini; tautan aplikasi Barapp dan Instagram membuka situs eksternal.

## GitHub Pages

Di Settings → Pages, pilih **Deploy from a branch**, branch `main`, folder `/(root)`. GitHub Pages akan memakai `index.html` di root. Setelah situs aktif, subdomain profil bisa disambungkan lewat Settings → Pages dan DNS tanpa mengubah aplikasi di `barapp.site`.
