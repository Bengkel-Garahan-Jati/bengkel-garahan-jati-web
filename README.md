# Bengkel Garahan Jati

Website resmi **Bengkel Garahan Jati** untuk memasarkan layanan reparasi presisi segala macam alat teknik (mesin bubut, las listrik, alat kolter silinder, bor duduk, dan plasma cutter), lengkap dengan bukti foto sebelum & sesudah, arsip Google Drive, pemesanan via WhatsApp, dan navigasi Google Maps.

## Cara Publikasi Online dengan GitHub Pages

Proyek ini sudah dikonfigurasi agar siap tayang di **GitHub Pages** (`vite.config.ts` memakai `base: './'` dan workflow `.github/workflows/deploy.yml` sudah tersedia).

1. **Unduh / Ekspor proyek** ini dari AI Studio ke komputer Anda (atau hubungkan langsung ke GitHub jika tersedia).
2. **Buat repositori baru di GitHub** (misalnya `bengkel-garahan-jati`), lalu unggah kode proyek ke branch `main`:
   ```bash
   git init
   git add .
   git commit -m "Initial commit Bengkel Garahan Jati"
   git branch -M main
   git remote add origin https://github.com/<USERNAME_ANDA>/bengkel-garahan-jati.git
   git push -u origin main
   ```
3. **Aktifkan GitHub Pages**:
   - Buka repositori Anda di GitHub → **Settings** → **Pages**.
   - Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
   - GitHub akan otomatis menjalankan workflow `Deploy Bengkel Garahan Jati to GitHub Pages` dan menayangkan situs di `https://<USERNAME_ANDA>.github.io/bengkel-garahan-jati/`.
4. **Konfigurasi Panel Admin (Firebase + Google Drive) & Google Maps Gratis**:
   - **Panel Admin & Galeri Permanen (Firebase Firestore)**: Masuk di bagian **Panel Admin** menggunakan akun Google admin terdaftar (`buat.ini2111@gmail.com`). Foto Sebelum & Sesudah yang diunggah dari HP/komputer akan tersimpan di Google Drive dan otomatis dipublikasikan permanen ke Firebase Firestore sehingga langsung tampil untuk seluruh pengunjung internet.
   - **Wajib untuk Domain GitHub Pages**: Buka **Firebase Console** proyek Anda → **Authentication → Settings → Authorized domains**, lalu tambahkan `<USERNAME_ANDA>.github.io` agar login Google Admin berfungsi di GitHub Pages.
   - **Peta Google Maps 100% Gratis**: Peta lokasi dan tombol petunjuk arah menggunakan embed & tautan resmi Google Maps gratis (tanpa API key dan tanpa kartu kredit/biaya).
   - **Nomor WhatsApp & Alamat Bengkel**: Admin dapat mengubah alamat, koordinat GPS, jam buka, dan nomor WhatsApp langsung dari situs (bagian **Lokasi** saat login admin) agar tersimpan permanen di Firestore, atau mengubah nilai bawaan di `src/data/workshopData.ts`.
