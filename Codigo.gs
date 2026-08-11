/**
 * ROMO DEMO · PUERTA + MATRÍCULAS — Backend (Google Apps Script)
 *
 * Se pega en la hoja: Extensiones → Apps Script.
 * Login con Google Sign-In (token verificado) — mismo CLIENT_ID de la app de callers.
 *
 * Accesos:
 *   - PUERTA: cualquier cuenta de Google logueada.
 *   - MATRÍCULAS: solo correos listados en la pestaña "CERRADORES" (col A).
 *
 * NO toca las columnas de los callers. Escribe en columnas nuevas a la derecha.
 */

// ====== CONFIGURA AQUÍ ======
var CLIENT_ID  = '376876375887-njoorfug69kiqig0qgc198n90pao19jn.apps.googleusercontent.com';
var SPREADSHEET_ID = '13JkyBQ1osn9QGQF8NaH1a5NQ8jhuSvTpiSRAETyBisA'; // "Tablero Ptr / informe de contactos demo"
var SHEET_NAME = '';        // '' = primera pestaña, o el nombre exacto de la pestaña de demos
var TZ = 'America/Guayaquil';
var CARPETA_COMPROBANTES = 'Romo Comprobantes'; // carpeta en tu Drive

// columnas (1 = A). Los datos de los callers son A..H; nosotros escribimos de J en adelante.
var COL_NOMBRE=1, COL_NUMERO=2, COL_INFORME=7; // A, B, G (informe del caller = pista de dolor)
// Puerta (J–N)
var COL_ASIS=10, COL_MOTIVO=11, COL_NOTA=12, COL_REGPOR=13, COL_HORA=14;
// Matrículas (O–Y)
var COL_DOLOR=15, COL_MAT=16, COL_ABONO=17, COL_PRECIOMAT=18, COL_MENS=19,
    COL_MINI=20, COL_HOR=21, COL_INICIO=22, COL_COMPROB=23, COL_CERRPOR=24, COL_CERRHORA=25,
    COL_SEGUI=26; // Z: seguimiento / cuando retoma (caso "no se matriculo")
var ANCHO = 26;
// ============================

var MESES={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,
           septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};

/* ============ API (el HTML vive en GitHub y llama por fetch) ============ */
function doGet(e){ return json_({ok:true, service:'ROMO Puerta/Matriculas API', time:new Date().toISOString()}); }
function doPost(e){
  var p; try{ p=JSON.parse(e.postData.contents); }catch(err){ return json_({ok:false,error:'JSON inválido'}); }
  try{ return json_({ok:true, data:dispatch_(p.fn, p.args||[])}); }
  catch(err){ return json_({ok:false, error:String(err&&err.message||err)}); }
}
function json_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function dispatch_(fn,args){
  var M={getBootstrap:getBootstrap,getToday:getToday,markAttend:markAttend,markNoShow:markNoShow,
    saveNote:saveNote,saveName:saveName,addWalkin:addWalkin,getMatricula:getMatricula,
    saveMatricula:saveMatricula,uploadComprobante:uploadComprobante};
  var f=M[fn]; if(!f) throw new Error('Acción no permitida: '+fn);
  return f.apply(null,args||[]);
}

