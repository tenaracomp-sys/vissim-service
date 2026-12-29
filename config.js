/*
  Konfigurasi backend.
  Isi SUPABASE_URL dan SUPABASE_ANON_KEY untuk mengaktifkan database online.
  Tanpa konfigurasi, aplikasi berjalan dalam mode demo menggunakan localStorage.
  Jangan pernah memasukkan Supabase service_role key ke file frontend.
*/
window.APP_CONFIG = {
  SUPABASE_URL: "https://lopausspuxmhkzdlqgsj.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_--OVN97NUOmg5epNxWZ6-A_NoAyOy--",
  DEMO_ADMIN_EMAIL: "admin@uii.ac.id",
  DEMO_ADMIN_PASSWORD: "admin123"
};
