/**
 * ============================================================
 *  CONFIRMACIONES XV RAFAELA — Código del servidor (Apps Script)
 * ============================================================
 *  Hoja:  "Invitados"
 *  Columnas:
 *    A Código | B Familia o invitado | C Pases asignados | D Pases confirmados
 *    E Estado | F Fecha de confirmación | G Enlace personalizado | H Observaciones
 *
 *  Funciones públicas que llama Index.html con google.script.run:
 *    - obtenerInvitado(codigo)
 *    - guardarConfirmacion(codigo, cantidad)
 *    - guardarDedicatoria(codigo, nombre, mensaje)
 *
 *  Funciones de prueba / administración (ejecutar desde el editor):
 *    - probarConexion()
 *    - probarInvitado()
 *    - generarCodigosPrivados()   ← ejecutar ANTES de enviar las invitaciones
 *    - actualizarEnlaces()        ← rellena la columna G con la URL publicada
 * ============================================================
 */

/* ---------- CONFIGURACIÓN ---------- */

// Si el proyecto está vinculado a la hoja (Extensiones > Apps Script), déjalo vacío.
// Si es un proyecto independiente, pega aquí el ID de tu Google Sheets
// (la parte larga de la URL entre /d/ y /edit). Conserva el que ya usabas.
var ID_HOJA_CALCULO = '';

var NOMBRE_HOJA = 'Invitados';
var ZONA_HORARIA = 'America/Guayaquil';

// Se puede modificar la confirmación hasta el 15/01/2027 inclusive (hora de Ecuador).
// A partir del 16/01/2027 00:00 (UTC-5) queda bloqueado.
var FECHA_CIERRE = new Date('2027-01-16T00:00:00-05:00');
var FECHA_LIMITE_TEXTO = '15 de enero de 2027';

var TITULO_PAGINA = 'Mis XV Años · Rafaela Nohemy';
// URL pública de GitHub Pages, después de publicarla. No se modifica la hoja hasta
// ejecutar expresamente actualizarEnlaces() desde el editor.
var URL_GITHUB_PAGES = '';

// Música: sube recursos/musica.mp3 a tu Google Drive y pega aquí su ID
// (la parte entre /d/ y /view del enlace). Vacío = música original generada en el navegador.
var ID_MUSICA_DRIVE = '';

// Índices de columna (base 1)
var COL = {
  CODIGO: 1, FAMILIA: 2, ASIGNADOS: 3, CONFIRMADOS: 4,
  ESTADO: 5, FECHA: 6, ENLACE: 7, OBSERVACIONES: 8
};

/* ---------- WEB APP ---------- */

