# LeoInnovation (LINO) Inventaris Lab

Aplikasi web statis untuk manajemen inventaris komponen elektronika, part mekanik, denah rak penyimpanan, dan daftar anggota tim mekatronika **LeoInnovation (LINO)**. Dibangun dengan HTML5, CSS3, dan Vanilla JavaScript tanpa proses build sehingga siap dibuka langsung di browser maupun di-deploy ke GitHub Pages.

## Struktur Proyek

```text
WebsiteInventarisLino/
├── index.html      # Halaman utama SPA (Beranda, Inventaris, Anggota, Denah Rak)
├── css/
│   └── style.css   # Tema industrial gelap teknis, responsif mobile & desktop
├── js/
│   ├── data.js     # Sumber data awal komponen, rak penyimpanan, dan anggota tim
│   └── app.js      # Logika filter, search, modal detail, CRUD localStorage, export JSON
└── README.md       # Panduan penggunaan dan deployment
```

## Cara Mengubah Data Komponen & Anggota

Semua data awal disimpan di `js/data.js` agar terhindar dari error CORS saat dijalankan dari file lokal maupun GitHub Pages.

1. **Mengedit Anggota Tim:**
   Buka `js/data.js`, cari array `initialMembers`, lalu ubah bagian `[DATA CONTOH]` dengan nama, inisial, divisi (`Elektro`, `Mekanik`, `Pemrograman/IoT`, `Desain/3D`, atau `Logistik/Manajemen`), peran, keahlian, dan status anggota tim Anda.

2. **Mengedit Komponen Awal Secara Permanen:**
   Buka `js/data.js` dan ubah array `initialInventory`. Pastikan nilai `rackId` sesuai dengan `id` yang terdaftar di `storageRacks` (`RAK-A`, `RAK-B`, `RAK-C`, atau `BOX-KBL`).

3. **Menambah / Mengubah Data Lewat Browser:**
   - Buka tab **Inventaris**, klik **Tambah Komponen** atau tombol **Edit** pada item.
   - Perubahan otomatis tersimpan di `localStorage` browser Anda.
   - Klik **Export JSON** untuk mengunduh salinan data terbaru, lalu salin array `items` dari file JSON tersebut ke `initialInventory` di `js/data.js` sebelum melakukan `git commit` ke GitHub.
   - Klik **Reset Data** kapan saja untuk mengembalikan daftar inventaris di browser ke isi awal `js/data.js`.

## Cara Deploy ke GitHub Pages

1. Buat repository baru di GitHub dan unggah seluruh isi folder proyek ini (`index.html`, `css/`, `js/`, `README.md`).
2. Buka **Settings > Pages** pada repository GitHub Anda.
3. Pada bagian **Build and deployment**, pilih **Source: Deploy from a branch**.
4. Pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
5. Tunggu beberapa saat hingga tautan `https://<username>.github.io/<nama-repo>/` aktif. Semua aset memakai *relative path* (`./css/...`, `./js/...`) sehingga berfungsi normal di sub-path repository.