/* ================= AUTH ================= */
function verify_(token){
  if(!token) throw new Error('Sesión requerida — vuelve a entrar');
  var cache=CacheService.getScriptCache(), key='tk_'+Utilities.base64EncodeWebSafe(token).slice(0,80);
  var hit=cache.get(key); if(hit) return JSON.parse(hit);
  var r=UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(token),{muteHttpExceptions:true});
  if(r.getResponseCode()!==200) throw new Error('Sesión inválida — vuelve a entrar');
  var p=JSON.parse(r.getContentText());
  if(p.aud!==CLIENT_ID) throw new Error('Token no autorizado');
  if(Number(p.exp)*1000 < Date.now()) throw new Error('Sesión expirada — vuelve a entrar');
  var u={email:String(p.email||'').toLowerCase(), name:p.name||p.email||'', picture:p.picture||''};
  cache.put(key, JSON.stringify(u), 300);
  return u;
}
function closers_(){
  var set={}, sh=ss_().getSheetByName('CERRADORES');
  if(sh && sh.getLastRow()>0){
    sh.getRange(1,1,sh.getLastRow(),1).getValues().forEach(function(row){
      var e=String(row[0]).trim().toLowerCase(); if(e.indexOf('@')>0) set[e]=1;
    });
  }
  try{ set[String(Session.getEffectiveUser().getEmail()).toLowerCase()]=1; }catch(e){} // el dueño siempre
  return set;
}
function requireUser_(token){ return verify_(token); }
function requireCloser_(token){ var u=verify_(token); if(!closers_()[u.email]) throw new Error('Tu cuenta no tiene acceso a Matrículas'); return u; }

function getBootstrap(token){
  var u=verify_(token);
  return { email:u.email, name:u.name, picture:u.picture, isCloser: !!closers_()[u.email] };
}

/* ================= HOJA / BLOQUES ================= */
function ss_(){ return SpreadsheetApp.openById(SPREADSHEET_ID); }
function sheet_(){ var ss=ss_(); return SHEET_NAME?ss.getSheetByName(SHEET_NAME):ss.getSheets()[0]; }
function ensureHeaders_(sh){
  var map=[[COL_ASIS,'ASISTENCIA PUERTA'],[COL_MOTIVO,'MOTIVO NO ASISTIO'],[COL_NOTA,'NOTAS PUERTA'],
    [COL_REGPOR,'REGISTRADO POR'],[COL_HORA,'HORA REGISTRO'],[COL_DOLOR,'DOLOR / POR QUE VINO'],
    [COL_MAT,'MATRICULA'],[COL_ABONO,'ABONO MATRICULA'],[COL_PRECIOMAT,'PRECIO MATRICULA'],
    [COL_MENS,'MENSUALIDAD'],[COL_MINI,'MINICURSO'],[COL_HOR,'HORARIO'],[COL_INICIO,'FECHA INICIO'],
    [COL_COMPROB,'COMPROBANTE'],[COL_CERRPOR,'CERRADO POR'],[COL_CERRHORA,'FECHA CIERRE'],
    [COL_SEGUI,'SEGUIMIENTO / RETOMA']];
  map.forEach(function(m){ var c=sh.getRange(1,m[0]); if(String(c.getValue()).trim()==='') c.setValue(m[1]); });
}
function isHeaderRow_(nombre,numero){
  if(String(numero).trim()!=='') return false;
  var t=String(nombre).toUpperCase(); if(t.trim()==='') return false;
  return /(LUNES|MARTES|MIERCOLES|MIÉRCOLES|JUEVES|VIERNES|SABADO|SÁBADO|DOMINGO)/.test(t)
      && /(ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|SETIEMBRE|OCTUBRE|NOVIEMBRE|DICIEMBRE)/.test(t);
}
function parseHeader_(text){
  var t=String(text).toLowerCase();
  var md=t.match(/\b(\d{1,2})\b/), dia=md?parseInt(md[1],10):null, mes=null;
  for(var k in MESES){ if(t.indexOf(k)>=0){ mes=MESES[k]; break; } }
  var turno=''; if(/\b12\b|12[.: ]?15/.test(t)) turno='AM'; if(/\b5\b|\b17\b|5[.,: ]?0?0?|pm/.test(t)) turno='PM';
  return {dia:dia,mes:mes,turno:turno,label:String(text).trim()};
}
function readBlocks_(){
  var sh=sheet_(); ensureHeaders_(sh);
  var last=sh.getLastRow(); if(last<2) return [];
  var vals=sh.getRange(1,1,last,ANCHO).getValues(), blocks=[], cur=null;
  for(var i=0;i<vals.length;i++){
    var rowNum=i+1, nombre=vals[i][0], numero=vals[i][1];
    if(isHeaderRow_(nombre,numero)){ var p=parseHeader_(nombre);
      cur={label:p.label,dia:p.dia,mes:p.mes,turno:p.turno,headerRow:rowNum,rows:[]}; blocks.push(cur); continue; }
    if(!cur) continue;
    var ns=String(nombre).trim(), qs=String(numero).trim();
    if(ns===''&&qs==='') continue;
    if(ns.toLowerCase()==='nombre'&&qs.toLowerCase()==='numero') continue;
    cur.rows.push({ row:rowNum, nombre:ns, numero:qs,
      asis:normAsis_(vals[i][COL_ASIS-1]), motivo:String(vals[i][COL_MOTIVO-1]||''), nota:String(vals[i][COL_NOTA-1]||''),
      mat:String(vals[i][COL_MAT-1]||'') });
  }
  return blocks;
}
function normAsis_(v){ var s=String(v||'').trim().toUpperCase();
  if(s==='ASISTIO'||s==='ASISTIÓ') return 'ok'; if(s==='NO ASISTIO'||s==='NO ASISTIÓ') return 'no'; return ''; }

