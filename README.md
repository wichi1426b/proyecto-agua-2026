# AquaMonitor — Monitoreo de agua potable

Sistema web para monitorear tanques de agua, calidad (pH, turbidez, cloro, temperatura según la norma boliviana DS 24176), alertas, domicilios y red de distribución.

- **Backend:** NestJS + TypeORM + MySQL (`backend/`)
- **Frontend:** Angular (`frontend/`)

## Documentación

| Documento | Para qué sirve |
|---|---|
| [docs/REQUISITOS.md](docs/REQUISITOS.md) | Programas y versiones que hay que instalar |
| [docs/GUIA_INSTALACION.md](docs/GUIA_INSTALACION.md) | Paso a paso para clonar, configurar y correr el proyecto |
| [docs/BASE_DE_DATOS.md](docs/BASE_DE_DATOS.md) | Tablas, columnas y registro de cambios de la base de datos |
| [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md) | Publicar el sistema en línea con URL propia (Vercel + Render + MySQL en la nube) |

## Inicio rápido

```bash
git clone https://github.com/wichi1426b/proyecto-agua-2026.git
cd proyecto-agua-2026
# Backend (terminal 1)
cd backend && cp .env.example .env && npm install && npm run start:dev
# Frontend (terminal 2)
cd frontend && npm install && npm start
```

Abre http://localhost:4200. Detalles y requisitos en `docs/`.
