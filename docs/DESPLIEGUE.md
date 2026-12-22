# Despliegue en línea (demo con URL propia, sin costo)

Arquitectura: **Frontend** (Vercel) → **Backend/API** (Render) → **MySQL** en la nube.
Cada pieza tiene su propia URL pública y permanente (por ejemplo `https://aquamonitor.vercel.app`). No usa túneles ni tu PC.

> Los planes gratuitos cambian con el tiempo. Antes de registrarte, confirma en cada sitio que el plan gratis siga disponible y qué límites tiene.

## Resumen de pasos

1. Crear la **base de datos MySQL** en la nube.
2. Desplegar el **backend** en Render.
3. Desplegar el **frontend** en Vercel.
4. Volver a Render y poner la URL del frontend en `CORS_ORIGIN`.
5. Verificar.

Necesitas cuentas en: GitHub (ya la tienes), Render, Vercel y un proveedor de MySQL. Todas permiten entrar con GitHub.

---

## 1. Base de datos MySQL

Recomendado: **TiDB Cloud Starter** (compatible con MySQL, gratis dentro de su cuota mensual, sin tarjeta; 5 GiB).
Nota: Aiven retiró su plan gratuito de MySQL (su opción MySQL más barata cuesta US$ 5/mes).

1. Regístrate en [tidbcloud.com](https://tidbcloud.com) y crea una instancia **Starter** compatible con **MySQL**.
2. En *SQL Editor* ejecuta `CREATE DATABASE aquamonitor_db;`
3. Pulsa **Connect** y genera la contraseña. El usuario lleva un prefijo (`xxxx.root`) y el puerto es `4000`.

Al crearla, guarda estos datos (los pide el backend):

| Dato | Variable |
|---|---|
| Host | `DB_HOST` |
| Puerto | `DB_PORT` |
| Usuario | `DB_USERNAME` |
| Contraseña | `DB_PASSWORD` |
| Nombre de la base | `DB_DATABASE` |

- `DB_DATABASE` = `aquamonitor_db`.
- La conexión exige **SSL/TLS**: por eso el backend usa `DB_SSL=true`.
- Las tablas se crean solas en el primer arranque (ver paso 2).

## 2. Backend en Render

1. En Render: **New → Web Service** → conecta el repositorio `proyecto-agua-2026`.
   (Alternativa: **New → Blueprint**, que lee [`render.yaml`](../render.yaml) y rellena casi todo.)
2. Configuración:

| Campo | Valor |
|---|---|
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm run start:prod` |
| Health Check Path | `/api/health` |
| Plan | Free |

3. **Environment Variables:**

| Variable | Valor |
|---|---|
| `NODE_VERSION` | `22` |
| `NODE_ENV` | `production` |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` | los del paso 1 |
| `DB_SSL` | `true` |
| `DB_SYNCHRONIZE` | `true` ← **solo el primer despliegue** (crea las tablas) |
| `JWT_SECRET` | cadena larga aleatoria (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | `8h` |
| `SERIAL_ENABLED` | `false` (en la nube no hay Arduino por USB) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | tu administrador inicial (clave larga) |
| `REGISTRO_CODIGO_INVITACION` | código secreto para la demo (opcional pero recomendado) |
| `CORS_ORIGIN` | se completa en el paso 4 |

4. Despliega. Cuando termine, abre `https://TU-API.onrender.com/api/health`: debe responder `{"status":"ok",...}`.
5. **Cambia `DB_SYNCHRONIZE` a `false`** y vuelve a desplegar, para que el esquema no se modifique solo.

En producción **no se crean las cuentas demo**: el único usuario inicial es el de `ADMIN_EMAIL`.

## 3. Frontend en Vercel

1. En Vercel: **Add New → Project** → importa el mismo repositorio.
2. Configuración:

| Campo | Valor |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Other |
| Build / Output | los toma de [`frontend/vercel.json`](../frontend/vercel.json) |

3. **Environment Variables:** `API_URL` = `https://TU-API.onrender.com` (sin `/api` ni barra final).
4. Despliega. Obtendrás una URL como `https://aquamonitor-xxxx.vercel.app`.

Vercel ejecuta `node scripts/set-env.js`, que escribe esa URL en el build; por eso no hay que editar código.

## 4. Permitir el frontend en el backend (CORS)

En Render, edita `CORS_ORIGIN` y pon la URL de Vercel **sin barra final**:

```
https://aquamonitor-xxxx.vercel.app
```

Si tienes varias (por ejemplo, un dominio propio después), sepáralas con coma. Guarda: Render redespliega solo.

## 5. Verificación

- [ ] `https://TU-API.onrender.com/api/health` responde `ok`.
- [ ] Abres la URL de Vercel y aparece el login.
- [ ] Entras con `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- [ ] Dashboard, Zonas, Tanques y Usuarios cargan datos al primer clic.
- [ ] El registro pide el código de invitación y rechaza uno incorrecto.

## Avisos por correo (Brevo)

Los clientes reciben un correo cuando el agua de su zona deja de ser consumible o vuelve a serlo. **Render gratis bloquea el envío por SMTP** (puertos 25, 465 y 587), por eso se usa la API por HTTPS de Brevo (plan gratis: 300 correos al día, sin tarjeta).

1. Crea una cuenta en https://www.brevo.com y confirma tu correo.
2. En **Senders, domains & dedicated IPs → Senders** agrega y verifica el correo que aparecerá como remitente (sirve un Gmail; no hace falta dominio propio).
3. En **SMTP & API → API keys** genera una clave.
4. En Render (**Environment**) agrega `BREVO_API_KEY` (la clave), `MAIL_FROM` (el remitente verificado) y `MAIL_FROM_NAME=AquaMonitor`. Para probarlo en tu PC, ponlas también en `backend/.env`.
5. Crea las dos tablas nuevas (ver `docs/BASE_DE_DATOS.md`, sección *Crear estas tablas*).

Sin esas variables el sistema funciona en **modo simulado**: registra el aviso pero no envía nada.

## Limitaciones del plan gratuito

- **Render gratis se duerme** tras ~15 minutos sin tráfico; la primera visita puede tardar cerca de un minuto en despertar. Para la demo: abre la URL unos minutos antes, o crea un monitor gratuito en UptimeRobot que consulte `/api/health` cada 5 minutos.
- Las bases gratuitas pueden tener límites de almacenamiento o apagarse por inactividad.
- El **Arduino** no se conecta solo a la web (usa USB en tu PC): ver Fase 5 (puente + modo simulador).

## Control de acceso a la demo

- `REGISTRO_CODIGO_INVITACION`: solo se registra quien conozca el código.
- `REGISTRO_ABIERTO=false`: cierra el registro por completo (el administrador crea las cuentas).
- Cuando pagues un dominio propio: añádelo en Vercel y agrégalo a `CORS_ORIGIN`.

## Mantenimiento

- Cada `git push` a `main` redespliega backend y frontend automáticamente.
- Si cambias una entidad (tabla), activa `DB_SYNCHRONIZE=true` solo el tiempo necesario, o aplica el cambio con SQL, y actualiza [BASE_DE_DATOS.md](BASE_DE_DATOS.md).
