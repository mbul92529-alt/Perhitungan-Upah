SISTEM UPAH ONLINE — PT HAJE SEKULA UTAMAINDO

ISI PAKET
- index.html : antarmuka login admin dan karyawan
- config.js : konfigurasi koneksi Supabase (wajib diisi)
- schema.sql : struktur database, relasi, dan Row Level Security
- README.txt : panduan pemasangan

FITUR MVP
ADMIN/HRD:
- Login
- Tambah data karyawan dan tarif harian/lembur
- Input absensi (hadir 1, setengah hari 0,5, tidak hadir 0, sakit/izin S)
- Input komponen upah: lembur, lembur subuh, gaji bulanan, uang makan, kasbon/potongan, tambahan lain
- Rekap pengupahan bulanan

KARYAWAN:
- Login sendiri
- Hanya dapat membaca data absensi dan komponen upah miliknya melalui kebijakan database.

PEMASANGAN ONLINE
1. Buat project di https://supabase.com/
2. Buka SQL Editor, jalankan seluruh isi schema.sql.
3. Buat akun admin melalui Authentication > Users.
4. Salin UUID admin dari Authentication, lalu jalankan:
   insert into public.profiles(id,full_name,role)
   values('UUID-ADMIN','Admin HRD','admin');
5. Buka Project Settings > API, salin Project URL dan anon/public key.
6. Tempel keduanya ke config.js menggantikan YOUR-PROJECT dan YOUR_SUPABASE_ANON_KEY.
7. Upload index.html dan config.js ke root repository GitHub.
8. Aktifkan GitHub Pages: Settings > Pages > Deploy from a branch > main > /(root).
9. Buat user karyawan melalui Authentication > Users. Untuk tiap user:
   insert into public.profiles(id,full_name,role)
   values('UUID-KARYAWAN','Nama Karyawan','employee');
   insert into public.employees(profile_id,name,job_title,daily_rate,overtime_rate)
   values('UUID-KARYAWAN','Nama Karyawan','Pekerja Lapangan',130000,80000);
   Sesuaikan nominal dengan data yang disetujui perusahaan.

CATATAN PENTING DATA EXCEL
Pemeriksaan workbook menunjukkan tarif tidak seragam pada semua slip. Contoh yang tampak:
- Tarif harian Rp130.000, Rp150.000, dan Rp170.000.
- Tarif lembur Rp80.000 dan Rp100.000.
- Ada komponen lembur subuh Rp200.000.
- Ada gaji bulanan Rp5.000.000.
- Ada uang makan Rp10.000/hari dan kasbon/potongan.
Karena itu aplikasi menyediakan tarif dan komponen terpisah. Nilai contoh pada form hanya nilai awal, bukan penetapan tarif final.
Sheet absensi Desember 2026 memuat status 1, 0,5, dan S. Status S tidak dihitung sebagai hari kerja berbayar secara otomatis.

KEAMANAN
- Jangan pernah memasukkan service_role key ke config.js. Hanya gunakan anon/public key.
- Akses data dibatasi oleh Row Level Security (RLS) pada database.
- Buat akun karyawan dan tautkan profile_id dengan benar sebelum memberi kredensial login.
- Uji dengan akun admin dan akun karyawan berbeda. Pastikan karyawan tidak dapat membaca data karyawan lain.
- Untuk produksi, tambahkan proses persetujuan payroll, penguncian periode, audit log, dan backup berkala.

BATASAN VERSI INI
Ini adalah kerangka MVP online yang memerlukan konfigurasi Supabase dan publikasi GitHub Pages sebelum dapat login. Slip PDF/cetak, approval payroll, penguncian periode, dan import Excel langsung belum termasuk. Perhitungan yang ditampilkan adalah rekap awal; validasi akhir wajib mengikuti aturan upah perusahaan.
