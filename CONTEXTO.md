# ROMO DJ Academy — App de Puerta y Matrículas · CONTEXTO COMPLETO

> Documento de traspaso. Léelo entero antes de continuar. Contiene toda la lógica,
> el estado actual del despliegue, las decisiones tomadas y lo que falta.
> Fecha del traspaso: 11 de agosto de 2026.

---

## 🆕 ACTUALIZACIÓN — 11 ago 2026 (sesión 2)

Cambios de código hechos y **probados en local (modo mock)**:
1. **Bug del chip corregido:** al tocar el turno 5PM ahora sí se resalta (antes `pickTurno` no
   re-renderizaba los chips).
2. **Movimientos premium (iOS):** deslizamiento al cambiar Puerta↔Matrículas, fade al cambiar de
   turno, entrada escalonada de la lista, y el editor de matrícula entra desde la derecha (push).
   Respeta `prefers-reduced-motion`.
3. **Reporte de WhatsApp cuando NO se matricula:** nueva sección "Negociación" + "Seguimiento", con
   reporte que marca la matrícula `(pendiente)` y `📌 Retoma: …`. Columna nueva `Z SEGUIMIENTO`.

Decisiones de despliegue tomadas en esta sesión (ver `INSTALAR.md`, reescrito):
- El backend se despliega en **la cuenta Gmail del usuario** (Apps Script nuevo, standalone; el de
  `lskike` no se usa). El Gmail debe tener **edición** en la hoja Tablero Ptr.
- **CLIENT_ID nuevo** en el Google Cloud del usuario (no se reusa el de callers).
- **Repo nuevo** en el GitHub del usuario para GitHub Pages.
- Manual de uso para el equipo: `MANUAL.md`.

Pendiente (requiere las cuentas del usuario): ejecutar `INSTALAR.md` (Paso 1 al 6) y pasarme el
`CLIENT_ID` + la URL `/exec` para dejar `index.html`/`Codigo.gs` con los valores puestos.

---

## 1. QUÉ ES

App web **móvil** para Romo DJ Academy, con **dos módulos** dentro de una sola pantalla:

- **🚪 Puerta:** el que está en la puerta de la demo registra la asistencia de la gente.
- **🎓 Matrículas:** los "cerradores" (vendedores) cierran la matrícula de cada asistente.

Toda la data vive en una Google Sheet oficial llamada **"Tablero Ptr / informe de contactos demo"**,
que los *callers* ya usan a diario. La app **no debe tocar** el trabajo de los callers: solo
**agrega** columnas nuevas a la derecha.

Referencia visual: se replicó el diseño de la app de callers del usuario (estilo Tinder:
degradado rosa/coral, fuente Outfit, modo oscuro).

---

## 2. ARQUITECTURA

```
[ index.html en GitHub Pages ]  --fetch(JSON)-->  [ Apps Script /exec (API) ]  --openById-->  [ Google Sheet ]
        |                                                    |
   Google Sign-In (GIS)  --id_token-->  verify_() con tokeninfo de Google
```

- **Frontend:** un solo `index.html` (móvil, una pantalla). Se hospeda en **GitHub Pages**.
  Llama a la API por `fetch` (POST con `Content-Type: text/plain` para evitar preflight CORS,
  igual que la app de callers).
- **Backend:** **Apps Script INDEPENDIENTE** (no está pegado a la hoja; la abre por ID con
  `SpreadsheetApp.openById(SPREADSHEET_ID)`). Así NO se toca el Apps Script del Tablero Ptr.
  Expone `doPost(e)` que rutea `{fn, args}` a las funciones permitidas y responde JSON.
- **Login:** Google Sign-In (botón oficial). El frontend obtiene un `id_token`, lo manda en
  cada llamada, y el backend lo verifica contra `https://oauth2.googleapis.com/tokeninfo`.
  Se reutiliza el **mismo CLIENT_ID de la app de callers**.
- **Roles:**
  - **Puerta:** cualquier cuenta de Google logueada.
  - **Matrículas:** SOLO correos listados en una pestaña **`CERRADORES`** (columna A) de la hoja,
    más el dueño del script. Esto se decidió así porque la matrícula es delicada y se habilita
    "correo por correo desde la hoja".

---

## 3. ESTADO ACTUAL DEL DESPLIEGUE (datos reales)

