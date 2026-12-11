SISTEM UPAH PT HAJE SEKULA UTAMAINDO
Website: https://mbul92529-alt.github.io/Perhitungan-Upah/

ARSITEKTUR
- Tampilan website: GitHub Pages.
- Penyimpanan bersama: Google Sheets.
- Backend: Google Apps Script Web App.
- Karyawan tidak perlu membuat akun atau password. Setiap karyawan memakai tautan pribadi.
- HRD masuk ke panel pengelolaan dengan kode rahasia yang hanya disimpan di Script Properties.

LANGKAH PEMASANGAN BACKEND
1. Buat Google Spreadsheet baru bernama "DATABASE SISTEM UPAH HAJE".
2. Dari spreadsheet, pilih Extensions > Apps Script.
3. Hapus kode awal, lalu salin seluruh isi file Code.gs dari repository ini ke editor Apps Script.
4. Simpan. Pilih fungsi setup lalu klik Run. Berikan izin akses yang diminta.
5. Buka Project Settings (ikon roda gigi) > Script Properties. Pastikan terdapat SPREADSHEET_ID dan ADMIN_KEY. Simpan ADMIN_KEY untuk HRD; jangan bagikan kepada karyawan.
6. Klik Deploy > New deployment > pilih Web app.
7. Execute as: Me. Who has access: Anyone. Klik Deploy dan salin URL Web App yang berakhiran /exec.
8. Buka file config.js di repository GitHub, ganti ISI_URL_WEB_APP_GOOGLE_APPS_SCRIPT dengan URL /exec tersebut, lalu Commit changes.
9. Tunggu GitHub Pages memperbarui website.

PENGGUNAAN
- HRD buka website > Panel HRD > masukkan ADMIN_KEY.
- Tambahkan karyawan, jabatan, dan upah harian.
- Masukkan absensi dan komponen upah (lembur, lembur subuh, uang makan, kasbon/potongan, tambahan).
- Buka tab Tautan Slip, buat tautan pribadi, lalu kirimkan kepada karyawan yang bersangkutan.
- Karyawan buka tautan itu untuk melihat slip sendiri. Tautan dapat dicetak atau disimpan sebagai PDF.
- Jika tautan bocor, HRD reset tautan tersebut; tautan lama tidak berlaku.

CATATAN PENTING
- File Code.gs ini harus dijalankan pada Apps Script yang dibuat dari Google Spreadsheet agar setup() dapat menemukan spreadsheet aktif.
- Jangan mengubah atau membagikan ADMIN_KEY. Kode ini dimasukkan HRD saat membuka panel; tidak ditanam di file publik GitHub.
- Tautan karyawan adalah rahasia akses. Siapa pun yang memiliki tautan dapat melihat slip milik pemegang tautan itu.
- GitHub Pages sendiri tidak menyimpan data. Seluruh data bersama disimpan di Google Sheets.
- Versi ini merupakan implementasi awal. Sebelum dipakai untuk penggajian resmi, uji beberapa contoh perhitungan dan cocokkan dengan aturan upah perusahaan, termasuk gaji bulanan, tarif lembur, dan komponen khusus. Rumus upah dasar saat ini adalah upah harian x total hari efektif (status 1 atau 0,5); komponen tambahan dan potongan diinput terpisah.
