# Profil Ahmad Pajar

Portofolio statis Ahmad Pajar. Situs ini memakai HTML, CSS, JavaScript, foto, maskot, dan font lokal tanpa langkah build.

## Struktur

- `index.html` — konten dan struktur halaman
- `style.css` — tata letak, tipografi, dan animasi CSS
- `script.js` — buka-tutup menu, memuat `room.js`, dan efek halaman scroll biasa (parallax foto, efek miring foto dan kartu, progress bar) yang kepakai kalau ruangan 3D gagal
- `room.js` — ruangan 3D, satu layar seperti game, tanpa scroll. Awalnya cuma kubus tertutup; klik kubusnya (atau tombol "Buka ruangan", atau scroll) dan kubusnya lompat, mendarat di pulau rumput, lalu dinding dan barangnya jatuh satu per satu sampai jadi ruangan bar + meja Barapp. Ada jendela dengan sinar matahari, halaman luar (pohon, jalan batu, bangku, sepeda, pot, papan menu), dan pintu di dinding kiri. Tiap section dibuka dari barangnya (atau lewat titik bernomor 01–05): apron → Tentang, mesin kopi → Pengalaman (kopinya diseduh dulu), buku catatan → Sehari-hari (halamannya dibalik), laptop → Barapp (laptopnya dibuka), pintu → Kontak (pintunya dibuka). Kamera terbang ke barangnya, barangnya bereaksi, lalu section-nya muncul sebagai kartu di kanan (di HP jadi lembar di bawah). Papan menu di dinding (atau titik ≡ Menu) membuka menu kafe: daftar section dengan harga "Rp 0". Laptop, pintu, dan jendela bisa dibuka-tutup; selama pintunya kebuka, barang bisa dibawa keluar. Barang lain juga bereaksi kalau diklik: stool dan kursi muter, papan BUKA dibalik jadi TUTUP (sebelum bar-nya buka, papannya cuma goyang), sedangkan apron, tanaman, grinder, dan barang di halaman goyang. Ruangannya bisa diputar 360° dengan di-drag dan di-zoom pakai scroll atau cubit. Stool, kursi, tanaman, dan barang di halaman bisa diangkat dan dipindah (di HP ditahan sebentar dulu), dan tombol "Rapikan" mengembalikan semuanya dan menutup lagi laptop, pintu, dan jendela; posisinya nggak disimpan. Pengunjung baru dapat petunjuk singkat sampai mereka klik barang pertama. Semua bentuknya dibuat dari kode pakai three.js, yang dimuat dari jsDelivr lewat import map di `index.html`. Kalau WebGL atau CDN-nya gagal, halaman balik jadi halaman scroll biasa dengan section bertumpuk.
- `bar-game.js` — game "Buka Bar" di dalam ruangan. Bar-nya masih tutup dan lampunya mati, pengunjung bantuin buka lewat enam misi: pakai apron, cek stok (hitung toples di rak), rapiin bangku, nyalain laptop, balik papan ke BUKA (lampunya nyala, pintunya kebuka), lalu jam ramai: tiga gelas yang dituang dengan ditahan dan dilepas pas di garis, satu gelas buat satu tempat kerja. Misinya ada di tiket di atas nama (di HP jadi satu baris di bawah nama), di tanda "!", dan di barangnya langsung. Di akhir keluar nilai kerapian dan waktu; rekornya disimpan di browser pengunjung. Semua kartu tetap bisa dibuka kapan aja tanpa main.
- `bar-logic.js` — aturan game-nya tanpa three.js dan tanpa DOM: urutan misi, hitungan stok, cara gelas keisi, nilai, rekor, dan tempat bangku. Tesnya di `tests/bar-logic.test.mjs`.
- `bar-sound.js` — efek suara pendek yang dibuat langsung di browser (tanpa file suara), plus tombol matiin di header; pilihannya diingat browser
- `room-cards.js` — kartu section di atas ruangan. Hash di URL (`#tentang` … `#kontak`) menandai kartu yang kebuka, jadi link, Back, dan Forward jalan: buka kartu nambah satu riwayat, ganti kartu menggantinya, dan tutup kartu (× atau Esc) balik lagi.
- `room-kit.js` — bahan dasar ruangan: warna, material, bentuk kotak dan silinder, dan tekstur tulisan (menu, layar laptop, poster, papan BUKA)
- `room-props.js` — semua benda di ruangan dan halamannya, dari dinding dan bar sampai pohon dan pintu
- `room-logic.js` — hitungan tanpa three.js: jadwal animasi buka, denah pulau, tabrakan barang yang dipindah, arah putar kamera, daftar kartu dari hash, batas zoom, jadwal seduh kopi, dan pintu sebagai penghalang. Tesnya di `tests/room-logic.test.mjs`.
- `assets/` — foto, maskot, garis kontur (`contour.svg`), dan font (Manrope, DM Sans, Instrument Serif; lisensi Instrument Serif di `assets/fonts/OFL.txt`)
- `barapp/` — halaman proyek Barapp dengan panduan video. Halaman ini memakai `style.css` dan `script.js` dari root, ditambah gaya dan skrip videonya sendiri. Videonya di `barapp/video/`, salinan dari panduan di aplikasi Barapp, dan semua datanya contoh (outlet "Kopi Contoh"). Kalau klip di aplikasi direkam ulang, salin ulang ke sini.

## Menjalankan

Jalankan server statis lokal, misalnya `python -m http.server`. Ruangan 3D butuh server karena `room.js` dimuat sebagai modul; kalau `index.html` dibuka langsung dari file, halaman tetap jalan tanpa ruangan 3D. Semua aset tampilan ada di repo, kecuali three.js. Tombol Barapp membuka halaman `barapp/` di situs ini; tautan aplikasi Barapp dan Instagram membuka situs eksternal.

Tes logika ruangan dan game (butuh Node): `node --test tests/`.

## GitHub Pages

Di Settings → Pages, pilih **Deploy from a branch**, branch `main`, folder `/(root)`. GitHub Pages akan memakai `index.html` di root. Setelah situs aktif, subdomain profil bisa disambungkan lewat Settings → Pages dan DNS tanpa mengubah aplikasi di `barapp.site`.
