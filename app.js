(() => {
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const cfg = window.APP_CONFIG || {};
let supabase = null, adminMode = false, currentAdminPage = 'overview', adminProfile = null;
let records = [];
const STORE = 'vissim_license_records_v1';
const fmt = d => d ? new Date(d+'T00:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}) : '—';
const isoToday = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const addMonth = date => { const d=new Date(date+'T12:00:00'); const day=d.getDate(); d.setMonth(d.getMonth()+1); if(d.getDate()<day)d.setDate(0); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const daysBetween = (a,b) => Math.ceil((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusText = s => ({PENDING:'MENUNGGU',APPROVED:'DISETUJUI',ACTIVE:'AKTIF',REJECTED:'DITOLAK',EXPIRED:'KEDALUWARSA'}[s]||s);
const statusClass = s => s==='ACTIVE'?'active':s==='PENDING'?'pending':s==='APPROVED'?'approved':s==='REJECTED'?'rejected':'expired';
function seed(){return [
{id:'demo-001',registration_number:'VLM-2026-0001',name:'Nadia Putri',nim:'215110021',phone:'081234567890',position:'Mahasiswa',bank_account:'1234567890',request_date:'2026-12-18',planned_start:'2026-12-30',planned_end:'2027-01-30',purpose:'Penelitian Tugas Akhir mengenai kinerja simpang bersinyal.',software_name:'PTV Vissim 9',status:'ACTIVE',approval_date:'2026-12-20',activation_date:'2026-12-22',expiration_date:'2027-01-22',admin_notes:'Aktivasi demo'},
{id:'demo-002',registration_number:'VLM-2026-0002',name:'Rizky Pratama',nim:'215110034',phone:'081298765432',position:'Mahasiswa',bank_account:'9876543210',request_date:'2026-12-26',planned_start:'2027-01-05',planned_end:'2027-02-05',purpose:'Pemodelan lalu lintas untuk Tugas Akhir.',software_name:'PTV Vissim 9',status:'PENDING'},
{id:'demo-003',registration_number:'VLM-2026-0003',name:'Alya Rahma',nim:'225110011',phone:'082112223333',position:'Mahasiswa',bank_account:'1122334455',request_date:'2026-12-10',planned_start:'2026-12-15',planned_end:'2027-01-15',purpose:'Analisis simulasi jaringan jalan.',software_name:'PTV Vissim 9',status:'ACTIVE',approval_date:'2026-12-12',activation_date:'2026-12-15',expiration_date:'2027-01-15',admin_notes:''}
];}
function loadLocal(){try{const x=JSON.parse(localStorage.getItem(STORE));return Array.isArray(x)?x:seed()}catch{return seed()}}
function saveLocal(){localStorage.setItem(STORE,JSON.stringify(records))}
async function init(){
 if(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase){supabase=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);try{await fetchRemote()}catch(e){console.warn(e);records=loadLocal();}}
 else records=loadLocal();
 refreshExpired(); bind(); applyTheme(localStorage.getItem('vissim_theme')||'light'); renderAdmin();
}
async function fetchRemote(){
 const {data,error}=await supabase.from('loan_requests')
  .select('id,registration_number,software_name,request_date,planned_start_date,planned_end_date,purpose,status,rejection_reason,created_at,users(id,full_name,nim,phone,position,bank_account),license_activations(id,approval_date,activation_date,expiration_date,admin_notes)')
  .order('created_at',{ascending:false});
 if(error)throw error;
 records=(data||[]).map(r=>{
  const u=Array.isArray(r.users)?r.users[0]:r.users;
  const a=Array.isArray(r.license_activations)?r.license_activations[0]:r.license_activations;
  return {...r,...(u||{}),user_id:u?.id,id:r.id,registration_number:r.registration_number,
   request_date:r.request_date,planned_start:r.planned_start_date,planned_end:r.planned_end_date,
   activation_date:a?.activation_date,expiration_date:a?.expiration_date,approval_date:a?.approval_date,
   admin_notes:a?.admin_notes,activation_id:a?.id};
 });
 const {data:profile,error:pe}=await supabase.from('admin_users').select('id,email,role').eq('auth_user_id',(await supabase.auth.getUser()).data.user.id).single();
 if(pe)throw pe; adminProfile=profile;
}
async function persistNew(r){
 if(supabase){
  const {data,error}=await supabase.functions.invoke('submit-loan',{body:{
   registration_number:r.registration_number,full_name:r.name,nim:r.nim,phone:r.phone,
   position:r.position,bank_account:r.bank_account,software_name:r.software_name,
   request_date:r.request_date,planned_start_date:r.planned_start,planned_end_date:r.planned_end,
   purpose:r.purpose
  }});
  if(error)throw error;
  if(data?.error)throw new Error(data.error);
 } else {records.unshift(r);saveLocal();}
}
function refreshExpired(){let changed=false;records.forEach(r=>{if(r.status==='ACTIVE'&&r.expiration_date&&r.expiration_date<isoToday()){r.status='EXPIRED';changed=true;}});if(changed&&!supabase)saveLocal();}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800)}
function applyTheme(theme){document.documentElement.dataset.theme=theme;localStorage.setItem('vissim_theme',theme);const dark=theme==='dark';['themeIcon','adminThemeIcon'].forEach(id=>{const el=$('#'+id);if(el)el.textContent=dark?'☀':'☾'});['themeText','adminThemeText'].forEach(id=>{const el=$('#'+id);if(el)el.textContent=dark?'Light mode':'Dark mode'});$$('.switch b').forEach(el=>el.style.transform=dark?'translateX(12px)':'translateX(0)')}
function toggleTheme(){applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark')}
function showView(name){if(adminMode){adminMode=false;$('#adminMain').classList.add('hidden');$('#publicMain').classList.remove('hidden');$('#siteFooter').classList.remove('hidden');} $$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));$$('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.view===name));$('.main-nav').classList.remove('open');window.scrollTo({top:0,behavior:'smooth'});}
function bind(){
 document.addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b){e.preventDefault();showView(b.dataset.view)}});
 $('#themeToggle').onclick=toggleTheme;$('#adminThemeToggle').onclick=toggleTheme;
 $('#mobileMenu').onclick=()=>$('.main-nav').classList.toggle('open');
 $('#sidebarToggle').onclick=()=>$('#sidebar').classList.toggle('open');
 $('#loanForm').onsubmit=submitLoan;$('#statusForm').onsubmit=checkStatus;$('#loginForm').onsubmit=login;
 $('#showPassword').onclick=()=>{const i=$('#loginForm [name=password]');i.type=i.type==='password'?'text':'password';$('#showPassword').textContent=i.type==='password'?'Lihat':'Sembunyikan'};
 $('#logoutBtn').onclick=()=>{adminMode=false;$('#adminMain').classList.add('hidden');$('#publicMain').classList.remove('hidden');$('#siteFooter').classList.remove('hidden');showView('home');toast('Anda telah keluar dari dashboard.')};
 $$('.side-link[data-admin]').forEach(b=>b.onclick=()=>{currentAdminPage=b.dataset.admin;$('#sidebar').classList.remove('open');renderAdmin()});
 $('#todayLabel').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
function submitLoan(e){e.preventDefault();const f=new FormData(e.target),r={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),registration_number:`VLM-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,name:f.get('name').trim(),nim:f.get('nim').trim(),phone:f.get('phone').trim(),position:f.get('position').trim(),bank_account:f.get('bank_account').trim(),request_date:isoToday(),planned_start:f.get('planned_start'),planned_end:f.get('planned_end'),purpose:f.get('purpose').trim(),software_name:'PTV Vissim 9',status:'PENDING'};if(!/^[0-9]{6,20}$/.test(r.nim)){toast('NIM harus berupa 6–20 digit angka.');return}if(r.planned_end<r.planned_start){toast('Tanggal selesai harus setelah tanggal mulai.');return}if(records.some(x=>x.nim===r.nim&&['PENDING','APPROVED','ACTIVE'].includes(x.status))){toast('Masih ada pengajuan aktif untuk NIM tersebut.');return}
 persistNew(r).then(()=>{e.target.reset();toast('Pengajuan berhasil dikirim. Nomor: '+r.registration_number);showView('status');$('#searchNim').value=r.nim;renderStatus(r.nim)}).catch(err=>toast('Gagal menyimpan pengajuan: '+(err.message||'periksa konfigurasi database.')))}
function checkStatus(e){e.preventDefault();renderStatus($('#searchNim').value.trim(),$('#searchPhoneLast4')?.value.trim()||'')}
async function renderStatus(nim, phoneLast4=''){
 const host=$('#statusResult');if(!nim){host.innerHTML='';return}
 if(supabase){
  host.innerHTML='<div class="empty-state">Memeriksa data pengajuan...</div>';
  try{
   const {data,error}=await supabase.functions.invoke('lookup-status',{body:{nim,phone_last4:phoneLast4}});
   if(error)throw error;
   if(data?.error)throw new Error(data.error);
   const found=data?.records||[];
   renderStatusCards(host,found); return;
  }catch(err){host.innerHTML=`<div class="empty-state">${esc(err.message||'Pencarian gagal. Coba kembali.')}</div>`;return;}
 }
 const found=records.filter(r=>r.nim===nim).sort((a,b)=>(b.request_date||'').localeCompare(a.request_date||''));
 renderStatusCards(host,found);
}
function renderStatusCards(host,found){if(!found.length){host.innerHTML='<div class="empty-state">Tidak ditemukan pengajuan dengan NIM tersebut. Periksa kembali NIM atau hubungi administrator laboratorium.</div>';return}host.innerHTML=found.map(r=>{const left=r.expiration_date?daysBetween(isoToday(),r.expiration_date):null;const total=r.activation_date&&r.expiration_date?Math.max(1,daysBetween(r.activation_date,r.expiration_date)):30;const pct=left===null?0:Math.max(0,Math.min(100,Math.round(left/total*100)));return `<div class="result-card"><div class="result-head"><div><h3>${esc(r.name)}</h3><div class="result-meta">${esc(r.nim)} · ${esc(r.registration_number)}</div></div><span class="status-badge ${statusClass(r.status)}">${statusText(r.status)}</span></div><div class="result-grid"><div><small>SOFTWARE</small><strong>PTV Vissim 9</strong></div><div><small>TANGGAL PENGAJUAN</small><strong>${fmt(r.request_date)}</strong></div><div><small>TANGGAL PERSETUJUAN</small><strong>${fmt(r.approval_date)}</strong></div><div><small>TANGGAL AKTIVASI</small><strong>${fmt(r.activation_date)}</strong></div><div><small>TANGGAL BERAKHIR</small><strong>${fmt(r.expiration_date)}</strong></div><div><small>SISA MASA PEMINJAMAN</small><strong>${left===null?'Menunggu aktivasi':left<0?'Berakhir':left+' hari'}</strong></div></div>${r.status==='ACTIVE'?`<div style="margin-top:20px"><div style="display:flex;justify-content:space-between;font-size:8px;color:var(--muted)"><span>MASA LISENSI</span><b>${pct}% tersisa</b></div><div class="progress-track"><span style="width:${pct}%"></span></div></div>`:''}${r.status==='PENDING'?'<p class="muted" style="font-size:10px;margin:18px 0 0">Pengajuan Anda sedang diverifikasi oleh administrator.</p>':''}${r.status==='REJECTED'?`<p class="muted" style="font-size:10px;margin:18px 0 0">Alasan penolakan: ${esc(r.rejection_reason||'Tidak dicantumkan.')}</p>`:''}</div>`}).join('')}
async function login(e){e.preventDefault();const f=new FormData(e.target),email=f.get('email'),password=f.get('password');if(supabase){const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error){toast('Login gagal: '+error.message);return}const {data:role}=await supabase.from('admin_users').select('role').eq('auth_user_id',data.user.id).single();if(!role||role.role!=='admin'){await supabase.auth.signOut();toast('Akun tidak memiliki akses administrator.');return}try{await fetchRemote()}catch(err){toast('Gagal memuat data: '+err.message);return}}else if(email!==cfg.DEMO_ADMIN_EMAIL||password!==cfg.DEMO_ADMIN_PASSWORD){toast('Email atau password demo tidak sesuai.');return}adminMode=true;$('#publicMain').classList.add('hidden');$('#siteFooter').classList.add('hidden');$('#adminMain').classList.remove('hidden');renderAdmin();toast('Login berhasil. Selamat datang, Administrator.')}
function renderAdmin(){if(!$('#adminPage'))return;refreshExpired();const pages={overview:renderOverview,requests:()=>renderTable('all'),active:()=>renderTable('active'),reminders:renderReminders,reports:renderReports,settings:renderSettings};const titles={overview:'Overview',requests:'Data peminjaman',active:'Peminjaman aktif',reminders:'Reminder & expiration',reports:'Laporan',settings:'Pengaturan'};$('#adminPageTitle').textContent=titles[currentAdminPage];$$('.side-link[data-admin]').forEach(b=>b.classList.toggle('active',b.dataset.admin===currentAdminPage));$('#pendingCount').textContent=records.filter(r=>r.status==='PENDING').length;pages[currentAdminPage]();refreshNotificationCenter();}

async function refreshNotificationCenter(){
 async function refreshNotificationCenter() {
    const host = $('#adminPage');
    if (!host || !adminMode) return;

    // Tampilkan panel terlebih dahulu
    const existing = $('#notificationCenter', host);
    if (!existing) {
        host.insertAdjacentHTML('afterbegin', `
            <section id="notificationCenter"
                class="admin-card" style="margin-bottom:18px">
                <div class="card-heading">
                    <h3>♧ Pusat notifikasi</h3>
                    <small>Memuat notifikasi...</small>
                </div>
                <div class="empty-table">Mengambil data notifikasi...</div>
            </section>
        `);
    }

    let items = [];
    let loadError = null;

    try {
        if (supabase) {
            const { data, error } = await supabase
                .from('admin_notifications')
                .select('id,notification_type,title,message,is_read,created_at')
                .order('created_at', { ascending: false })
                .limit(12);

            if (error) throw error;
            items = data || [];
        }
    } catch (error) {
        loadError = error;
        console.error('Gagal memuat notifikasi:', error);
    }

    const unread = items.filter(n => !n.is_read).length;

    const content = loadError
        ? `<div class="empty-table">
            Notifikasi gagal dimuat: ${esc(loadError.message)}
           </div>`
        : items.length
            ? items.map(n => `
                <div class="settings-row"
                    style="align-items:flex-start;gap:14px">
                    <div style="min-width:0;flex:1">
                        <strong>${esc(n.title)}</strong>
                        ${n.is_read ? '' : '<span class="badge pending">BARU</span>'}
                        <small style="display:block;margin-top:5px">
                            ${esc(n.message)}
                        </small>
                        <small style="display:block;margin-top:5px">
                            ${new Date(n.created_at).toLocaleString('id-ID')}
                        </small>
                    </div>
                    ${n.is_read ? '' : `
                        <button class="icon-btn"
                            onclick="window.vissimMarkNotificationRead('${esc(n.id)}')">
                            Tandai dibaca
                        </button>
                    `}
                </div>
            `).join('')
            : '<div class="empty-table">Belum ada notifikasi.</div>';

    const panel = `
        <section id="notificationCenter"
            class="admin-card" style="margin-bottom:18px">
            <div class="card-heading">
                <h3>♧ Pusat notifikasi</h3>
                <small>${unread} belum dibaca</small>
            </div>
            ${content}
        </section>
    `;

    const current = $('#notificationCenter', host);
    if (current) {
        current.outerHTML = panel;
    }
}
window.vissimMarkNotificationRead=async id=>{
 if(!supabase){toast('Notifikasi hanya tersedia saat terhubung ke Supabase.');return;}
 const {error}=await supabase.from('admin_notifications').update({is_read:true}).eq('id',id);
 if(error){toast('Gagal memperbarui notifikasi: '+error.message);return;}
 await refreshNotificationCenter();
 toast('Notifikasi ditandai sudah dibaca.');
};

function stat(label,value,icon,foot){return `<div class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`}
function renderOverview(){const pending=records.filter(r=>r.status==='PENDING').length,active=records.filter(r=>r.status==='ACTIVE').length,expired=records.filter(r=>r.status==='EXPIRED').length,soon=records.filter(r=>r.status==='ACTIVE'&&daysBetween(isoToday(),r.expiration_date)<=7).length;$('#adminPage').innerHTML=`<div class="admin-heading"><div><div class="eyebrow">RINGKASAN SISTEM</div><h1>Overview</h1><p>Pantau aktivitas peminjaman lisensi PTV Vissim 9.</p></div><button class="btn btn-primary admin-btn" onclick="window.vissimGo('requests')">Kelola pengajuan ↗</button></div><div class="stats-grid">${stat('Total pengajuan',records.length,'▤','Seluruh data tersimpan')}${stat('Menunggu persetujuan',pending,'◷','Perlu ditinjau')}${stat('Peminjaman aktif',active,'◉','Lisensi sedang berjalan')}${stat('Segera berakhir',soon,'!','Dalam 7 hari ke depan')}</div><div class="admin-grid"><div class="admin-card"><div class="card-heading"><h3>Pengajuan terbaru</h3><small>${records.length} data</small></div>${tableHTML(records.slice().sort((a,b)=>b.request_date.localeCompare(a.request_date)).slice(0,6),false)}</div><div class="admin-card"><div class="card-heading"><h3>Reminder peminjaman</h3><small>Perlu perhatian</small></div>${reminderHTML()}</div></div>`}
function tableHTML(rows,actions=true){if(!rows.length)return '<div class="empty-table">Belum ada data peminjaman.</div>';return `<div class="table-wrap"><table><thead><tr><th>PEMINJAM</th><th>NIM</th><th>TANGGAL PENGAJUAN</th><th>STATUS</th>${actions?'<th>AKSI</th>':''}</tr></thead><tbody>${rows.map(r=>`<tr><td class="person-cell"><strong>${esc(r.name)}</strong><small>${esc(r.registration_number)}</small></td><td>${esc(r.nim)}</td><td>${fmt(r.request_date)}</td><td><span class="badge ${statusClass(r.status)}">${statusText(r.status)}</span></td>${actions?`<td><div class="table-actions"><button class="icon-btn" onclick="window.vissimDetail('${r.id}')">Detail</button>${r.status==='PENDING'?`<button class="icon-btn" onclick="window.vissimApprove('${r.id}')">ACC</button>`:''}</div></td>`:''}</tr>`).join('')}</tbody></table></div>`}
function reminderHTML(){const rows=records.filter(r=>r.status==='ACTIVE').map(r=>({...r,left:daysBetween(isoToday(),r.expiration_date)})).filter(r=>r.left<=7).sort((a,b)=>a.left-b.left);if(!rows.length)return '<div class="empty-table">Tidak ada lisensi yang segera berakhir.</div>';return rows.map(r=>`<div class="reminder-item"><i class="reminder-dot" style="background:${r.left<=3?'var(--red)':'var(--amber)'}"></i><div><strong>${esc(r.name)}</strong><small>${esc(r.nim)} · ${r.left<0?'Kedaluwarsa':r.left===0?'Berakhir hari ini':r.left+' hari lagi'}</small></div><span class="reminder-date">${fmt(r.expiration_date)}</span></div>`).join('')}
function renderTable(mode){let rows=records.filter(r=>mode==='active'?r.status==='ACTIVE':true);$('#adminPage').innerHTML=`<div class="admin-heading"><div><div class="eyebrow">MANAJEMEN DATA</div><h1>${mode==='active'?'Peminjaman aktif':'Data peminjaman'}</h1><p>Kelola, tinjau, dan perbarui data pengajuan lisensi.</p></div><button class="btn btn-outline admin-btn" onclick="window.vissimExport('csv')">Unduh CSV ↓</button></div><div class="admin-card"><div class="toolbar"><input id="tableSearch" placeholder="Cari nama atau NIM..." /><select id="statusFilter"><option value="">Semua status</option><option>PENDING</option><option>APPROVED</option><option>ACTIVE</option><option>REJECTED</option><option>EXPIRED</option></select><span class="spacer"></span><span id="tableCount" class="muted" style="font-size:9px"></span></div><div id="loanTable">${tableHTML(rows)}</div></div>`;const update=()=>{const q=$('#tableSearch').value.toLowerCase(),s=$('#statusFilter').value;const filtered=rows.filter(r=>(!s||r.status===s)&&(`${r.name} ${r.nim} ${r.registration_number}`).toLowerCase().includes(q));$('#loanTable').innerHTML=tableHTML(filtered);$('#tableCount').textContent=`${filtered.length} data`};$('#tableSearch').oninput=update;$('#statusFilter').onchange=update;update()}
function renderReminders(){const list=records.filter(r=>r.status==='ACTIVE').map(r=>({...r,left:daysBetween(isoToday(),r.expiration_date)})).sort((a,b)=>a.left-b.left);$('#adminPage').innerHTML=`<div class="admin-heading"><div><div class="eyebrow">MONITORING LISENSI</div><h1>Reminder & expiration</h1><p>Pantau periode lisensi aktif dan masa berakhirnya.</p></div></div><div class="admin-card"><div class="card-heading"><h3>Daftar masa peminjaman</h3><small>Urut berdasarkan tanggal berakhir</small></div>${list.length?list.map(r=>`<div class="reminder-item"><i class="reminder-dot" style="background:${r.left<=3?'var(--red)':r.left<=7?'var(--amber)':'var(--green)'}"></i><div><strong>${esc(r.name)} · ${esc(r.nim)}</strong><small>${esc(r.registration_number)} · Aktivasi ${fmt(r.activation_date)}</small></div><span class="reminder-date">${r.left<0?'Kedaluwarsa':r.left===0?'Hari ini':r.left+' hari lagi'} · ${fmt(r.expiration_date)}</span><button class="icon-btn" onclick="window.vissimDetail('${r.id}')">Detail</button></div>`).join(''):'<div class="empty-table">Belum ada peminjaman aktif.</div>'}</div>`}
function renderReports(){const active=records.filter(r=>r.status==='ACTIVE').length;$('#adminPage').innerHTML=`<div class="admin-heading"><div><div class="eyebrow">EKSPOR DATA</div><h1>Laporan peminjaman</h1><p>Unduh rekapitulasi data peminjaman lisensi kapan saja.</p></div></div><div class="report-summary"><div class="report-box"><small>TOTAL DATA</small><strong>${records.length}</strong></div><div class="report-box"><small>PEMINJAMAN AKTIF</small><strong>${active}</strong></div><div class="report-box"><small>PERIODE LAPORAN</small><strong>Semua waktu</strong></div></div><div class="admin-card"><div class="card-heading"><h3>Ekspor laporan</h3><small>Data identitas dan tanggal peminjaman</small></div><div class="toolbar"><input id="reportFrom" type="date" aria-label="Dari tanggal"/><input id="reportTo" type="date" aria-label="Sampai tanggal"/><select id="reportStatus"><option value="">Semua status</option><option>ACTIVE</option><option>EXPIRED</option><option>PENDING</option><option>REJECTED</option></select></div><div class="toolbar"><button class="btn btn-primary admin-btn" onclick="window.vissimExport('csv',true)">Unduh Excel-compatible CSV ↓</button><button class="btn btn-outline admin-btn" onclick="window.vissimPrint()">Cetak / Simpan PDF ↗</button></div><div class="muted" style="font-size:9px">Laporan mencakup nama, NIM, telepon, jabatan, tanggal pengajuan, tanggal persetujuan, tanggal aktivasi, tanggal berakhir, dan status.</div></div>`}
function renderSettings(){$('#adminPage').innerHTML=`<div class="admin-heading"><div><div class="eyebrow">KONFIGURASI</div><h1>Pengaturan</h1><p>Informasi sistem dan preferensi administrator.</p></div></div><div class="admin-card"><div class="settings-row"><div><strong>Nama sistem</strong><small>Vissim License Management System</small></div><span class="badge active">Aktif</span></div><div class="settings-row"><div><strong>Software</strong><small>PTV Vissim 9</small></div></div><div class="settings-row"><div><strong>Durasi standar peminjaman</strong><small>Satu bulan kalender sejak tanggal aktivasi administrator.</small></div><strong>1 bulan</strong></div><div class="settings-row"><div><strong>Tema tampilan</strong><small>Gunakan tombol tema pada bagian kanan atas.</small></div><button class="btn btn-outline admin-btn" onclick="window.vissimTheme()">Ganti tema ◐</button></div><div class="settings-row"><div><strong>Mode penyimpanan</strong><small>${supabase?'Supabase PostgreSQL':'Demo lokal (localStorage)'}</small></div><span class="badge ${supabase?'active':'pending'}">${supabase?'ONLINE':'DEMO'}</span></div><div class="settings-row"><div><strong>Data demo</strong><small>Reset data lokal ke data contoh awal (hanya mode demo).</small></div><button class="btn btn-outline admin-btn" onclick="window.vissimReset()" ${supabase?'disabled':''}>Reset demo</button></div></div>`}
function modal(title,body,actions){const old=$('.modal-backdrop');if(old)old.remove();const el=document.createElement('div');el.className='modal-backdrop';el.innerHTML=`<div class="modal"><div class="modal-head"><h3>${title}</h3><button class="modal-close" onclick="this.closest('.modal-backdrop').remove()">×</button></div>${body}${actions||''}</div>`;el.onclick=e=>{if(e.target===el)el.remove()};document.body.appendChild(el);return el}
window.vissimDetail=id=>{const r=records.find(x=>x.id===id);if(!r)return;modal('Detail peminjaman',`<div class="modal-grid">${[['Nama',r.name],['NIM',r.nim],['Telepon',r.phone],['Jabatan',r.position],['NOREK',r.bank_account],['Nomor registrasi',r.registration_number],['Tanggal pengajuan',fmt(r.request_date)],['Tanggal persetujuan',fmt(r.approval_date)],['Tanggal aktivasi',fmt(r.activation_date)],['Tanggal berakhir',fmt(r.expiration_date)],['Status',statusText(r.status)],['Keperluan',r.purpose]].map(([a,b])=>`<label>${a}<input disabled value="${esc(b||'—')}"/></label>`).join('')}</div><div class="modal-actions"><button class="btn btn-outline admin-btn" onclick="window.vissimEdit('${id}')">Edit data</button>${r.status==='PENDING'?`<button class="btn btn-primary admin-btn" onclick="window.vissimApprove('${id}')">Setujui / aktivasi</button>`:''}<button class="btn btn-outline admin-btn" onclick="this.closest('.modal-backdrop').remove()">Tutup</button></div>`)}
window.vissimApprove=id=>{const r=records.find(x=>x.id===id);if(!r)return;const body=`<div class="muted" style="font-size:10px;margin-bottom:15px">Setujui pengajuan <strong>${esc(r.name)}</strong> dan tentukan tanggal aktivasi lisensi. Masa peminjaman berlangsung satu bulan kalender.</div><label>Tanggal aktivasi<input id="activationDate" type="date" value="${isoToday()}"/></label><label style="display:block;margin-top:12px">Catatan administrator<textarea id="activationNote" rows="2"></textarea></label>`;const m=modal('Persetujuan & aktivasi',body,`<div class="modal-actions"><button class="btn btn-outline admin-btn" onclick="this.closest('.modal-backdrop').remove()">Batal</button><button class="btn btn-primary admin-btn" id="confirmApprove">Aktifkan lisensi</button></div>`);$('#confirmApprove',m).onclick=async()=>{const start=$('#activationDate',m).value;if(!start){toast('Tanggal aktivasi wajib diisi.');return}const expiry=addMonth(start),note=$('#activationNote',m).value;
 try{
  if(supabase){
   const {error:ue}=await supabase.from('loan_requests').update({status:'ACTIVE',updated_at:new Date().toISOString()}).eq('id',id);if(ue)throw ue;
   const {error:ae}=await supabase.from('license_activations').upsert({loan_request_id:id,approved_by:adminProfile.id,approval_date:isoToday(),activation_date:start,expiration_date:expiry,admin_notes:note},{onConflict:'loan_request_id'});if(ae)throw ae;
   await supabase.from('audit_logs').insert({admin_id:adminProfile.id,loan_request_id:id,action:'ACTIVATE',old_data:{status:r.status},new_data:{status:'ACTIVE',activation_date:start,expiration_date:expiry}});
   await fetchRemote();
  }else{r.status='ACTIVE';r.approval_date=isoToday();r.activation_date=start;r.expiration_date=expiry;r.admin_notes=note;saveLocal();}
  m.remove();renderAdmin();toast('Pengajuan disetujui. Lisensi aktif hingga '+fmt(expiry));
 }catch(err){toast('Gagal mengaktifkan: '+err.message)}
}}
window.vissimEdit=id=>{const r=records.find(x=>x.id===id);if(!r)return;const body=`<form id="editRecordForm" class="modal-grid"><label>Nama<input name="name" value="${esc(r.name)}" required/></label><label>NIM<input name="nim" value="${esc(r.nim)}" required/></label><label>Telepon<input name="phone" value="${esc(r.phone)}"/></label><label>Jabatan<input name="position" value="${esc(r.position)}"/></label><label class="full">NOREK<input name="bank_account" value="${esc(r.bank_account)}"/></label><label>Tanggal aktivasi<input name="activation_date" type="date" value="${r.activation_date||''}"/></label><label>Status<select name="status"><option ${r.status==='PENDING'?'selected':''}>PENDING</option><option ${r.status==='APPROVED'?'selected':''}>APPROVED</option><option ${r.status==='ACTIVE'?'selected':''}>ACTIVE</option><option ${r.status==='REJECTED'?'selected':''}>REJECTED</option><option ${r.status==='EXPIRED'?'selected':''}>EXPIRED</option></select></label><label class="full">Keperluan<textarea name="purpose">${esc(r.purpose)}</textarea></label><label class="full">Alasan penolakan<textarea name="rejection_reason">${esc(r.rejection_reason||'')}</textarea></label></form>`;const m=modal('Edit data peminjaman',body,`<div class="modal-actions"><button class="btn btn-outline admin-btn" onclick="this.closest('.modal-backdrop').remove()">Batal</button><button class="btn btn-primary admin-btn" id="saveEdit">Simpan perubahan</button></div>`);$('#saveEdit',m).onclick=async()=>{const f=new FormData($('#editRecordForm',m));const old={status:r.status,name:r.name,nim:r.nim};const a=f.get('activation_date');const newStatus=f.get('status');if(newStatus==='ACTIVE'&&!a&&!r.activation_date){toast('Tanggal aktivasi wajib untuk status aktif.');return}
 const patch={name:f.get('name'),nim:f.get('nim'),phone:f.get('phone'),position:f.get('position'),bank_account:f.get('bank_account'),purpose:f.get('purpose'),rejection_reason:f.get('rejection_reason'),status:newStatus};
 try{
  if(supabase){
   const {error:ue}=await supabase.from('users').update({full_name:patch.name,nim:patch.nim,phone:patch.phone,position:patch.position,bank_account:patch.bank_account}).eq('id',r.id_user||r.user_id);if(ue)throw ue;
   const {error:le}=await supabase.from('loan_requests').update({purpose:patch.purpose,rejection_reason:patch.rejection_reason,status:patch.status,updated_at:new Date().toISOString()}).eq('id',id);if(le)throw le;
   if(a){const {error:ae}=await supabase.from('license_activations').upsert({loan_request_id:id,approved_by:adminProfile.id,approval_date:r.approval_date||isoToday(),activation_date:a,expiration_date:addMonth(a),admin_notes:r.admin_notes||''},{onConflict:'loan_request_id'});if(ae)throw ae}
   await supabase.from('audit_logs').insert({admin_id:adminProfile.id,loan_request_id:id,action:'UPDATE',old_data:old,new_data:patch});
   await fetchRemote();
  }else{Object.assign(r,patch);if(a){r.activation_date=a;r.expiration_date=addMonth(a);r.approval_date=r.approval_date||isoToday()}saveLocal();}
  m.remove();renderAdmin();toast('Data peminjaman berhasil diperbarui.');
 }catch(err){toast('Gagal menyimpan perubahan: '+err.message)}
}}
window.vissimExport=(type,filtered=false)=>{let rows=records.slice();if(filtered){const from=$('#reportFrom')?.value,to=$('#reportTo')?.value,s=$('#reportStatus')?.value;rows=rows.filter(r=>(!from||r.request_date>=from)&&(!to||r.request_date<=to)&&(!s||r.status===s))}const cols=['Nomor Registrasi','Nama','NIM','Telepon','Jabatan','Tanggal Pengajuan','Tanggal Persetujuan','Tanggal Aktivasi','Tanggal Berakhir','Status'];const data=rows.map(r=>[r.registration_number,r.name,r.nim,r.phone,r.position, r.request_date,r.approval_date||'',r.activation_date||'',r.expiration_date||'',statusText(r.status)]);const csv=[cols,...data].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='laporan-peminjaman-vissim-'+isoToday()+'.csv';a.click();URL.revokeObjectURL(url);toast('Laporan berhasil diunduh.')}
window.vissimPrint=()=>{const rows=records.map(r=>`<tr><td>${esc(r.registration_number)}</td><td>${esc(r.name)}</td><td>${esc(r.nim)}</td><td>${fmt(r.approval_date)}</td><td>${fmt(r.activation_date)}</td><td>${fmt(r.expiration_date)}</td><td>${statusText(r.status)}</td></tr>`).join('');const w=window.open('','_blank');w.document.write(`<html><head><title>Laporan Peminjaman Vissim</title><style>body{font:12px Arial;padding:35px;color:#17233a}h2,p{text-align:center;margin:5px}table{width:100%;border-collapse:collapse;margin-top:30px}td,th{border:1px solid #aaa;padding:8px;text-align:left;font-size:10px}th{background:#edf1f7}.sign{margin:50px 30px 0 auto;width:180px;text-align:center}</style></head><body><h2>UNIVERSITAS ISLAM INDONESIA</h2><p>FAKULTAS TEKNIK SIPIL DAN PERENCANAAN</p><p>LABORATORIUM REKAYASA TRANSPORTASI</p><hr><h2 style="margin-top:25px">LAPORAN PEMINJAMAN LISENSI PTV VISSIM 9</h2><p>Dicetak: ${fmt(isoToday())}</p><table><tr><th>Registrasi</th><th>Nama</th><th>NIM</th><th>Tgl ACC</th><th>Tgl Aktivasi</th><th>Tgl Berakhir</th><th>Status</th></tr>${rows}</table><div class="sign">Yogyakarta, ${fmt(isoToday())}<br><br><br><br>Administrator</div><script>window.print()<\/script></body></html>`);w.document.close()}
window.vissimGo=p=>{currentAdminPage=p;renderAdmin()}
window.vissimTheme=toggleTheme;
window.vissimReset=()=>{if(confirm('Reset seluruh data demo ke data awal?')){records=seed();saveLocal();renderAdmin();toast('Data demo telah direset.')}}
init();
})();