# Invitación de Rafaela · GitHub Pages y Google Sheets

Esta copia incluye la invitación completa hasta el cambio **XXXI · I · MMXII** y un conector **sin activar** para Google Apps Script. No contiene una lista de invitados, claves, datos de familias reales ni direcciones privadas. El sitio actual de Sites no se ha modificado ni republicado.

## 1. Publicar la página estática

1. Crea un repositorio de GitHub para la invitación.
2. Sube **solo el contenido de la carpeta `web/`** a la raíz del repositorio; `index.html` debe quedar en la raíz, junto con `assets/`. No subas `apps-script/` ni este documento: son materiales de configuración y no pertenecen a la web pública.
3. En GitHub, abre **Settings → Pages**, selecciona **Deploy from a branch → main → /(root)**, y guarda.
4. Cuando GitHub Pages muestre la URL, abre la portada y comprueba puertas, sobre, libro, siete páginas, música y versión móvil.

> GitHub Pages muestra públicamente los archivos del sitio. No publiques una hoja de invitados, credenciales ni códigos privados dentro del repositorio.

## 2. Comprobar el Excel antes de conectar

No encontré el Excel real de invitados ni una URL activa de Apps Script en los materiales disponibles. **No se confirmó la estructura de la hoja real.** El archivo `apps-script/Código.gs` procede de una copia previa del proyecto y espera una pestaña llamada `Invitados`, con estas columnas en orden:

| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| Código | Familia o invitado | Pases asignados | Pases confirmados | Estado | Fecha de confirmación | Enlace personalizado | Observaciones |

Antes de instalarlo, comprueba que las columnas de tu Google Sheet coinciden. Si no coinciden, **adapta los índices `COL` y la lectura/escritura en `Código.gs`**: no cambies ni borres filas del Excel para forzar esta plantilla. El script lee la familia de la columna B y la muestra en la carta y en la página de confirmación.

## 3. Preparar Apps Script (sin sobrescribir el existente)

1. Abre el proyecto existente **Confirmaciones XV Rafaela** y guarda una copia de su código actual. **Compara** el contenido con `apps-script/Código.gs`; no pegues encima sin revisar configuraciones, hojas y posibles modificaciones recientes.
2. En el código, deja `ID_HOJA_CALCULO` vacío si el proyecto está vinculado a la hoja correcta; de lo contrario, introduce su ID. Comprueba el nombre de la pestaña `Invitados`.
3. Configura `URL_GITHUB_PAGES` con la URL publicada del paso 1.
4. Ejecuta manualmente `probarConexion()` y `probarInvitado()` para verificar la lectura **sin escribir confirmaciones**.
5. Revisa y aprueba los códigos privados antes de ejecutar `generarCodigosPrivados()`: **esa función cambia la columna A**. Después, `actualizarEnlaces()` escribe la columna G con un enlace distinto por familia.
6. Cuando lo autorices, despliega Apps Script como **Aplicación web**: ejecutar como tu cuenta, acceso para los invitados que tengan el enlace. Copia la URL terminada en `/exec`. Esta decisión permite consultar los datos mínimos de cada familia con un código privado: protege los enlaces y no hagas pública la hoja.

## 4. Activar la invitación descargada

En `web/index.html` busca `appsScriptUrl: ''` y coloca la URL `/exec` entre las comillas. Vuelve a subir **ese `index.html`** a GitHub Pages.

Un enlace individual tendrá este formato (ejemplo **ficticio**, no usar para invitados):

`https://TU-USUARIO.github.io/TU-REPOSITORIO/?codigo=RAF-CODIGO-PRIVADO`

Al abrirlo, la página consulta por código, muestra en la carta `Para la Familia ...` según la hoja, enseña los pases y deja registrar de 0 al máximo permitido. Apps Script vuelve a comprobar en el servidor el plazo, el código y los pases, con bloqueo para evitar escrituras simultáneas. La página verifica el registro mediante una segunda consulta.

## 5. Prueba controlada antes de compartir

- Prueba con **una familia ficticia o una hoja de pruebas**, no con una familia real.
- Revisa la carta personalizada, la cantidad máxima de pases y la respuesta 0.
- Comprueba en Google Sheets la misma fila y columnas D, E y F tras una confirmación de prueba.
- Intenta superar el límite y un código inexistente: deben rechazarse.
- Confirma que puertas, lechuza, carta, libro, música y navegación móvil siguen operativos.
- Si la consulta o guardado falla, revisa la implementación de Apps Script y sus permisos; la web no debe afirmar que guardó una respuesta sin volver a leerla.

### Importante

Sin la **hoja real**, las autorizaciones de tu cuenta y la **URL `/exec` activa**, esta exportación es una **preparación para conexión**. No se ha ejecutado ninguna función que escriba Google Sheets y no se ha realizado una confirmación real. Si la hoja no tiene exactamente las columnas descritas, la integración debe ajustarse a su estructura real antes de activarla.