/* ================= API PUERTA ================= */
function getToday(token){
  var u=verify_(token);
  var blocks=readBlocks_(), now=new Date();
  var d=parseInt(Utilities.formatDate(now,TZ,'d'),10), m=parseInt(Utilities.formatDate(now,TZ,'M'),10);
  var label=cap_(Utilities.formatDate(now,TZ,'EEEE d')+' de '+Utilities.formatDate(now,TZ,'MMMM'));
  var hoy=blocks.filter(function(b){return b.dia===d&&b.mes===m;});
  var auto=hoy.length>0, use=auto?hoy:blocks.slice(-4);
  return { autoDetected:auto, dateLabel:label, user:u.name,
    turnos:use.map(function(b){ return {id:'b'+b.headerRow,label:b.turno||b.label,fullLabel:b.label,rows:b.rows}; }) };
}
function cap_(s){ return s.charAt(0).toUpperCase()+s.slice(1); }

function markAttend(token,row){ var u=requireUser_(token), sh=sheet_(), c=sh.getRange(row,COL_ASIS);
  if(normAsis_(c.getValue())!=='') return {ok:false,msg:'Ya estaba registrado'};
  c.setValue('ASISTIO'); stamp_(sh,row,u); return {ok:true}; }
function markNoShow(token,row,motivo){ var u=requireUser_(token), sh=sheet_(), c=sh.getRange(row,COL_ASIS);
  if(normAsis_(c.getValue())!=='') return {ok:false,msg:'Ya estaba registrado'};
  c.setValue('NO ASISTIO'); sh.getRange(row,COL_MOTIVO).setValue(motivo||''); stamp_(sh,row,u); return {ok:true}; }
function saveNote(token,row,nota){ var u=requireUser_(token), sh=sheet_();
  sh.getRange(row,COL_NOTA).setValue(nota||'');
  if(String(sh.getRange(row,COL_REGPOR).getValue()).trim()==='') stamp_(sh,row,u); return {ok:true}; }