| Cosa | Valor |
|---|---|
| **Cuenta Google del backend** | `lskike@gmail.com` |
| **SPREADSHEET_ID** | `13JkyBQ1osn9QGQF8NaH1a5NQ8jhuSvTpiSRAETyBisA` |
| **URL de la hoja** | https://docs.google.com/spreadsheets/d/13JkyBQ1osn9QGQF8NaH1a5NQ8jhuSvTpiSRAETyBisA/edit |
| **CLIENT_ID (GIS)** | `347612062443-26ljv2nn2gjmlli1gnkr48fjepqnbeqm.apps.googleusercontent.com` |
| **API desplegada (/exec)** | `https://script.google.com/macros/s/AKfycbwYO9PVl4egd2IOUkA-B_i6kiFLMvD9P8HPbRZN9Z4Nrto2cAGmp0OfqOeNY5vsPj4-/exec` |
| **Repo GitHub (HTML)** | https://github.com/lskike0710/puerta  (usuario GitHub: `lskike0710`) |
| **Carpeta comprobantes (Drive)** | `Romo Comprobantes` (se crea sola) |
| **Zona horaria** | `America/Guayaquil` |

**Ya verificado y funcionando:**
- `GET /exec` responde `{"ok":true,"service":"ROMO Puerta/Matriculas API",...}`.
- `POST` con token falso rutea y devuelve `{"ok":false,"error":"Sesión inválida…"}` → el pipeline
  (parseo → dispatch → verify_ → UrlFetch) funciona. Permisos (Hojas, Drive, conexión externa)
  ya autorizados.
- Despliegue: "Ejecutar como YO (lskike@gmail.com)" · "Acceso: Cualquier usuario" (anónimo; la
  seguridad la da el token).

---

## 4. MODELO DE DATOS (columnas de la hoja)

**Estructura de la hoja:** las demos están **apiladas verticalmente**. Cada demo empieza con una
**fila-título de fecha** (columna A con texto tipo `MARTES 9 DE JUNIO DEMO 12.15` o `SABADO 13 DE
JUNIO`, y columna B/Numero VACÍA). Debajo van las filas de contactos.

**Columnas de los callers (A–H) — NO TOCAR:**
`A Nombre · B Numero · C Caller · D Fuente · E Reconfirmacion · F Add Id · G Informe · H Resultado`

**Columnas que ESCRIBE la app (nuevas, a la derecha):**

Puerta (J–N):
`J ASISTENCIA PUERTA (ASISTIO/NO ASISTIO) · K MOTIVO NO ASISTIO · L NOTAS PUERTA · M REGISTRADO POR · N HORA REGISTRO`

Matrículas (O–Z):
`O DOLOR / POR QUE VINO · P MATRICULA (SE MATRICULO/NO SE MATRICULO) · Q ABONO MATRICULA · R PRECIO MATRICULA · S MENSUALIDAD · T MINICURSO (SI/NO) · U HORARIO · V FECHA INICIO · W COMPROBANTE (url Drive) · X CERRADO POR · Y FECHA CIERRE · Z SEGUIMIENTO / RETOMA`

(Los títulos se crean solos la primera vez, en `ensureHeaders_`. Índices en `Codigo.gs`:
`COL_NOMBRE=1 … COL_ASIS=10 … COL_DOLOR=15 … COL_CERRHORA=25 … COL_SEGUI=26`, `ANCHO=26`.)
Nota: `Q/R/S` (abono/matrícula/mes a mes) ahora se guardan también cuando **NO** se matriculó
(quedan como valores conversados/pendientes). `Z SEGUIMIENTO` guarda el "cuándo retoma".

**Escritura por número de fila exacto** (no por teléfono): la app lee cada fila con su `row` real
de la hoja y escribe por esa fila. Así no falla aunque los teléfonos estén sucios.

---

## 5. FUNCIONALIDAD

### Puerta
- Login Google → la app detecta el **día de hoy** y busca el/los bloque(s) de demo cuya fecha
  coincide. **Martes** → chips `12:15 / 5PM`. **Sábado/Domingo** → un solo bloque. Si hoy no hay
  bloque → muestra las últimas demos (banner amarillo) para elegir manual.
- Lista: avatar con **degradado por persona**, **Nombre** (editable con ✏️, solo el nombre) y
  **Teléfono**. Píldora de estado (Pendiente/Asistió/No vino) + franja de color a la izquierda.