function doGet(e) {
  if (e && e.parameter && e.parameter.accion === 'obtener') {
    var callback = String(e.parameter.callback || '');
    // El callback se valida estrictamente para evitar inyección de JavaScript.
    if (!/^[$A-Za-z_][$\w]{0,90}$/.test(callback)) {
      return ContentService.createTextOutput('Callback no válido.').setMimeType(ContentService.MimeType.TEXT);
    }
    var respuesta = obtenerInvitado(e.parameter.codigo || '');
    return ContentService.createTextOutput(callback + '(' + JSON.stringify(respuesta) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  // El código del invitado se lee en el navegador con google.script.url.getLocation,
  // así Index.html funciona igual publicado o abierto localmente como demo.
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(TITULO_PAGINA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/** Endpoint de confirmación para GitHub Pages. Mantiene toda la validación
 * de guardarConfirmacion y nunca devuelve filas ni datos sensibles. */
function doPost(e) {
  var respuesta;
  try {
    var cuerpo = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (cuerpo.accion !== 'guardar') throw new Error('Acción no permitida');
    respuesta = guardarConfirmacion(cuerpo.codigo, cuerpo.cantidad);
  } catch (err) {
    console.error('doPost: ' + err);
    respuesta = error_('Solicitud no válida.');
  }
  return ContentService.createTextOutput(JSON.stringify(respuesta))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- API PÚBLICA ---------- */

/**
 * Devuelve SOLO los datos de la familia dueña del código.
 * Nunca devuelve otras filas ni datos de la hoja.
 */
function obtenerInvitado(codigo) {
  try {
    var cod = normalizarCodigo_(codigo);
    if (!cod) return error_('Código de invitación no válido. Usa el enlace personalizado que recibiste.');

    var hoja = obtenerHoja_();
    var fila = buscarFila_(hoja, cod);
    if (fila.error) return error_(fila.error);

    var datos = hoja.getRange(fila.numero, 1, 1, 8).getValues()[0];
    return {
      ok: true,
      invitado: armarInvitado_(datos),
      puedeModificar: estaAbierto_(),
      fechaLimite: FECHA_LIMITE_TEXTO
    };
  } catch (err) {
    console.error('obtenerInvitado: ' + err);
    return error_('No pudimos consultar tu invitación en este momento. Inténtalo nuevamente en unos minutos.');
  }
}

/**
 * Guarda la cantidad de personas que asistirán (0 = no asistirá).
 * Valida todo en el servidor y usa un bloqueo para evitar escrituras simultáneas.
 */
function guardarConfirmacion(codigo, cantidad) {
  var cod = normalizarCodigo_(codigo);
  if (!cod) return error_('Código de invitación no válido.');

  if (!estaAbierto_()) {
    return error_('El plazo para confirmar terminó el ' + FECHA_LIMITE_TEXTO + '. Si necesitas ayuda, comunícate directamente con la familia.');
  }

  var n = Number(cantidad);
  if (!isFinite(n) || Math.floor(n) !== n || n < 0) {
    return error_('La cantidad de personas no es válida.');
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return error_('Hay muchas confirmaciones al mismo tiempo. Espera unos segundos e inténtalo otra vez.');
  }

  try {
    var hoja = obtenerHoja_();
    var fila = buscarFila_(hoja, cod); // se vuelve a leer dentro del bloqueo
    if (fila.error) return error_(fila.error);

    var rango = hoja.getRange(fila.numero, 1, 1, 8);
    var datos = rango.getValues()[0];
    var asignados = aEntero_(datos[COL.ASIGNADOS - 1]);

    if (asignados <= 0) return error_('Esta invitación no tiene pases asignados. Comunícate con la familia.');
    if (n > asignados) return error_('Solo puedes confirmar hasta ' + asignados + (asignados === 1 ? ' pase.' : ' pases.'));

    var estado = n === 0 ? 'No asistirá' : 'Confirmado';
    var ahora = new Date();

    // Se actualiza la MISMA fila (nunca se agregan filas → sin duplicados)
    hoja.getRange(fila.numero, COL.CONFIRMADOS, 1, 3).setValues([[n, estado, ahora]]);
    hoja.getRange(fila.numero, COL.FECHA).setNumberFormat('dd/MM/yyyy HH:mm');
    SpreadsheetApp.flush();

    datos[COL.CONFIRMADOS - 1] = n;
    datos[COL.ESTADO - 1] = estado;
    datos[COL.FECHA - 1] = ahora;

    return {
      ok: true,
      mensaje: n === 0
        ? 'Gracias por avisarnos. Te extrañaremos en esta noche mágica.'
        : '¡Gracias! Tu asistencia quedó confirmada para ' + n + (n === 1 ? ' persona.' : ' personas.'),
      invitado: armarInvitado_(datos),
      puedeModificar: estaAbierto_(),
      fechaLimite: FECHA_LIMITE_TEXTO
    };
  } catch (err) {
    console.error('guardarConfirmacion: ' + err);
    return error_('No pudimos guardar tu respuesta. Inténtalo nuevamente.');
  } finally {
    lock.releaseLock();
  }
}

/**
 * Devuelve la canción guardada en Drive (en base64) para reproducirla en bucle.
 * El archivo puede ser privado: lo lee el propietario del script.
 */
function obtenerMusica() {
  if (!ID_MUSICA_DRIVE) return error_('Sin música configurada.');
  try {
    var blob = DriveApp.getFileById(ID_MUSICA_DRIVE).getBlob();
    return { ok: true, mime: blob.getContentType() || 'audio/mpeg', data: Utilities.base64Encode(blob.getBytes()) };
  } catch (err) {
    console.error('obtenerMusica: ' + err);
    return error_('No se pudo cargar la música.');
  }
}


/* ---------- DEDICATORIAS ---------- */

var NOMBRE_HOJA_DEDICATORIAS = 'Dedicatorias';
var MAX_NOMBRE_DEDICATORIA = 100;
var MAX_TEXTO_DEDICATORIA = 2000;

/**
 * Guarda una dedicatoria asociada a un código válido de invitación.
 * La hoja se crea si todavía no existe.
 * Columnas: Fecha | Código | Nombre | Dedicatoria
 */
function guardarDedicatoria(codigo, nombre, mensaje) {
  var cod = normalizarCodigo_(codigo);
  if (!cod) return error_('Código de invitación no válido.');

  var quien = limpiarTexto_(nombre, MAX_NOMBRE_DEDICATORIA);
  var texto = limpiarTexto_(mensaje, MAX_TEXTO_DEDICATORIA);
  if (!quien || !texto) return error_('Escribe tu nombre y tu dedicatoria.');
  if (String(nombre || '').length > MAX_NOMBRE_DEDICATORIA ||
      String(mensaje || '').length > MAX_TEXTO_DEDICATORIA) {
    return error_('El nombre o la dedicatoria superan la longitud permitida.');
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return error_('No se pudo procesar el mensaje en este momento. Inténtalo nuevamente.');
  }

  try {
    // Solo acepta códigos que existan en la hoja de invitados.
    var hojaInvitados = obtenerHoja_();
    var fila = buscarFila_(hojaInvitados, cod);
    if (fila.error) return error_('No se pudo validar la invitación.');

    var ss = hojaInvitados.getParent();
    var hoja = ss.getSheetByName(NOMBRE_HOJA_DEDICATORIAS);
    if (!hoja) {
      hoja = ss.insertSheet(NOMBRE_HOJA_DEDICATORIAS);
      hoja.getRange(1, 1, 1, 4).setValues([[
        'Fecha', 'Código', 'Nombre', 'Dedicatoria'
      ]]);
      hoja.setFrozenRows(1);
    }

    // Evita que texto aportado por visitantes se interprete como fórmula.
    var nombreSeguro = protegerTextoHoja_(quien);
    var mensajeSeguro = protegerTextoHoja_(texto);
    hoja.appendRow([new Date(), cod, nombreSeguro, mensajeSeguro]);
    var ultima = hoja.getLastRow();
    hoja.getRange(ultima, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
    SpreadsheetApp.flush();

    return { ok: true, mensaje: 'Dedicatoria guardada correctamente.' };
  } catch (err) {
    console.error('guardarDedicatoria: ' + err);
    return error_('No pudimos guardar tu dedicatoria. Inténtalo nuevamente.');
  } finally {
    lock.releaseLock();
  }
}

function limpiarTexto_(valor, maximo) {
  if (typeof valor !== 'string') return '';
  return valor.replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]/g, '')
    .trim().slice(0, maximo);
}

function protegerTextoHoja_(valor) {
  return /^[=+@\\-]/.test(valor) ? "'" + valor : valor;
}

/* ---------- PRUEBAS (ejecutar desde el editor) ---------- */

/** Ejecuta esto una vez después de pegar ID_MUSICA_DRIVE para autorizar el acceso a Drive. */
function probarMusica() {
  var r = obtenerMusica();
  Logger.log(r.ok ? 'Música lista: ' + Math.round(r.data.length * 0.75 / 1024) + ' KB (' + r.mime + ')' : r.mensaje);
}


function probarConexion() {
  var hoja = obtenerHoja_();
  var filas = Math.max(hoja.getLastRow() - 1, 0);
  Logger.log('Conexión correcta con "' + hoja.getParent().getName() + '" → hoja "' + NOMBRE_HOJA + '" con ' + filas + ' invitados.');
  Logger.log('Confirmaciones abiertas: ' + estaAbierto_());
}

function probarInvitado() {
  var hoja = obtenerHoja_();
  var primerCodigo = String(hoja.getRange(2, COL.CODIGO).getValue() || 'RAF-001');
  Logger.log(JSON.stringify(obtenerInvitado(primerCodigo), null, 2));
}

/* ---------- ADMINISTRACIÓN ---------- */

/**
 * Reemplaza los códigos de prueba (RAF-001, RAF-002…) por códigos privados
 * aleatorios y difíciles de adivinar, por ejemplo "RAF-K7Q2-M9XW-4HTP".
 * Solo cambia las filas cuyo código esté vacío o tenga formato secuencial.
 * La URL publicada se escribe en la columna G si ya existe la implementación.
 */
function generarCodigosPrivados() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var hoja = obtenerHoja_();
    var ultima = hoja.getLastRow();
    if (ultima < 2) { Logger.log('No hay invitados.'); return; }

    var rango = hoja.getRange(2, COL.CODIGO, ultima - 1, 1);
    var codigos = rango.getValues();
    var usados = {};
    codigos.forEach(function (r) { usados[String(r[0]).trim().toUpperCase()] = true; });

    var cambiados = 0;
    for (var i = 0; i < codigos.length; i++) {
      var actual = String(codigos[i][0]).trim();
      var familia = hoja.getRange(i + 2, COL.FAMILIA).getValue();
      if (!familia) continue;
      if (actual && !/^RAF-\d{1,4}$/i.test(actual)) continue; // ya es privado
      var nuevo;
      do { nuevo = codigoAleatorio_(); } while (usados[nuevo]);
      usados[nuevo] = true;
      codigos[i][0] = nuevo;
      cambiados++;
    }
    rango.setValues(codigos);
    Logger.log('Códigos privados generados: ' + cambiados);
  } finally {
    lock.releaseLock();
  }
  actualizarEnlaces();
}

/** Escribe en la columna G el enlace personalizado de cada familia. */
function actualizarEnlaces() {
  var url = String(URL_GITHUB_PAGES || '').trim();
  if (!url) {
    Logger.log('Falta configurar URL_GITHUB_PAGES. No se modificó ningún enlace.');
    return;
  }
  url = url.replace(/\/dev$/, '/exec');
  var hoja = obtenerHoja_();
  var ultima = hoja.getLastRow();
  if (ultima < 2) return;
  var codigos = hoja.getRange(2, COL.CODIGO, ultima - 1, 1).getValues();
  var enlaces = codigos.map(function (r) {
    var c = String(r[0]).trim();
    return [c ? url + '?codigo=' + encodeURIComponent(c) : ''];
  });
  hoja.getRange(2, COL.ENLACE, enlaces.length, 1).setValues(enlaces);
  Logger.log('Enlaces actualizados con ' + url);
}

/** Menú en la hoja para administrar sin abrir el editor (si el script está vinculado). */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('XV Rafaela')
      .addItem('Generar códigos privados', 'generarCodigosPrivados')
      .addItem('Actualizar enlaces personalizados', 'actualizarEnlaces')
      .addItem('Probar conexión', 'probarConexion')
      .addToUi();
  } catch (e) { /* proyecto independiente: no hay UI */ }
}

