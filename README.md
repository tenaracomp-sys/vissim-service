# Vissim License Management System

Portal pengajuan dan monitoring peminjaman lisensi PTV Vissim 9 — Laboratorium Rekayasa Transportasi, FTSP Universitas Islam Indonesia.

## Fitur yang tersedia
- Landing page dan formulir pengajuan online.
- Pencarian status pengajuan menggunakan NIM (mode demo).
- Login administrator dan dashboard ringkasan.
- Daftar pengajuan, detail, persetujuan/aktivasi, penolakan/edit status.
- Perhitungan satu bulan kalender sejak tanggal aktivasi.
- Monitoring masa berakhir dan reminder 7 hari.
- Ekspor CSV (dapat dibuka di Excel) dan cetak/simpan PDF melalui browser.
- Dark mode / light mode.
- Layout responsif desktop dan mobile.

## Menjalankan secara lokal
Karena ini aplikasi statis, jalankan dengan web server lokal. Contoh:
```bash
python -m http.server 8080
```
Buka `http://localhost:8080`.

Login demo:
- Email: `admin@uii.ac.id`
- Password: `admin123`

Data demo disimpan pada localStorage browser. Ini hanya untuk demonstrasi UI dan alur dasar, bukan penyimpanan produksi.

## Mengaktifkan Supabase online
1. Buat project di Supabase.
2. Buka SQL Editor dan jalankan `supabase-schema.sql`.
3. Buat user administrator melalui Supabase Authentication.
4. Masukkan user tersebut ke tabel `admin_users`, contoh:
```sql
insert into public.admin_users(auth_user_id,email,role)
values ('UUID_AUTH_USER','admin@uii.ac.id','admin');
```
5. Isi `config.js`:
```js
window.APP_CONFIG = {
  SUPABASE_URL: "https://PROJECT_REF.supabase.co",
  SUPABASE_ANON_KEY: "SUPABASE_ANON_PUBLIC_KEY",
  DEMO_ADMIN_EMAIL: "",
  DEMO_ADMIN_PASSWORD: ""
};
```
Gunakan hanya anon/publishable key. Jangan pernah menaruh service_role key di frontend.

### Catatan integrasi produksi
File frontend saat ini sudah menyediakan koneksi Supabase untuk autentikasi dan pengambilan/penyimpanan pengajuan dasar. Sebelum dipakai secara publik, lengkapi:
- Edge Function untuk pencarian status berdasarkan NIM yang aman, dibatasi rate-limit dan hanya mengembalikan field non-sensitif.
- Edge Function/RPC untuk aktivasi, edit, approval/rejection, dan audit log secara transaksional.
- Kebijakan RLS dan prosedur admin yang sudah diuji.
- Pengiriman email reminder melalui Edge Function + provider email.
- Migrasi mapping kolom Supabase sesuai `supabase-schema.sql`.

Mode demo lokal sudah bisa dicoba tanpa Supabase. Mode database membutuhkan penyelesaian fungsi admin dan pencarian aman di atas sebelum produksi.

## Deploy GitHub Pages
1. Buat repository GitHub dan push semua file.
2. Masuk **Settings → Pages**.
3. Pada **Build and deployment**, pilih **Deploy from a branch**.
4. Pilih branch `main`, folder `/ (root)`, lalu Save.
5. Aplikasi akan tersedia pada URL GitHub Pages repository.

Alternatif: import repository ke Vercel atau Netlify. Tidak diperlukan build command karena file statis.

## Struktur
```text
vissim-license-system/
├── index.html
├── styles.css
├── app.js
├── config.js
├── supabase-schema.sql
└── README.md
```

## Perhitungan periode
Tanggal berakhir dihitung sebagai satu bulan kalender dari tanggal aktivasi. Contoh 31 Januari → 28 Februari (atau 29 Februari pada tahun kabisat). Ini berbeda dari penambahan 30 hari tetap.


Panduan lengkap Edge Functions: `supabase/README-INTEGRATION.md`. Edge Functions `submit-loan` dan `lookup-status` wajib di-deploy untuk pengajuan online dan pencarian status yang aman. Pengajuan publik tidak membuka akses SELECT langsung ke tabel mahasiswa.
