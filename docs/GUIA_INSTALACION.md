# Guía de instalación (para cualquier colaborador)

Sigue estos pasos en orden. Antes, revisa [REQUISITOS.md](REQUISITOS.md).

## 1. Clonar el repositorio

```bash
git clone https://github.com/wichi1426b/proyecto-agua-2026.git
cd proyecto-agua-2026
```

## 2. Crear la base de datos

Con MySQL corriendo, abre una consola de MySQL (o Workbench) y ejecuta:

```sql
CREATE DATABASE aquamonitor_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Las **tablas se crean solas** la primera vez que arranca el backend (TypeORM `synchronize`). No hay que importar nada.

## 3. Configurar el backend

```bash
cd backend
cp .env.example .env        # en Windows PowerShell: copy .env.example .env
```

Abre `backend/.env` y completa al menos:
- `DB_USERNAME` y `DB_PASSWORD` con tu usuario de MySQL.
- `JWT_SECRET` con una cadena larga cualquiera.

El archivo `.env` es personal y **nunca se sube a Git**.

### Variables de entorno del backend

| Variable | Para qué sirve | Por defecto |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` | Conexión a MySQL | — |
| `DB_SYNCHRONIZE` | Crear/alterar tablas automáticamente | `true` salvo `NODE_ENV=production` |
| `DB_SSL` | `true` si la base en la nube exige SSL | desactivado |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Firma y duración del token | — |
| `PORT` | Puerto de la API | `3000` |
| `CORS_ORIGIN` | Orígenes del frontend permitidos (separados por coma) | `http://localhost:4200` |
| `SERIAL_PORT`, `SERIAL_BAUD`, `SERIAL_ENABLED` | Arduino por USB (`SERIAL_ENABLED=false` en servidores) | `COM3`, `9600`, `true` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador inicial en producción (en desarrollo se crean cuentas demo) | — |
| `REGISTRO_ABIERTO`, `REGISTRO_CODIGO_INVITACION` | Cerrar el registro o exigir código de invitación | abierto, sin código |
| `MQTT_*` | Broker MQTT (opcional) | — |

### URL de la API en el frontend

Se define en `frontend/src/environments/`:
- `environment.ts` → desarrollo (`npm start`), apunta a `http://localhost:3000/api`.
- `environment.prod.ts` → producción (`npm run build`), se reemplaza automáticamente.

## 4. Instalar y correr el backend

```bash
npm install
npm run start:dev
```

Debe aparecer `AquaMonitor API corriendo en: http://localhost:3000/api`.
Si no hay Arduino verás un aviso de "modo simulación": es normal.

## 5. Instalar y correr el frontend (otra terminal)

```bash
cd frontend
npm install
npm start
```

Abre http://localhost:4200.

## 6. Cuentas de demostración

Se crean automáticamente la primera vez que arranca el backend:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@aquamonitor.bo | Admin123456 |
| Operador | operador@aquamonitor.bo | Operador123456 |
| Usuario | usuario@aquamonitor.bo | Usuario123456 |

> Son solo para desarrollo. Se eliminarán antes del despliegue público.

## Roles

- **administrador:** acceso total.
- **operador:** monitoreo y analítica (alertas, red, tanques, calidad, IoT, predicción, reportes, normativa).
- **usuario:** cliente final. El registro público siempre crea este rol.

## Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| `ECONNREFUSED 3306` | MySQL no está corriendo o el puerto/credenciales del `.env` son incorrectos. |
| `Unknown database` | Falta el paso 2 (crear la base). |
| El login se queda cargando | Backend apagado o frontend sin recargar (Ctrl+F5). |
| Error de versión de Node al instalar | Actualiza a Node 20.19+ (ver REQUISITOS). |
| Aviso de Arduino/COM3 | Normal sin hardware; el sistema simula datos. |

## Flujo de trabajo en equipo

1. `git pull` antes de empezar.
2. Trabaja en una rama: `git checkout -b mi-cambio`.
3. Si cambias entidades (`*.entity.ts`), **actualiza [BASE_DE_DATOS.md](BASE_DE_DATOS.md)** en el mismo commit.
4. Commit, push y pull request.