/* ---------- UTILIDADES PRIVADAS ---------- */

function obtenerHoja_() {
  var ss = ID_HOJA_CALCULO
    ? SpreadsheetApp.openById(ID_HOJA_CALCULO)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('No se encontró la hoja de cálculo. Revisa ID_HOJA_CALCULO.');
  var hoja = ss.getSheetByName(NOMBRE_HOJA);
  if (!hoja) throw new Error('No existe la hoja "' + NOMBRE_HOJA + '".');
  return hoja;
}

function normalizarCodigo_(codigo) {
  var c = String(codigo == null ? '' : codigo).trim().toUpperCase();
  // Letras, números y guiones; entre 3 y 40 caracteres.
  return /^[A-Z0-9-]{3,40}$/.test(c) ? c : '';
}

function buscarFila_(hoja, cod) {
  var ultima = hoja.getLastRow();
  if (ultima < 2) return { error: 'No encontramos tu invitación.' };
  var codigos = hoja.getRange(2, COL.CODIGO, ultima - 1, 1).getValues();
  var encontradas = [];
  for (var i = 0; i < codigos.length; i++) {
    if (String(codigos[i][0]).trim().toUpperCase() === cod) encontradas.push(i + 2);
  }
  if (encontradas.length === 0) return { error: 'No encontramos tu invitación. Revisa que el enlace esté completo.' };
  if (encontradas.length > 1) {
    console.error('Código duplicado en la hoja: ' + cod);
    return { error: 'Hay un problema con este código. Comunícate con la familia.' };
  }
  return { numero: encontradas[0] };
}

