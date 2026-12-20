# Requisitos del sistema

Versiones con las que el proyecto fue desarrollado y probado. Usa estas o superiores compatibles.

## Programas obligatorios

| Programa | Versión mínima | Probado con | Notas |
|---|---|---|---|
| **Node.js** | 20.19 (recomendado **22 LTS**) | 26.x | Angular 21 exige `^20.19 \|\| ^22.12 \|\| >=24`. Node 18 **no** funciona. |
| **npm** | 10 | 11.x | Viene con Node. El frontend declara `npm@11.9.0`. |
| **MySQL Server** | 8.0 | 8.0.45 | Debe estar corriendo en el puerto 3306 (o el que pongas en `.env`). |
| **Git** | 2.x | — | Para clonar el repositorio. |

## Herramientas recomendadas

- **VS Code** (o cualquier editor).
- **MySQL Workbench** o DBeaver, para ver la base de datos.
- **Navegador** moderno (Chrome, Edge o Firefox actualizados).

## Tecnologías principales (se instalan solas con `npm install`)

**Backend:** NestJS 11, TypeORM 0.3, mysql2, Passport + JWT, bcrypt, Socket.IO, MQTT, SerialPort, ExcelJS, PDFKit, TypeScript 5.7.

**Frontend:** Angular 21 con zone.js (las páginas actualizan propiedades normales tras llamadas HTTP), Leaflet, socket.io-client, TypeScript 5.9, Vitest.

## Opcional (hardware)

- Arduino con sensores (nivel HC-SR04, pH PH-4502C) conectado por USB. El puerto se configura en `backend/.env` con `SERIAL_PORT` (por defecto `COM3`).
- Sin Arduino el sistema funciona igual en modo simulación. En servidores usa `SERIAL_ENABLED=false`.

## Puertos usados

| Servicio | Puerto |
|---|---|
| Frontend (Angular) | 4200 |
| Backend (API) | 3000 |
| MySQL | 3306 |
| MQTT (opcional) | 1883 |

## Sistemas operativos

Probado en Windows 11. Debería funcionar igual en Linux y macOS (el puerto serial cambia: `SERIAL_PORT=/dev/ttyUSB0`).