function saveName(token,row,nombre){ requireUser_(token); sheet_().getRange(row,COL_NOMBRE).setValue(nombre||''); return {ok:true}; }
function addWalkin(token,headerRow,nombre,numero,nota){
  var u=requireUser_(token), sh=sheet_(), blocks=readBlocks_(), blk=null;
  for(var i=0;i<blocks.length;i++){ if(blocks[i].headerRow===headerRow){ blk=blocks[i]; break; } }
  if(!blk) return {ok:false,msg:'Demo no encontrada'};
  var after=blk.rows.length?blk.rows[blk.rows.length-1].row:headerRow;
  sh.insertRowAfter(after); var r=after+1;
  sh.getRange(r,COL_NOMBRE).setValue(nombre||'(walk-in)'); sh.getRange(r,COL_NUMERO).setValue(numero||'');
  sh.getRange(r,COL_ASIS).setValue('ASISTIO'); if(nota) sh.getRange(r,COL_NOTA).setValue(nota);
  stamp_(sh,r,u); return {ok:true,row:r};
}
function stamp_(sh,row,u){ sh.getRange(row,COL_REGPOR).setValue(u.name+' <'+u.email+'>');
  sh.getRange(row,COL_HORA).setValue(Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm')); }

/* ================= API MATRÍCULAS (solo cerradores) ================= */
function getMatricula(token,row){
  requireCloser_(token); var v=sheet_().getRange(row,1,1,ANCHO).getValues()[0];
  return { row:row, nombre:String(v[0]||''), numero:String(v[1]||''),
    pistaCaller:String(v[COL_INFORME-1]||''),
    dolor:String(v[COL_DOLOR-1]||''), matricula:String(v[COL_MAT-1]||''),
    abono:String(v[COL_ABONO-1]||''), precioMat:String(v[COL_PRECIOMAT-1]||''),
    mensualidad:String(v[COL_MENS-1]||''), minicurso:String(v[COL_MINI-1]||''),
    horario:String(v[COL_HOR-1]||''), fechaInicio:String(v[COL_INICIO-1]||''),
    seguimiento:String(v[COL_SEGUI-1]||''),
    comprobante:String(v[COL_COMPROB-1]||''), cerradoPor:String(v[COL_CERRPOR-1]||'') };
}
function saveMatricula(token,row,d){
  var u=requireCloser_(token), sh=sheet_();
  if(d.dolor!=null)       sh.getRange(row,COL_DOLOR).setValue(d.dolor||'');
  sh.getRange(row,COL_MAT).setValue(d.matricula||'');
  // valores conversados: aplican tanto si se matriculo como si quedo en seguimiento
  sh.getRange(row,COL_ABONO).setValue(d.abono||'');
  sh.getRange(row,COL_PRECIOMAT).setValue(d.precioMat||'');
  sh.getRange(row,COL_MENS).setValue(d.mensualidad||'');
  if(d.matricula==='SE MATRICULO'){
    sh.getRange(row,COL_MINI).setValue(d.minicurso?'SI':'NO');
    sh.getRange(row,COL_HOR).setValue(d.horario||'');
    sh.getRange(row,COL_INICIO).setValue(d.fechaInicio||'');
    sh.getRange(row,COL_SEGUI).setValue(''); // ya no queda en seguimiento
  } else {
    sh.getRange(row,COL_SEGUI).setValue(d.seguimiento||'');
    sh.getRange(row,COL_MINI).setValue('');
    sh.getRange(row,COL_HOR).setValue('');
    sh.getRange(row,COL_INICIO).setValue('');
  }
  if(d.comprobante) sh.getRange(row,COL_COMPROB).setValue(d.comprobante);
  sh.getRange(row,COL_CERRPOR).setValue(u.name+' <'+u.email+'>');
  sh.getRange(row,COL_CERRHORA).setValue(Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm'));
  return {ok:true};
}
function uploadComprobante(token,row,dataUrl,filename){
  requireCloser_(token);
  var m=/^data:([^;]+);base64,(.*)$/.exec(dataUrl||''); if(!m) throw new Error('Imagen inválida');
  var blob=Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], filename||('comprobante_fila'+row+'.jpg'));
  var it=DriveApp.getFoldersByName(CARPETA_COMPROBANTES);
  var folder=it.hasNext()?it.next():DriveApp.createFolder(CARPETA_COMPROBANTES);
  var file=folder.createFile(blob);
  try{ file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }catch(e){}
  var url=file.getUrl();
  sheet_().getRange(row,COL_COMPROB).setValue(url);
  return {ok:true, url:url};
}