function armarInvitado_(d) {
  var confirmadosCelda = d[COL.CONFIRMADOS - 1];
  var fecha = d[COL.FECHA - 1];
  var respondido = fecha instanceof Date || (confirmadosCelda !== '' && confirmadosCelda !== null);
  return {
    familia: String(d[COL.FAMILIA - 1] || 'Invitado especial'),
    asignados: aEntero_(d[COL.ASIGNADOS - 1]),
    confirmados: respondido ? aEntero_(confirmadosCelda) : 0,
    estado: String(d[COL.ESTADO - 1] || (respondido ? 'Confirmado' : 'Pendiente')),
    fechaConfirmacion: fecha instanceof Date
      ? Utilities.formatDate(fecha, ZONA_HORARIA, "dd/MM/yyyy 'a las' HH:mm")
      : '',
    ultimaActualizacion: fecha instanceof Date ? fecha.getTime() : 0,
    respondido: respondido
  };
}

function aEntero_(v) {
  var n = parseInt(v, 10);
  return isNaN(n) || n < 0 ? 0 : n;
}

function estaAbierto_() {
  return new Date().getTime() < FECHA_CIERRE.getTime();
}

function codigoAleatorio_() {
  // Sin caracteres confusos (0/O, 1/I/L). 12 caracteres ≈ 59 bits de azar.
  var alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + ':' + Date.now() + ':' + Math.random()
  );
  var s = '';
  for (var i = 0; i < 12; i++) s += alfabeto.charAt((bytes[i] + 256) % alfabeto.length);
  return 'RAF-' + s.substr(0, 4) + '-' + s.substr(4, 4) + '-' + s.substr(8, 4);
}

function error_(mensaje) {
  return { ok: false, mensaje: mensaje };
}
