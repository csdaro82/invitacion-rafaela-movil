/** XV Rafaela Noemy — backend para Index.html (Apps Script). */
const CONFIG = Object.freeze({
  ID: '1J_j6vjpxwB_ZJHeSmCejt_Nr8PtanrXDMbUD2hVRFBs',
  CIERRE: '2027-01-16T00:00:00-05:00',
  LIMITE: '15 de enero de 2027', ZONA: 'America/Guayaquil', MAX_PASES: 100, MAX_DED: 30
});
const CABECERAS = Object.freeze({
  Invitados: ['CODIGO','INVITADO','PASES_ASIGNADOS','PASES_CONFIRMADOS','ESTADO','FECHA_CONFIRMACION','TELEFONO','OBSERVACIONES','TIPO','TRATAMIENTO','ENLACE_INVITACION','ESTADO_ENVIO','FECHA_ENVIO','VALIDACION'],
  Dedicatorias: ['ID','CODIGO_INVITADO','NOMBRE','DEDICATORIA','FECHA'],
  'Configuración': ['PARAMETRO','VALOR']
});
function doGet(e) {
  try {
    const codigo = normalizarCodigo_(e && e.parameter && e.parameter.codigo);
    if (!codigo || !buscarFila_(hoja_('Invitados'), codigo)) {
      return HtmlService.createHtmlOutput('<h2>Invitación no disponible</h2><p>Utiliza el enlace personalizado que recibiste.</p>');
    }
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('XV Años de Rafaela Noemy')
      .addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  } catch (err) {
    console.error('Error al abrir invitación');
    return HtmlService.createHtmlOutput('<h2>Invitación no disponible</h2><p>Inténtalo nuevamente más tarde.</p>');
  }
}
function normalizarCodigo_(codigo) {
  if (typeof codigo !== 'string') return '';
  const c = codigo.trim().toUpperCase();
  return /^RAF-[A-F0-9]{48}$/.test(c) ? c : '';
}
function hoja_(nombre) {
  const h = SpreadsheetApp.openById(CONFIG.ID).getSheetByName(nombre);
  if (!h) throw new Error('Hoja inexistente');
  const esperado = CABECERAS[nombre];
  const actual = h.getRange(1,1,1,esperado.length).getDisplayValues()[0];
  if (!esperado.every((v,i) => actual[i].trim().toUpperCase() === v)) throw new Error('Estructura incompatible');
  return h;
}
function buscarFila_(h,codigo) {
  if (!codigo || h.getLastRow() < 2) return null;
  const filas = h.getRange(2,1,h.getLastRow()-1,10).getValues();
  let resultado = null;
  filas.forEach((d,i) => {
    if (normalizarCodigo_(d[0]) === codigo) {
      if (resultado) throw new Error('Código duplicado');
      resultado = { fila:i+2, datos:d };
    }
  });
  return resultado;
}
function configuracion_() {
  const h=hoja_('Configuración'), c=Object.create(null);
  if(h.getLastRow()>1) h.getRange(2,1,h.getLastRow()-1,2).getValues().forEach(([k,v])=>{k=String(k).trim().toUpperCase();if(k){if(k in c)throw new Error('Parámetro duplicado');c[k]=v;}});
  return c;
}
function plazo_(c,fecha,habilitado) {
  const v=c[fecha]; let iso='';
  if(v instanceof Date && !isNaN(v.getTime())) iso=Utilities.formatDate(v,CONFIG.ZONA,'yyyy-MM-dd');
  else {const m=String(v||'').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(m)iso=m[3]+'-'+m[2]+'-'+m[1];}
  const t=new Date(iso+'T00:00:00-05:00');
  const valido=!!iso&&!isNaN(t.getTime())&&Utilities.formatDate(t,CONFIG.ZONA,'yyyy-MM-dd')===iso;
  const meses=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  return {abierto:valido&&String(c[habilitado]).trim().toUpperCase()==='SI'&&Date.now()<t.getTime()+86400000,fecha:valido?Number(iso.slice(8))+' de '+meses[Number(iso.slice(5,7))-1]+' de '+iso.slice(0,4):''};
}
function controles_(){const c=configuracion_();return {confirmaciones:plazo_(c,'FECHA_LIMITE','CONFIRMACIONES_HABILITADAS'),dedicatorias:plazo_(c,'FECHA_LIMITE_DEDICATORIAS','DEDICATORIAS_HABILITADAS')};}
function abierto_(){return controles_().confirmaciones.abierto;}
function error_(mensaje) { return {ok:false, correcto:false, mensaje:mensaje}; }
function invitado_(d) {
  const familia = String(d[1] || '').trim();
  const asignados = Number(d[2]);
  const confirmados = d[3] === '' ? 0 : Number(d[3]);
  const estado = String(d[4] || 'Pendiente').trim();
  const fecha = d[5];
  if (!familia || !Number.isSafeInteger(asignados) || asignados < 1 || asignados > CONFIG.MAX_PASES || !Number.isSafeInteger(confirmados) || confirmados < 0 || confirmados > asignados) throw new Error('Registro inconsistente');
  const respondido = /^(confirmado|no asistirá)$/i.test(estado);
  if (!/^(pendiente|confirmado|no asistirá)$/i.test(estado) || (/^confirmado$/i.test(estado) && confirmados === 0) || (!/^confirmado$/i.test(estado) && confirmados !== 0)) throw new Error('Estado inconsistente');
  return {familia, nombre:familia, asignados, pases:asignados, confirmados, estado, respondido,
    tipo:String(d[8] || ''), tratamiento:String(d[9] || ''),
    fechaConfirmacion:fecha instanceof Date ? Utilities.formatDate(fecha,CONFIG.ZONA,"dd/MM/yyyy 'a las' HH:mm") : '',
    ultimaActualizacion:fecha instanceof Date ? fecha.getTime() : 0};
}
function dedicatoriaRegistrada_(token) {
  const h=hoja_('Dedicatorias'), n=h.getLastRow()-1;
  return n>0 && h.getRange(2,2,n,1).getValues().some(r=>normalizarCodigo_(r[0])===token);
}
function respuesta_(d,mensaje) {
  const inv = invitado_(d), controles=controles_();
  return {ok:true, correcto:true, invitado:inv, puedeModificar:controles.confirmaciones.abierto, editable:controles.confirmaciones.abierto, fechaLimite:controles.confirmaciones.fecha, dedicatorias:Object.assign({},controles.dedicatorias,{registrada:dedicatoriaRegistrada_(normalizarCodigo_(d[0]))}), mensaje:mensaje || '', estado:inv.estado, confirmados:inv.confirmados};
}
function obtenerInvitado(codigo) {
  try {
    const r = buscarFila_(hoja_('Invitados'),normalizarCodigo_(codigo));
    return r ? respuesta_(r.datos) : error_('Invitación no válida.');
  } catch (err) { console.error('Error de consulta'); return error_('No se pudo consultar la invitación.'); }
}
function guardarConfirmacion(codigo,cantidad) {
  const token = normalizarCodigo_(codigo);
  if (!token) return error_('Invitación no válida.');
  if (!Number.isSafeInteger(cantidad) || cantidad < 0) return error_('Cantidad no válida.');
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(10000)) return error_('Inténtalo nuevamente.');
    if (!abierto_()) return error_('El plazo de confirmación terminó.');
    const h = hoja_('Invitados');
    const r = buscarFila_(h,token);
    if (!r) return error_('Invitación no válida.');
    const inv = invitado_(r.datos);
    if (cantidad > inv.asignados) return error_('Solo puedes confirmar hasta '+inv.asignados+' pases.');
    const estado = cantidad === 0 ? 'No asistirá' : 'Confirmado';
    const fecha = new Date();
    h.getRange(r.fila,4,1,3).setValues([[cantidad,estado,fecha]]);
    SpreadsheetApp.flush();
    r.datos[3]=cantidad; r.datos[4]=estado; r.datos[5]=fecha;
    return respuesta_(r.datos,cantidad === 0 ? 'Gracias por avisarnos.' : '¡Tu asistencia quedó confirmada!');
  } catch(err) { console.error('Error de confirmación'); return error_('No se pudo guardar la respuesta.'); }
  finally { if(lock.hasLock()) lock.releaseLock(); }
}
function limpiarTexto_(v,max) {
  if(typeof v !== 'string' || v.length > max) return '';
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim();
}
function textoSeguro_(v) { return /^[\s\uFEFF]*[=+\-@]/.test(v) ? "'"+v : v; }
function guardarDedicatoria(codigo,nombre,mensaje) {
  const token=normalizarCodigo_(codigo);
  nombre=limpiarTexto_(nombre,100); mensaje=limpiarTexto_(mensaje,2000);
  if(!token || !nombre || !mensaje) return error_('Revisa el enlace, nombre y dedicatoria.');
  const lock=LockService.getScriptLock();
  try {
    if(!lock.tryLock(10000)) return error_('Inténtalo nuevamente.');
    if(!buscarFila_(hoja_('Invitados'),token)) return error_('Invitación no válida.');
    if(dedicatoriaRegistrada_(token)) return {ok:false,correcto:false,registrada:true,mensaje:'Tu dedicatoria ya está registrada.'};
    if(!controles_().dedicatorias.abierto) return {ok:false,correcto:false,cerrada:true,mensaje:'La recepción de dedicatorias está cerrada.'};
    const h=hoja_('Dedicatorias');
    h.appendRow([Utilities.getUuid(),token,textoSeguro_(nombre),textoSeguro_(mensaje),new Date()]);
    SpreadsheetApp.flush();
    return {ok:true,correcto:true,registrada:true,mensaje:'¡Gracias por tus palabras! Tu dedicatoria quedó guardada.'};
  } catch(err) { console.error('Error de dedicatoria'); return error_('No se pudo guardar la dedicatoria.'); }
  finally { if(lock.hasLock()) lock.releaseLock(); }
}
function obtenerQR(codigo) {
  try {
    if(!buscarFila_(hoja_('Invitados'),normalizarCodigo_(codigo))) return error_('Invitación no válida.');
    const h=hoja_('Configuración'), c=Object.create(null);
    if(h.getLastRow()>1) h.getRange(2,1,h.getLastRow()-1,2).getDisplayValues().forEach(r=>{const k=r[0].trim().toUpperCase(); if(k){if(Object.prototype.hasOwnProperty.call(c,k)) throw new Error('Duplicado'); c[k]=r[1].trim();}});
    const url=c.QR_LLUVIA_SOBRES || '';
    const habilitado=(c.QR_HABILITADO || '').toUpperCase()==='SI' && (c.QR_ESTADO || '').toUpperCase()==='DEFINITIVO' && /^https:\/\/[a-z0-9.-]+(?::443)?(?:[/?#][^\s<>"'\\]*)?$/i.test(url);
    return {ok:true,habilitado,url:habilitado?url:'',estado:habilitado?'DEFINITIVO':'NO DISPONIBLE'};
  } catch(err) { return error_('QR no disponible.'); }
}
// Administración: ejecutar únicamente desde el editor.
function probarConexion_() {
  Object.keys(CABECERAS).forEach(n=>{const h=hoja_(n); Logger.log('OK: '+n+' ('+Math.max(0,h.getLastRow()-1)+' registros)');});
  Logger.log('Confirmaciones abiertas: '+abierto_());
}
function generarCodigosNuevos_() {
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const h=hoja_('Invitados'), n=h.getLastRow()-1;
    if(n<1)return;
    const filas=h.getRange(2,1,n,2).getValues();
    const usados=new Set(filas.map(r=>String(r[0]).trim().toUpperCase()));
    let total=0;
    filas.forEach((r,i)=>{if(!String(r[0]).trim() && String(r[1]).trim()) {let c; do {c='RAF-'+(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'').toUpperCase().slice(0,48);}while(usados.has(c)); usados.add(c); h.getRange(i+2,1).setValue(c); total++;}});
    SpreadsheetApp.flush(); Logger.log('Códigos nuevos: '+total);
  } finally {lock.releaseLock();}
}

// Administración privada: añadir al final de Código.gs.
const XV_URL = 'https://script.google.com/macros/s/AKfycbzv2ebKkAO0n5GPmIjPtqcVSIgzMZUC-Y8LJiirn1UUgT4qrfOvh_EKmQnj86f2CMBHvg/exec';
function onOpen(e) {
  if (!SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.getActiveSpreadsheet().getId() !== CONFIG.ID) return;
  SpreadsheetApp.getUi().createMenu('✨ XV Rafaela')
    .addItem('Generar invitaciones y enlaces pendientes','xvGenerar_')
    .addSeparator().addItem('Enviar invitación seleccionada por WhatsApp','xvWhatsApp_')
    .addItem('Marcar invitación como enviada','xvMarcar_')
    .addSeparator().addItem('Resumen de invitados','xvResumen_')
    .addItem('Validar registros','xvValidar_').addToUi();
}
function xvHoja_() {
  const s=SpreadsheetApp.getActiveSpreadsheet();
  if(!s || s.getId()!==CONFIG.ID) throw new Error('Abre la hoja de invitados original.');
  return hoja_('Invitados');
}
function xvFilas_(h) {return h.getLastRow()>1?h.getRange(2,1,h.getLastRow()-1,14).getValues():[];}
function xvTelefono_(v) {
  let t=String(v||'').replace(/[\s()+-]/g,'');
  if(/^09\d{8}$/.test(t)) t='593'+t.slice(1);
  else if(/^9\d{8}$/.test(t)) t='593'+t;
  return /^5939\d{8}$/.test(t)?t:'';
}
function xvEnlace_(c) {return XV_URL+'?codigo='+encodeURIComponent(c);}
function xvGenerar_() {
  const ui=SpreadsheetApp.getUi(), lock=LockService.getScriptLock(); let total=0, errores=[];
  try {
    lock.waitLock(10000); const h=xvHoja_(), filas=xvFilas_(h), usados=new Set(), duplicados=new Set();
    filas.forEach(d=>{const c=normalizarCodigo_(d[0]);if(c){if(usados.has(c))duplicados.add(c);usados.add(c);}});
    filas.forEach((d,i)=>{
      const f=i+2; if(!d[1]&&!d[0]&&!d[2])return;
      try {
        invitado_(d); let c=normalizarCodigo_(d[0]);
        if(d[0]&&!c)throw new Error('Código inválido');
        if(duplicados.has(c))throw new Error('Código duplicado');
        if(!c){if(d[5]||d[12]||Number(d[3])>0||(d[4]&&!/^pendiente$/i.test(String(d[4])) )||d[10]||(d[11]&&!/^pendiente$/i.test(String(d[11]))))throw new Error('Registro previo sin código; revisar manualmente');
          do{c='RAF-'+(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'').toUpperCase().slice(0,48);}while(usados.has(c));
          usados.add(c);h.getRange(f,1).setValue(c);total++;
        }
        if(d[3]==='')h.getRange(f,4).setValue(0);
        if(!d[4])h.getRange(f,5).setValue('Pendiente');
        if(!d[10])h.getRange(f,11).setValue(xvEnlace_(c));
        else if(String(d[10]).trim()!==xvEnlace_(c))errores.push('Fila '+f+': enlace existente distinto; no se modificó');
        if(!d[11])h.getRange(f,12).setValue('Pendiente');
      }catch(e){errores.push('Fila '+f+': '+e.message);}
    });SpreadsheetApp.flush();
  }catch(e){errores.push(e.message);}finally{if(lock.hasLock())lock.releaseLock();}
  ui.alert('Códigos nuevos: '+total+'\nEnlaces faltantes completados para registros válidos.\n'+(errores.length?errores.join('\n'):'Sin novedades.'));
}
function xvSeleccion_(){const h=xvHoja_(),r=SpreadsheetApp.getActiveRange();if(!r||r.getSheet().getName()!=='Invitados'||r.getNumRows()!==1||r.getRow()<2)throw new Error('Selecciona una sola fila de Invitados.');const f=r.getRow(),d=h.getRange(f,1,1,14).getValues()[0],c=normalizarCodigo_(d[0]);if(!c||!buscarFila_(h,c))throw new Error('Genera primero la invitación.');invitado_(d);return {h,f,d,c};}
function xvEscape_(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function xvWhatsApp_(){const ui=SpreadsheetApp.getUi();try{
  const {d,c}=xvSeleccion_(),t=xvTelefono_(d[6]);if(!t)throw new Error('Ingresa un celular ecuatoriano válido en TELEFONO.');
  if(String(d[10]).trim()!==xvEnlace_(c))throw new Error('Revisa el enlace personalizado antes de enviar.');
  if(/^enviad[oa]$/i.test(String(d[11]).trim())&&ui.alert('Esta invitación ya fue marcada como enviada. ¿Preparar un reenvío?',ui.ButtonSet.YES_NO)!==ui.Button.YES)return;
  const n=Number(d[2]), mensaje='✨ '+String(d[1]).trim()+':\n\nLas puertas de la magia están a punto de abrirse. Queremos compartir contigo un momento inolvidable.\n\n🪄 *XV años de Rafaela Noemy*\n📅 Sábado, 30 de enero de 2027\n🕑 2:00 p. m.\n📍 Villa Ana Lucía\n🎟️ '+(n===1?'Hemos reservado un lugar para ti.':'Hemos reservado '+n+' lugares para ustedes.')+'\n\nDescubre tu invitación mágica y confirma tu asistencia:\n'+xvEnlace_(c)+'\n\n¡Te esperamos!\nCon cariño, nuestra familia. ❤️';
  const url='https://wa.me/'+t+'?text='+encodeURIComponent(mensaje);
  const html='<div style="font:15px Arial;padding:15px"><h3>'+xvEscape_(d[1])+'</h3><p>Teléfono: +'+t+'</p><pre style="white-space:pre-wrap;font:14px Arial">'+xvEscape_(mensaje)+'</pre><a style="display:inline-block;background:#128c7e;color:white;padding:12px;border-radius:6px;text-decoration:none" target="_blank" rel="noopener noreferrer" href="'+xvEscape_(url)+'">Abrir WhatsApp</a><p>Después de enviar, vuelve a la hoja y marca la invitación como enviada.</p></div>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(480).setHeight(540),'Enviar invitación');
}catch(e){ui.alert(e.message);}}
function xvMarcar_(){const ui=SpreadsheetApp.getUi();try{const a=xvSeleccion_();if(!xvTelefono_(a.d[6])||String(a.d[10]).trim()!==xvEnlace_(a.c))throw new Error('Revisa teléfono y enlace.');if(/^enviad[oa]$/i.test(String(a.d[11]).trim())){ui.alert('Ya consta como enviada. Se conserva la fecha original.');return;}if(ui.alert('¿Confirmas que enviaste la invitación a '+a.d[1]+'?',ui.ButtonSet.YES_NO)!==ui.Button.YES)return;const lock=LockService.getScriptLock();lock.waitLock(10000);try{const h=xvHoja_(),r=buscarFila_(h,a.c);if(!r)throw new Error('Invitación no encontrada');const d=h.getRange(r.fila,1,1,14).getValues()[0];if(String(d[6])!==String(a.d[6])||String(d[10])!==String(a.d[10]))throw new Error('El registro cambió; revisa antes de marcar.');if(!/^enviad[oa]$/i.test(String(d[11]).trim()))h.getRange(r.fila,12,1,2).setValues([['Enviado',new Date()]]);SpreadsheetApp.flush();}finally{lock.releaseLock();}ui.alert('Registro actualizado.');}catch(e){ui.alert(e.message);}}
function xvResumen_(){const ui=SpreadsheetApp.getUi();try{let n=0,p=0,c=0,e=0,pend=0,no=0,invalidos=0;const vistos=new Set();xvFilas_(xvHoja_()).forEach(d=>{if(!d[1]&&!d[0]&&!d[2])return;try{const v=invitado_(d),t=normalizarCodigo_(d[0]);if(!t||vistos.has(t))throw new Error();vistos.add(t);n++;p+=v.asignados;c+=v.confirmados;if(/^enviad[oa]$/i.test(String(d[11]).trim()))e++;if(!v.respondido)pend++;if(/^no asistirá$/i.test(v.estado))no++;}catch(err){invalidos++;}});ui.alert('Invitaciones válidas: '+n+'\nPases asignados: '+p+'\nPersonas confirmadas: '+c+'\nInvitaciones pendientes de respuesta: '+pend+'\nNo asistirán (invitaciones): '+no+'\nMarcadas como enviadas: '+e+'\nRegistros omitidos por inconsistencias: '+invalidos);}catch(e){ui.alert(e.message);}}
function xvValidar_(){const ui=SpreadsheetApp.getUi();try{const errores=[],vistos=new Set();xvFilas_(xvHoja_()).forEach((d,i)=>{if(!d[1]&&!d[0]&&!d[2])return;const f='Fila '+(i+2)+': ',c=normalizarCodigo_(d[0]);try{invitado_(d);}catch(e){errores.push(f+e.message);}if(!c)errores.push(f+'falta código válido');else{if(vistos.has(c))errores.push(f+'código duplicado');vistos.add(c);if(String(d[10]).trim()!==xvEnlace_(c))errores.push(f+'enlace faltante o distinto');}if(!xvTelefono_(d[6]))errores.push(f+'teléfono faltante o inválido');});ui.alert(errores.length?errores.join('\n'):'Todos los registros revisados son válidos.');}catch(e){ui.alert(e.message);}}
