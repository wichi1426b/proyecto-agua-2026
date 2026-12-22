# Base de datos

- **Motor:** MySQL 8.0 · **Nombre:** `aquamonitor_db` · **Charset:** utf8mb4
- **Creación de tablas:** automática por TypeORM al iniciar el backend (`synchronize: true`, solo para desarrollo). Las entidades están en `backend/src/**/entities/*.entity.ts`.
- **Creación de la base:**

```sql
CREATE DATABASE aquamonitor_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

> **Regla del equipo:** cada vez que se cambie una entidad, se actualiza este archivo (sección *Tablas*) y se añade una línea al *Registro de cambios*.

## Resumen

| Tabla | Contenido |
|---|---|
| `usuarios` | Cuentas del sistema (administrador, operador, usuario) |
| `domicilios` | Domicilios/clientes registrados, con ubicación y estado de instalación |
| `zonas` | Zonas de distribución |
| `tanques` | Tanques de agua: nivel, pH, estado |
| `lecturas` | Lecturas de sensores (nivel, pH, turbidez, temperatura) |
| `calidad_agua` | Mediciones de calidad según DS 24176 |
| `dispositivos` | Arduinos / gateways IoT |
| `alertas` | Alertas generadas por umbrales |
| `sectores` | Sectores de la red de distribución |
| `fugas` | Fugas detectadas en la red |
| `auditoria` | Bitácora de acciones de los usuarios |
| `configuracion` | Parámetros del sistema (clave/valor) |

## Umbrales de calidad (DS 24176)

| Parámetro | Rango permitido |
|---|---|
| pH | 6.5 – 8.5 |
| Turbidez | ≤ 5 NTU |
| Cloro residual libre | 0.2 – 1.0 mg/L |
| Temperatura | ≤ 30 °C |

## Tablas

Generado desde la base de datos real (MySQL 8.0.45).

### `alertas`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| tipo | `enum('critico','warning','info')` | no |  | `info` |
| categoria | `enum('nivel','ph','suministro','consumo','dispositivo')` | no |  | `nivel` |
| mensaje | `varchar(200)` | no |  |  |
| detalle | `varchar(300)` | sí |  |  |
| zona | `varchar(100)` | no |  |  |
| tanque | `varchar(150)` | no |  |  |
| estado | `enum('activa','atendida')` | no |  | `activa` |
| atendidaPor | `varchar(100)` | sí |  |  |
| fechaAtendida | `datetime` | sí |  |  |
| valorDetectado | `float` | sí |  |  |
| umbralConfigurado | `float` | sí |  |  |
| fechaCreacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `auditoria`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| usuario | `varchar(100)` | no |  |  |
| email | `varchar(100)` | sí |  |  |
| rol | `varchar(50)` | no |  |  |
| accion | `enum('login','logout','crear','actualizar','eliminar','ver','atender_alerta','generar_reporte','simular_lectura','configurar')` | no |  | `ver` |
| modulo | `enum('Auth','Usuarios','Tanques','Zonas','Domicilios','Alertas','IoT','Calidad','Red','Reportes','Configuracion','Sistema')` | no |  | `Sistema` |
| detalle | `varchar(300)` | no |  |  |
| ip | `varchar(50)` | sí |  |  |
| userAgent | `varchar(200)` | sí |  |  |
| exitoso | `tinyint` | no |  | `1` |
| fechaAccion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `calidad_agua`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| tanqueId | `int` | no |  |  |
| tanqueNombre | `varchar(150)` | no |  |  |
| zona | `varchar(100)` | no |  |  |
| ph | `float` | sí |  |  |
| turbidez | `float` | sí |  |  |
| cloro | `float` | sí |  |  |
| temperatura | `float` | sí |  |  |
| estado | `enum('optimo','aceptable','critico')` | no |  | `optimo` |
| observaciones | `varchar(200)` | sí |  |  |
| dispositivoId | `varchar(50)` | sí |  |  |
| fechaMedicion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `configuracion`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| clave | `varchar(100)` | no | UNI |  |
| valor | `text` | no |  |  |
| descripcion | `varchar(200)` | sí |  |  |
| grupo | `varchar(50)` | no |  | `general` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `dispositivos`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| nombre | `varchar(150)` | no |  |  |
| tipo | `enum('arduino_nivel','arduino_ph','gateway_mqtt')` | no |  |  |
| tanque | `varchar(150)` | no |  |  |
| tanqueId | `int` | sí |  |  |
| zona | `varchar(100)` | no |  |  |
| estado | `enum('online','offline','error')` | no |  | `offline` |
| ip | `varchar(50)` | sí |  |  |
| version | `varchar(20)` | sí |  |  |
| senal | `int` | no |  | `0` |
| bateria | `int` | no |  | `100` |
| lecturasPorMinuto | `int` | no |  | `0` |
| ultimaConexion | `datetime` | sí |  |  |
| fechaRegistro | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `domicilios`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| nombre | `varchar(100)` | no |  |  |
| apellido | `varchar(100)` | no |  |  |
| ci | `varchar(20)` | no |  |  |
| telefono | `varchar(20)` | sí |  |  |
| email | `varchar(150)` | no |  |  |
| zona | `varchar(100)` | no |  |  |
| direccion | `varchar(200)` | no |  |  |
| latitud | `float` | sí |  |  |
| longitud | `float` | sí |  |  |
| estado | `enum('pendiente','instalado','activo','inactivo')` | no |  | `pendiente` |
| fechaInstalacion | `datetime` | sí |  |  |
| tanqueAsignado | `varchar(150)` | sí |  |  |
| nivelActual | `float` | sí |  |  |
| usuarioId | `int` | sí | MUL |  |
| fechaRegistro | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

Relación: `usuarioId` → `usuarios.id`

### `fugas`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| sector | `varchar(100)` | no |  |  |
| zona | `varchar(100)` | no |  |  |
| ubicacion | `varchar(200)` | no |  |  |
| severidad | `enum('leve','moderada','grave')` | no |  | `leve` |
| estado | `enum('detectada','en_reparacion','reparada')` | no |  | `detectada` |
| perdidaEstimada | `float` | no |  | `0` |
| descripcion | `varchar(200)` | sí |  |  |
| reportadoPor | `varchar(100)` | sí |  |  |
| fechaReparacion | `datetime` | sí |  |  |
| latitud | `float` | sí |  |  |
| longitud | `float` | sí |  |  |
| fechaDeteccion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `lecturas`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| tanqueId | `int` | no |  |  |
| tanqueNombre | `varchar(150)` | no |  |  |
| zona | `varchar(100)` | no |  |  |
| tipo | `enum('nivel','ph','turbidez','temperatura')` | no |  |  |
| valor | `float` | no |  |  |
| unidad | `varchar(20)` | sí |  |  |
| dispositivoId | `varchar(50)` | sí |  |  |
| fechaLectura | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `sectores`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| nombre | `varchar(100)` | no |  |  |
| zona | `varchar(100)` | no |  |  |
| estado | `enum('activo','alerta','critico','mantenimiento')` | no |  | `activo` |
| presion | `float` | no |  | `0` |
| caudal | `float` | no |  | `0` |
| domiciliosConectados | `int` | no |  | `0` |
| longitudRed | `float` | no |  | `0` |
| latitud | `float` | sí |  |  |
| longitud | `float` | sí |  |  |
| activo | `tinyint` | no |  | `1` |
| fechaCreacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `tanques`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| nombre | `varchar(150)` | no |  |  |
| tipo | `enum('principal','domiciliario')` | no |  | `principal` |
| zona | `varchar(100)` | no |  |  |
| direccion | `varchar(200)` | no |  |  |
| capacidad | `float` | no |  | `0` |
| nivelActual | `float` | no |  | `0` |
| estado | `enum('optimo','minimo','critico')` | no |  | `optimo` |
| ph | `float` | sí |  |  |
| activo | `tinyint` | no |  | `1` |
| ultimaLectura | `datetime` | sí |  |  |
| latitud | `float` | sí |  |  |
| longitud | `float` | sí |  |  |
| fechaCreacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `usuarios`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| nombre | `varchar(100)` | no |  |  |
| apellido | `varchar(100)` | no |  |  |
| ci | `varchar(20)` | no | UNI |  |
| telefono | `varchar(20)` | sí |  |  |
| email | `varchar(255)` | no | UNI |  |
| password | `varchar(255)` | no |  |  |
| rol | `enum('administrador','operador','usuario')` | no |  | `usuario` |
| activo | `tinyint` | no |  | `1` |
| zona | `varchar(255)` | sí |  |  |
| ultimoAcceso | `datetime` | sí |  |  |
| fechaRegistro | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

### `zonas`

| Columna | Tipo | Nulo | Clave | Por defecto |
|---|---|---|---|---|
| id | `int` | no | PRI auto |  |
| nombre | `varchar(100)` | no | UNI |  |
| descripcion | `varchar(200)` | sí |  |  |
| sector | `varchar(50)` | no |  |  |
| estado | `enum('activa','alerta','critica')` | no |  | `activa` |
| clasificacion | `enum('prioritaria','normal','secundaria')` | no |  | `normal` |
| totalDomicilios | `int` | no |  | `0` |
| domiciliosActivos | `int` | no |  | `0` |
| nivelPromedio | `float` | no |  | `0` |
| cobertura | `float` | no |  | `0` |
| consumoMensual | `float` | no |  | `0` |
| poblacion | `int` | no |  | `0` |
| latitud | `float` | sí |  |  |
| longitud | `float` | sí |  |  |
| fechaCreacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |
| fechaActualizacion | `datetime(6)` | no |  | `CURRENT_TIMESTAMP(6)` |

## Registro de cambios

| Fecha | Cambio | Autor |
|---|---|---|
| 2026-12-20 | Documento inicial: 12 tablas generadas desde la base actual. | — |
| 2026-12-21 | Vista del cliente: el registro guarda un domicilio (`domicilios.usuarioId`, dirección y coordenadas). Sin tablas ni columnas nuevas. | — |