- Tocar una fila la **selecciona** (no abre nada) → se habilitan 4 botones circulares abajo:
  - **✅ Asistió** (botón grande, degradado verde) → escribe `ASISTIO`. **Se bloquea al marcar.**
  - **📞 WhatsApp** → abre `https://wa.me/<num>` (chat del contacto, no llama solo).
  - **❌ No asistió** (rojo) → abre modal de motivo (con opciones rápidas) → escribe `NO ASISTIO` + motivo. **Se bloquea.**
  - **📝 Notas** (rosa) → nota libre, siempre editable.
- **Botón + (FAB):** walk-in (llegó sin estar en lista) → nombre, teléfono, nota → se inserta al
  final del bloque del día y se marca asistió.
- Stats arriba: Total / Asistió / No vino / Pendiente.
- Concurrencia: es para 1 persona a la vez en la puerta. Si dos marcan lo mismo, gana el primero;
  el segundo recibe "Ya estaba registrado".

### Matrículas (solo cerradores)
- Pestaña `🎓 Matrículas` (solo aparece si el correo está en `CERRADORES`). Misma lista, pero al
  **tocar un contacto se abre una pantalla completa** (editor de cierre):
  - Datos del contacto + botón WhatsApp.
  - **Dolor / ¿por qué vino?** (columna nueva, editable; muestra la columna "Informe" del caller
    como *pista*).
  - **¿Se matriculó? SÍ / NO** (segmentado verde/rojo).
  - Si SÍ, se despliega: **Abonó de matrícula**, **Matrícula total**, **Mes a mes** (inputs `$`),
    interruptor **Activar minicurso**, **Horario** (5 opciones), **Fecha de inicio** (input date),
    **Comprobante** (subir foto → se guarda en Drive `Romo Comprobantes`, devuelve link).
  - **Guardar matrícula** + **Enviar reporte por WhatsApp** (al número del alumno, con todos los
    datos + link del comprobante).
  - **Si NO se matriculó (seguimiento):** también se capturan los valores conversados (quedan como
    *pendiente*) y un **Seguimiento · ¿cuándo retoma?** (chips: Hoy en la tarde / Mañana / Este fin de
    semana / Próximo lunes / Lo va a pensar, o texto libre). El botón de WhatsApp manda un reporte de
    *seguimiento* con la matrícula marcada `(pendiente)` y `📌 Retoma: …`. Se guarda en la columna `Z`.
- **Horarios (las 5 opciones exactas):**
  1. Lunes y martes · 10am a 12pm
  2. Lunes y martes · 6pm a 8pm
  3. Online · miércoles y jueves · 8:30pm a 10pm
  4. Sábado · 1pm a 5pm
  5. Domingo · 10am a 2pm

### Normalización de teléfono (para WhatsApp)
`waNum()`: quita no-dígitos; si empieza con `593` o `57` lo deja; si `09…` → `593`+resto;
si 9 dígitos empezando en `9` → `593`+; etc. Hay números de Ecuador (+593) y algunos de Colombia (+57).

---

## 6. DISEÑO (tokens, por si hay que seguir la línea)

- Degradado marca: `linear-gradient(135deg,#fd297b 0%,#ff5864 50%,#ff655b 100%)`
- Degradado verde (Asistió/OK): `linear-gradient(135deg,#10e3a5 0%,#04b98a 100%)`
- Semánticos: verde `#10e3a5` · rojo `#ff4458` · WhatsApp `#25d366` · amarillo `#ffbb00`
- Neutros claro: bg `#fff1f3→#f6f8fb`, surf `#fff`, tx `#2c3e50`, tx2 `#7f8c8d`
- Neutros oscuro: bg `#26222a→#1e1e24`, surf `#2c2c34`, tx `#eceff3`
- Fuente: **Outfit** (Google Fonts). Números tabulares. Todo anclado a ancho de teléfono
  (`width:min(100%,460px)` centrado; barra inferior y FAB anclados a ese ancho).

---

## 7. ⚠️ PROBLEMA CONOCIDO / LECCIÓN IMPORTANTE

**El pegado por navegador (Claude in Chrome / Brave) CORROMPE el UTF-8**: convierte acentos y
emojis a caracteres MacRoman (ej. `Sesión` → `Sesi√≥n`, `📋` → `æûïã`). Los archivos EN DISCO
están bien; el daño ocurre solo al pegar con Cmd+V vía la extensión.

