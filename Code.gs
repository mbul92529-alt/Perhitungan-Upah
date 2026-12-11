/**
 * BACKEND SISTEM UPAH PT HAJE SEKULA UTAMAINDO
 * Dipasang sebagai Google Apps Script yang terikat ke Google Sheet.
 * Jalankan setup() satu kali dari editor Apps Script.
 */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Buka Apps Script dari Google Sheet melalui Extensions > Apps Script.');
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
  const defs = {
    employees: ['id','name','job_title','daily_rate','token_hash','active','created_at'],
    attendance: ['id','employee_id','work_date','status'],
    payroll_items: ['id','employee_id','item_date','kind','amount','notes']
  };
  Object.keys(defs).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(defs[name]);
  });
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_KEY')) {
    PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,''));
  }
  Logger.log('Setup selesai. ADMIN_KEY: ' + PropertiesService.getScriptProperties().getProperty('ADMIN_KEY'));
}
function doGet(e) {
  const p = e.parameter || {}, action = p.action || '', callback = /^[a-zA-Z_$][\w$]*$/.test(p.callback || '') ? p.callback : '';
  let result;
  try {
    if (action === 'slip') result = getSlip_(p.token, p.month);
    else if (action === 'adminData') { requireSession_(p.sessionId); result = getAdminData_(); }
    else result = {ok:false,error:'Aksi tidak dikenal.'};
  } catch(err) { result = {ok:false,error:String(err.message || err)}; }
  const json = JSON.stringify(result);
  return ContentService.createTextOutput(callback ? callback + '(' + json + ');' : json)
    .setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
}
function doPost(e) {
  let out = {ok:false};
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    requireAdmin_(body.adminKey);
    const ss = db_(), action = body.action;
    if (action === 'saveEmployee') {
      const x = body.employee || {};
      if (!x.name) throw new Error('Nama karyawan wajib diisi.');
      const sh = ss.getSheetByName('employees'), rows = read_(sh), id = x.id || Utilities.getUuid();
      const old = rows.find(r => r.id === id);
      const record = {id,name:String(x.name),job_title:String(x.job_title||''),daily_rate:Number(x.daily_rate||0),token_hash:old?old.token_hash:'',active:true,created_at:old?old.created_at:new Date().toISOString()};
      upsert_(sh, record); out = {ok:true};
    } else if (action === 'saveAttendance') {
      const x = body.record || {};
      if (!x.employee_id || !x.work_date) throw new Error('Karyawan dan tanggal wajib diisi.');
      if (!['1','0.5','0','S'].includes(String(x.status))) throw new Error('Status absensi tidak valid.');
      upsert_(ss.getSheetByName('attendance'), {id:String(x.employee_id)+'_'+String(x.work_date),employee_id:x.employee_id,work_date:x.work_date,status:String(x.status)});
      out = {ok:true};
    } else if (action === 'saveItem') {
      const x = body.record || {};
      if (!x.employee_id || !x.item_date || !x.kind) throw new Error('Lengkapi karyawan, tanggal, dan komponen.');
      upsert_(ss.getSheetByName('payroll_items'), {id:Utilities.getUuid(),employee_id:x.employee_id,item_date:x.item_date,kind:String(x.kind),amount:Number(x.amount||0),notes:String(x.notes||'')});
      out = {ok:true};
    } else if (action === 'rotateToken') {
      const id = body.employeeId, sh = ss.getSheetByName('employees'), rows = read_(sh), emp = rows.find(r => r.id === id);
      if (!emp) throw new Error('Karyawan tidak ditemukan.');
      const token = Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,'');
      emp.token_hash = sha256_(token); upsert_(sh, emp); out = {ok:true,generatedToken:token};
    } else throw new Error('Aksi tidak dikenal.');
  } catch(err) { out = {ok:false,error:String(err.message || err)}; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function getSlip_(token, month) {
  if (!token || !/^\d{4}-\d{2}$/.test(month || '')) return {ok:false,error:'Tautan atau periode tidak valid.'};
  const ss = db_(), hash = sha256_(token);
  const emp = read_(ss.getSheetByName('employees')).find(x => x.token_hash === hash && String(x.active) !== 'false');
  if (!emp) return {ok:false,error:'Tautan tidak valid atau sudah direset.'};
  const attendance = read_(ss.getSheetByName('attendance')).filter(x => x.employee_id === emp.id && String(x.work_date).slice(0,7) === month);
  const items = read_(ss.getSheetByName('payroll_items')).filter(x => x.employee_id === emp.id && String(x.item_date).slice(0,7) === month);
  return {ok:true,month,employee:{id:emp.id,name:emp.name,job_title:emp.job_title,daily_rate:Number(emp.daily_rate||0)},attendance,items};
}
function getAdminData_() {
  const ss = db_();
  return {ok:true,employees:read_(ss.getSheetByName('employees')).filter(x=>String(x.active)!=='false').map(x=>({id:x.id,name:x.name,job_title:x.job_title,daily_rate:Number(x.daily_rate||0)})),attendance:read_(ss.getSheetByName('attendance')),items:read_(ss.getSheetByName('payroll_items'))};
}
function requireAdmin_(key) {
  const saved = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!saved || !key || key !== saved) throw new Error('Kode HRD salah atau belum disetel.');
}
function requireSession_(sessionId) {\n  if (!sessionId || CacheService.getScriptCache().get('haje_session_' + sessionId) !== '1') throw new Error('Sesi HRD berakhir. Silakan masuk kembali.');\n}\nfunction db_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Jalankan setup() terlebih dahulu.');
  return SpreadsheetApp.openById(id);
}
function read_(sh) {
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values.shift();
  return values.filter(r => r.some(v => v !== '')).map(r => {
    const o={}; headers.forEach((h,i)=>o[h] = r[i] instanceof Date ? Utilities.formatDate(r[i], Session.getScriptTimeZone(), 'yyyy-MM-dd') : r[i]);
    return o;
  });
}
function upsert_(sh, obj) {
  const values=sh.getDataRange().getValues(), headers=values[0], idCol=headers.indexOf('id');
  let row=-1;
  for(let i=1;i<values.length;i++) if(String(values[i][idCol])===String(obj.id)){row=i+1;break;}
  const data=headers.map(h=>obj[h]===undefined?'':obj[h]);
  if(row<0) sh.appendRow(data); else sh.getRange(row,1,1,headers.length).setValues([data]);
}
function sha256_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(b => ('0'+((b+256)%256).toString(16)).slice(-2)).join('');
}