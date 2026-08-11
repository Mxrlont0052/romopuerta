# ROMO · Puerta y Matrículas — Guía de despliegue (tu cuenta)

Esta guía te deja la app en vivo con **TU** cuenta: un Apps Script nuevo (no toca el original
del Tablero Ptr), un login de Google propio, y un repo nuevo en GitHub Pages.

Arquitectura:
```
[ index.html en GitHub Pages ] --fetch--> [ Apps Script /exec (tu cuenta) ] --openById--> [ hoja Tablero Ptr ]
        |                                        |
   Login Google (tu CLIENT_ID)  --token-->  verify_() (tokeninfo de Google)
```

Datos fijos que ya vienen en el código:
- **SPREADSHEET_ID** (hoja Tablero Ptr): `13JkyBQ1osn9QGQF8NaH1a5NQ8jhuSvTpiSRAETyBisA`
  → Tu Gmail **debe tener acceso de EDICIÓN** a esa hoja (si no, al marcar dará error de permiso).
- Zona horaria: `America/Guayaquil`.

Vas a generar **2 valores nuevos** durante el proceso:
1. `CLIENT_ID` (del login de Google) — Paso 1.
2. La **URL `/exec`** (del Apps Script) — Paso 3.

Cuando los tengas, me los pasas y yo los dejo puestos en `index.html` y `Codigo.gs`, o los pegas tú
(están comentados como "CONFIGURA AQUÍ").

---

## Paso 0 — Elige el nombre del repo (para saber tu URL)
Decide desde ya el nombre del repositorio, por ejemplo `puerta`. Con tu usuario de GitHub tu URL final será:

```
https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/
```

y el **origen** que autorizarás en el login será solo:  `https://TU-USUARIO.github.io`

---

## Paso 1 — Crear el login de Google (CLIENT_ID nuevo)
1. Entra con tu Gmail a **https://console.cloud.google.com**.
2. Arriba, crea un **proyecto** nuevo (ej. "Romo Puerta") o usa uno existente.
3. Menú → **APIs y servicios → Pantalla de consentimiento de OAuth**:
   - Tipo de usuario: **Externo** → Crear.
   - Rellena nombre de la app (ej. "ROMO Puerta"), tu correo de soporte y de contacto → Guardar.
   - En **Público / Estado de publicación**: pon la app **"En producción"** (Publicar app).
     *(Así cualquier persona del equipo puede iniciar sesión, no solo usuarios de prueba.)*
4. Menú → **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**:
   - Tipo de aplicación: **Aplicación web**.
   - **Orígenes de JavaScript autorizados** → Agregar URI:
     - `https://TU-USUARIO.github.io`
     - (opcional, para pruebas locales) `http://localhost:8791`
   - **Crear**.
5. Copia el **ID de cliente** (termina en `.apps.googleusercontent.com`). Ese es tu **CLIENT_ID**.

> Si mañana el botón de Google no aparece, casi siempre es que falta el origen exacto aquí.

---

## Paso 2 — Crear la pestaña CERRADORES en la hoja
1. Abre la hoja Tablero Ptr.
2. Crea una pestaña nueva llamada exactamente **`CERRADORES`**.
3. En la **columna A**, un correo por fila: los cerradores que podrán entrar a **Matrículas**.
   *(Puerta la puede usar cualquier cuenta de Google logueada; Matrículas solo estos correos.)*

---

## Paso 3 — Crear el Apps Script (backend) en tu cuenta
1. Con tu Gmail, ve a **https://script.google.com → Nuevo proyecto**.
2. Borra el `myFunction` y **pega todo el contenido de `codigo/Codigo.gs`**.
3. En la zona `====== CONFIGURA AQUÍ ======` revisa:
   - `CLIENT_ID` → pega el del Paso 1.
   - `SPREADSHEET_ID` → ya viene el de Tablero Ptr (déjalo si es esa hoja).
   - `SHEET_NAME` → déjalo `''` si la pestaña de demos es la primera; si no, pon su nombre exacto.
4. (Recomendado) Ponle nombre al proyecto arriba a la izquierda (ej. "ROMO Puerta API").
5. **Guardar** (💾).
6. **Implementar → Nueva implementación → tipo Aplicación web**:
   - *Ejecutar como*: **Yo (tu Gmail)**.
   - *Quién tiene acceso*: **Cualquier usuario**.
   - **Implementar** → **Autorizar acceso** (pedirá permiso a Hojas + Drive + conexión externa).
     Si sale "Google no verificó esta app" → **Configuración avanzada → Ir a (tu proyecto) → Permitir**.
7. Copia la **URL de la app web** (termina en `/exec`). Esa es tu URL de API.
8. Prueba rápida: abre esa URL en el navegador; debe responder
   `{"ok":true,"service":"ROMO Puerta/Matriculas API",...}`.

> Si más adelante editas `Codigo.gs`, debes **Implementar → Gestionar implementaciones → editar → Versión: Nueva** para que los cambios entren en vivo.

---

## Paso 4 — Poner los 2 valores en el HTML
En `codigo/index.html` (dentro del `<script>`, sección superior):
- `var CLIENT_ID = '...'` → el del Paso 1.
- `var API = 'https://script.google.com/macros/s/…/exec'` → la del Paso 3.

*(Si me pasas ambos valores, te dejo el `index.html` ya listo.)*

---

## Paso 5 — Subir a GitHub y publicar (Pages)
1. En GitHub, crea un repositorio nuevo con el nombre del Paso 0 (público).
2. **Add file → Upload files** y **arrastra** `codigo/index.html` (arrastrar preserva los acentos/emojis;
   NO copies-pegues el contenido en el editor web, eso corrompe el UTF-8).
3. **Commit**.
4. **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `root` → Save**.
5. Espera 1–2 min. Tu URL queda: `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

---

## Paso 6 — Probar en el teléfono
1. Abre la URL de Pages en el celular.
2. **Entrar con Google** (una cuenta cualquiera para Puerta; una de CERRADORES para Matrículas).
3. Puerta: marca una asistencia real y confírmala en la hoja.
4. Matrículas: abre un contacto, cierra una matrícula (y prueba también "No se matriculó" + reporte).

---

## Comprobantes de pago
- La foto se guarda en el **Drive de tu cuenta** (la del Apps Script), carpeta **`Romo Comprobantes`**
  (se crea sola), con enlace de solo lectura. El reporte de WhatsApp lleva el **link**.

## Solución de problemas
- **No aparece el botón de Google** → falta el origen exacto en Credenciales (Paso 1.4) o el CLIENT_ID no coincide.
- **"Tu cuenta no tiene acceso a Matrículas"** → ese correo no está en la pestaña CERRADORES.
- **Error de permiso al marcar** → tu Gmail no tiene EDICIÓN en la hoja, o el despliegue no es "Ejecutar como: Yo".
- **Cambié el `.gs` y no pasa nada** → falta publicar **Nueva versión** de la implementación (ver Paso 3).
- **Modo demo**: si `API` contiene `PEGA_AQUI`, la web corre con datos de ejemplo (sin backend).