Consecuencias del arrastre en esta sesión:
1. **`Codigo.gs` desplegado quedó con mojibake** en los strings con acento (mensajes de error) y
   comentarios. **FUNCIONALMENTE FUNCIONA** (toda la lógica y los títulos de columnas son ASCII;
   las variantes acentuadas de la regex `SÁBADO/MIÉRCOLES` quedaron corruptas pero las variantes
   ASCII `SABADO/MIERCOLES` cubren los datos reales; `normAsis_` escribe/lee `ASISTIO` en ASCII).
   Único efecto visible: los mensajes de error que devuelve la API salen con acentos raros.
   **PENDIENTE:** re-pegar `Codigo.gs` limpio (o usar versión ASCII) y actualizar el despliegue
   (Implementar → Gestionar implementaciones → editar → Nueva versión).
2. **`index.html` en el repo** se subió corrupto durante la sesión. El archivo correcto (UTF-8) es
   `codigo/index.html` de esta carpeta. **El usuario lo re-sube como archivo** (arrastrándolo en
   GitHub → Add file → Upload files; arrastrar preserva bytes, NO pegar).

**Regla para el próximo Claude:** para meter código con acentos/emojis, **subir archivos como
archivos** (file_upload / drag-drop / git push), o convertir a **escapes ASCII** (`\uXXXX` en JS,
`&#NNN;` en HTML). Nunca confiar en el copy-paste del navegador para no-ASCII.
(La versión ASCII se eliminó: el despliegue por arrastre/git ya preserva el UTF-8.)

---

## 8. LO QUE FALTA (checklist para dejarlo 100% en vivo)

1. [ ] **Subir `codigo/index.html` (UTF-8) al repo `lskike0710/puerta`** como archivo (drag-drop).
2. [ ] **Activar GitHub Pages** en el repo (Settings → Pages → Branch `main` / root).
   → URL quedará `https://lskike0710.github.io/puerta/`.
3. [ ] **Autorizar el origen del login** en Google Cloud Console → Credenciales → el OAuth Client
   ID (el de callers) → **Orígenes de JavaScript autorizados** → agregar `https://lskike0710.github.io`.
   (Sin esto el botón de Google no aparece.)
4. [ ] **Crear la pestaña `CERRADORES`** en la hoja; columna A = correos de los cerradores.
5. [ ] **Verificar que `lskike@gmail.com` tenga permiso de EDICIÓN** en la hoja (los `setValue`
   lo necesitan; si da error de permiso al marcar, es esto).
6. [ ] **Corregir el mojibake del `Codigo.gs` desplegado** (re-pegar limpio + nueva versión).
7. [ ] Probar en el teléfono: login → Puerta (marcar asistencia real) → Matrículas (cerrar).

---

## 9. DECISIONES YA TOMADAS (no re-preguntar)

- "Llamar" = abrir **WhatsApp** (chat del contacto), no marca solo.
- Asistió / No asistió **se bloquean** al marcar.
- En Puerta solo se edita el **nombre** (no el teléfono).
- Reporte de WhatsApp de matrícula va **al número del alumno** (cambiable a interno en 1 línea).
- La **foto** del comprobante va al **Drive del dueño** (carpeta `Romo Comprobantes`); el reporte
  lleva el **link** (WhatsApp no adjunta imagen por link automáticamente).
- 1 persona a la vez en la puerta.
- Data "al día": martes hay 2 demos (mañana 12:15 y tarde 5pm), sábado y domingo una cada uno.

## 10. IDEAS / PRÓXIMOS PASOS MENCIONADOS

- Rol extra "**matriculador**" (se mencionó al inicio, aún no diseñado).
- En el editor de cierre, mostrar "cuánto queda por pagar de la matrícula" (abono vs total).
- Renombrar el proyecto de Apps Script (quedó como "Proyecto sin título").

---

## 11. ARCHIVOS EN ESTA CARPETA

```
CONTEXTO.md              <- este documento
INSTALAR.md              <- guía de instalación paso a paso
datos-ejemplo-hoja.csv   <- export real de la hoja (referencia de estructura y datos)
codigo/
  Codigo.gs              <- backend Apps Script (API JSON, standalone, openById)
  index.html             <- frontend (UTF-8, fuente de la verdad)  <-- EL BUENO
prototipo/
  prototipo.html         <- prototipo con datos de ejemplo (mock), sirve para ver la UX sin backend
```

Para continuar en otro Claude: abre esta carpeta, lee este CONTEXTO.md, y sigue el checklist de la
sección 8. Todo el código fuente de la verdad está en `codigo/`.
