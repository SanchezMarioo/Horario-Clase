# Horario DM2A · Desarrollo de Aplicaciones Multiplataforma

Aplicación web desarrollada en **Next.js (App Router)** con **TypeScript**, **Tailwind CSS v4**, **Prisma ORM** (base de datos compartida para toda la clase), **Clerk** para autenticación segura, **Calendario de Tareas y Exámenes**, y **Panel de Administración**.

---

## ✨ Características

- ⚡ **Next.js 16 + Turbopack**: Renderizado y compilación ultra rápida.
- 🎨 **Tailwind CSS v4**: Diseño *dark glassmorphic*, degradados ambientales y responsive.
- 🗄️ **Base de Datos Compartida (Prisma ORM)**:
  - Base de datos centralizada para que **todas las tareas y exámenes que publique un alumno o admin sean visibles en tiempo real para todos los compañeros**.
  - Configurada para **PostgreSQL** (**Supabase**, **Neon** u otro Postgres) mediante `DATABASE_URL` y `DIRECT_URL`.
- 🗓️ **Calendario Académico y Agenda**:
  - Vista mensual interactiva de días con insignias coloreadas por asignatura.
  - Widget de próximos exámenes y entregas con cuentas atrás luminosas (*"Hoy"*, *"Mañana"*, *"En 3 días"*).
  - Los alumnos autenticados con Clerk pueden consultar y gestionar sus faltas personales.
  - Los administradores/delegados pueden crear y moderar eventos oficiales del calendario y faltas del grupo.
- 🔒 **Autenticación y Seguridad con Clerk**:
  - Rutas de administración (`/admin(.*)`) protegidas mediante Proxy (`src/proxy.ts`).
  - Autorización estricta en servidor (`auth()`, correo verificado y roles en base de datos) con lista blanca opcional de superadministradores de entorno (`ADMIN_EMAILS`, fail-closed si está vacía).
  - Validación y sanitización estricta de formularios mediante **Zod** contra manipulaciones o XSS.
- 🛡️ **Panel de Administración (`/admin`)**:
  - Control y registro de faltas de asistencia por módulo (tope del 12%).
  - Pestaña de gestión de calendario y exámenes.
  - Barras de progreso con alertas (🟢 <50%, 🟡 50-80%, 🔴 >80%).

---

## 🚀 Puesta en Marcha

### 1. Variables de Entorno (`.env.local`)

```env
# Claves de Clerk (obtén las tuyas en https://dashboard.clerk.com)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/admin
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/admin

# Lista blanca de emails de superadministradores de entorno (fail-closed si está vacío: solo acceden admins en BD)
ADMIN_EMAILS=tu_email@ejemplo.com

# Base de datos compartida PostgreSQL (Prisma ORM / Supabase / Neon)
# Modo Pooler (por ejemplo PgBouncer puerto 6543 en Supabase) para la app:
DATABASE_URL="postgresql://usuario:password@host:6543/postgres?pgbouncer=true"
# Conexión directa (puerto 5432) para migraciones y prisma db push:
DIRECT_URL="postgresql://usuario:password@host:5432/postgres"

# Opcional: sincronización automática de exámenes con iCloud (solo Superadmin)
ICLOUD_EMAIL=tu_apple_id@icloud.com
ICLOUD_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx
ICLOUD_CALENDAR_NAME=Calendario
ICLOUD_TIMEZONE=Europe/Madrid
```

### 2. Sincronizar Base de Datos
```bash
pnpm dlx prisma db push
```

### 3. Modo Desarrollo
```bash
pnpm dev
```
Accede en tu navegador a [http://localhost:3000](http://localhost:3000).
- Horario y Calendario: [http://localhost:3000](http://localhost:3000)
- Panel de Administración: [http://localhost:3000/admin](http://localhost:3000/admin)

### 4. Compilación para Producción
```bash
pnpm build
pnpm start
```
