# PASOS — Guía Completa de Despliegue y Puesta en Marcha (Solubium IA)

Esta guía explica paso a paso cómo dejar funcionando **Solubium IA** en local y cómo desplegar cada capa en producción: **Contrato Solana (Anchor)**, **Base de Datos y Auth (Supabase)**, **Backend (Rust / Axum)** y **Frontend (Next.js)**.

---

## 1. Requisitos Previos

- **Node.js 20+** y `npm`
- **Rust & Cargo** (`winget install Rustlang.Rust.MSVC` en Windows o `https://rustup.rs`)
- **Solana CLI + Anchor CLI** (para compilar/subir el contrato en `contracts/`)
- Cuentas con claves activas en:
  - **Helius** (`SOLANA_RPC_URL`)
  - **Firecrawl** (`FIRECRAWL_API_KEY`)
  - **ElevenLabs** (`ELEVENLABS_API_KEY` con créditos activos; si no tiene créditos, el frontend usa voz neuronal del navegador como respaldo automático)
  - **Supabase** (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)

---

## 2. Configurar Supabase (Tabla, Realtime, Storage y Auth)

1. Entra a tu proyecto en [Supabase Dashboard](https://supabase.com/dashboard).
2. Ve a **SQL Editor** y ejecuta el archivo completo:
   - `supabase/migrations/001_create_audits.sql`
   Esto crea la tabla `public.audits`, aplica los `GRANTS` necesarios para PostgREST, habilita **Row Level Security (RLS)** con lectura pública, habilita **Realtime** y crea el bucket público `verdicts` para audios MP3. No es necesario ejecutar pasos aislados de `GRANT SELECT`.
3. Configura **Authentication (Auth)** para que el login y registro funcionen sin errores:
   - Ve a **Authentication → URL Configuration**:
     - **Site URL**: `http://localhost:3000` (en producción cambia a tu URL de Vercel, ej. `https://solubium.vercel.app`)
     - **Redirect URLs**: agrega `http://localhost:3000/auth/callback` y `https://tu-dominio.vercel.app/auth/callback`
   - Ve a **Authentication → Providers → Email**:
     - Para pruebas rápidas en desarrollo, puedes desactivar **Confirm email** para que los usuarios entren inmediatamente al registrarse.
     - Si lo dejas activado, el usuario deberá confirmar su correo desde el enlace enviado (la app ya incluye el botón de *Reenviar confirmación* y la ruta `/auth/callback`).

---

## 3. Variables de Entorno

### Backend (`backend/.env`)
```env
PORT=8080
SOLANA_RPC_URL=https://mainnet.helius-rpc.com/?api-key=TU_KEY
FIRECRAWL_API_KEY=fc-TU_KEY
ELEVENLABS_API_KEY=sk_TU_KEY
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM
SUPABASE_URL=https://TU_PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=TU_SERVICE_ROLE_KEY
ALLOWED_ORIGIN=http://localhost:3000,https://tu-dominio.vercel.app
```

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_SUPABASE_URL=https://TU_PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=TU_ANON_KEY
```

> **Seguridad:** Nunca pongas `SUPABASE_SERVICE_ROLE_KEY`, `ELEVENLABS_API_KEY`, `FIRECRAWL_API_KEY` ni tu API key de Helius en `frontend/.env.local`.

---

## 4. Armar y Desplegar el Contrato Inteligente (`contracts/`)

El contrato Anchor `solubium_registry` registra en Solana las atestaciones de riesgo (`score`, `level`, `findings_hash`).

```bash
cd contracts
solana config set --url devnet
solana airdrop 2
anchor build
anchor keys sync
anchor build
anchor deploy --provider.cluster devnet
```

Guarda el **Program ID** resultante si deseas conectarlo con tu flujo de atestación on-chain en Mainnet o Devnet.

---

## 5. Ejecutar y Desplegar el Backend (Rust / Axum)

### En Local:
```bash
cd backend
cargo test
cargo run
```
Verifica que responde en `http://localhost:8080/health`:
```json
{"status":"ok","service":"solubium-ia"}
```

### En Producción (Railway / Fly.io / Render con Docker):
El proyecto ya incluye `backend/Dockerfile`.
1. Sube el repositorio a GitHub.
2. Crea un nuevo servicio en **Railway** o **Fly.io** apuntando a la carpeta `backend/`.
3. Configura las mismas variables de `backend/.env` en el panel del proveedor (cambiando `ALLOWED_ORIGIN` por tu URL de Vercel).
4. Copia la URL pública HTTPS de tu backend (ej. `https://solubium-api.up.railway.app`).

---

## 6. Ejecutar y Desplegar el Frontend (Next.js)

### En Local:
```bash
cd frontend
npm install
npm run dev
```
Abre `http://localhost:3000`.

### En Producción (Vercel):
1. Importa el repositorio en **Vercel** y selecciona **Root Directory = `frontend`**.
2. Agrega las variables de entorno en Vercel:
   - `NEXT_PUBLIC_API_URL` = URL pública de tu backend Rust
   - `NEXT_PUBLIC_SUPABASE_URL` = tu URL de Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = tu clave pública anon de Supabase
3. Haz clic en **Deploy**.
4. Regresa a Supabase → **Authentication → URL Configuration** y añade tu URL de Vercel (`https://tu-app.vercel.app/auth/callback`).

---

## 7. Verificación Final End-to-End

1. Abre `/escaner` y escanea `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` (BONK).
2. Comprueba la telemetría SSE en vivo, el puntaje `0–100`, las tarjetas de hallazgos y el botón **PLAY** en el módulo de voz.
3. Crea una cuenta en `/login` y accede a `/dashboard` para ver las métricas globales y el historial en tiempo real.
