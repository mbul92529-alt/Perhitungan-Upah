SISTEM UPAH PT HAJE SEKULA UTAMAINDO
Versi GitHub Pages - tanpa login/password

ISI FOLDER
- index.html : halaman slip upah karyawan.
- config.js  : konfigurasi koneksi Supabase.
- schema.sql : struktur database dan pengamanan token.

MODEL AKSES
1. Tidak ada formulir login/password.
2. Setiap karyawan menerima tautan pribadi dengan token acak.
3. Token hanya memberikan akses ke slip karyawan yang bersangkutan.
4. Token disimpan di database dalam bentuk hash, bukan teks asli.
5. Data upah tidak ditaruh di file GitHub.
6. HRD mengelola data melalui Supabase Table Editor. Website ini belum menyediakan panel input HRD karena panel publik tanpa autentikasi tidak aman.

LANGKAH PENERAPAN
A. DATABASE
1. Buat project di https://supabase.com
2. Buka SQL Editor > New query.
3. Salin seluruh isi schema.sql, lalu klik Run.
4. Buka Project Settings > API, salin Project URL dan anon/publishable key.
5. Isi dua nilai tersebut pada config.js. Jangan gunakan service_role key.

B. GITHUB PAGES
1. Upload index.html dan config.js ke repository GitHub.
2. Aktifkan Settings > Pages > Deploy from a branch.
3. Pilih branch main dan folder /root, lalu Save.
4. Buka alamat GitHub Pages repository.

C. DATA KARYAWAN DAN TAUTAN PRIBADI
1. Supabase > Table Editor > employees > Insert row.
2. Isi name, job_title, daily_rate, active=true. Simpan.
3. Di SQL Editor jalankan: select encode(gen_random_bytes(32),'hex') as token_pribadi;
4. Salin token hasilnya. Jangan bagikan token ini ke orang lain.
5. Jalankan SQL berikut (ganti TOKEN dan UUID):
   update public.employees
   set access_token_hash = encode(digest('TOKEN','sha256'),'hex')
   where id = 'UUID_KARYAWAN';
6. Berikan tautan kepada karyawan:
   https://USERNAME.github.io/NAMA-REPO/?akses=TOKEN&bulan=2026-12
7. Untuk periode lain, ubah parameter bulan, contoh 2027-01.

D. INPUT ABSENSI DAN KOMPONEN UPAH
HRD memasukkan data pada Supabase > Table Editor:
- attendance: employee_id, work_date, status (1, 0.5, 0, S).
- payroll_items: employee_id, item_date, kind, amount, notes.
Jenis komponen yang dikenali: LEMBUR, LEMBUR SUBUH, UANG MAKAN,
KASBON / POTONGAN. Jenis lain masuk sebagai tambahan lain.

PENTING TENTANG KEAMANAN
- Tautan token adalah kunci akses pribadi. Siapa pun yang memiliki tautan dapat melihat slip karyawan tersebut.
- Jika tautan tersebar, nonaktifkan karyawan (active=false), buat token baru dan perbarui hash.
- Jangan membuat daftar tautan karyawan pada halaman publik.
- Jangan memasukkan data gaji, token asli, atau service_role key ke GitHub.
- GitHub Pages hanya menyajikan tampilan. Database dan kontrol akses berada di Supabase.
- Admin/HRD tidak dapat mengubah data melalui halaman publik ini. Perubahan dilakukan dari dashboard Supabase yang aksesnya hanya diberikan kepada HRD.
