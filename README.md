# Pase · Eventos y entradas QR

Aplicación educativa para crear eventos, emitir entradas con código QR y registrar ingresos. La regla de un solo uso se aplica en PostgreSQL: dos intentos concurrentes para la misma entrada producen un único ingreso exitoso.

Este trabajo parte del proyecto del docente [`israelgo93/is505-qr`](https://github.com/israelgo93/is505-qr), rama `examen`. Conserva la licencia MIT, los créditos del proyecto original y los avisos de terceros. Esta copia personal está en [`ReyesAdrian-11/Proyecto-Pase`](https://github.com/ReyesAdrian-11/Proyecto-Pase); no se realizan cambios en el repositorio del docente.

## Funciones

- Crear y editar eventos con fecha y aforo.
- Emitir entradas vinculadas a un evento y generar su QR localmente.
- Leer el QR con cámara en navegadores compatibles; si la lectura nativa no está disponible, escribir el código manualmente.
- Consultar participantes, códigos y estado de ingreso.
- Confirmar el ingreso mediante el código de la entrada.
- Bloquear segundos intentos y modificaciones de entradas usadas desde la API de guardado.
- Guardar y volver a consultar los datos en PostgreSQL de Supabase.

## Tecnologías

- Node.js 24, JavaScript del navegador y HTML/CSS.
- API Node.js compatible con Vercel y servidor local integrado.
- PostgreSQL de Supabase, Row Level Security y funciones RPC transaccionales.
- Node Test Runner, PostgreSQL 17 para pruebas de integración y GitHub Actions.
- Docker y Docker Compose.

No se requieren paquetes npm de terceros para ejecutar la aplicación.

## Requisitos

- Node.js 24.x y npm.
- Un proyecto Supabase vacío para guardar datos reales.
- Docker Desktop para ejecutarla en contenedor.

## Configuración de Supabase

1. Crea un proyecto Supabase vacío.
2. En SQL Editor ejecuta, en orden cronológico, los archivos de `supabase/migrations/`:
   - `20261216161000_esquema_qr.sql`
   - `20261217090000_ingreso_unico.sql`
3. Copia la Project URL y la publishable key desde **Project Settings → API**. No uses la service role key.
4. Crea `.env.local` a partir de `.env.example` y completa:

   ```dotenv
   SUPABASE_URL=
   SUPABASE_PUBLISHABLE_KEY=
   ```

La API usa la RPC `public.is505_pase` para guardar y consultar el espacio, y `public.is505_pase_check_in` para registrar el ingreso. Ambas operaciones identifican el espacio a partir de una cookie aleatoria. PostgreSQL relaciona `pase.tickets."eventId"` con `pase.events.id`; las dos tablas también comparten `space`, incluido en sus claves y en la clave foránea compuesta.

La cookie separa espacios de demostración, pero no sustituye el inicio de sesión ni la autenticación de una aplicación de producción. Usa solo datos ficticios.

El RPC de ingreso bloquea la fila del espacio con `FOR UPDATE`, cambia `checkedIn` solo si aún es falso y aumenta la revisión. Las escrituras generales no pueden marcar entradas como usadas ni quitar, editar o revertir una entrada usada. El rol público no tiene permisos directos de escritura sobre las tablas.

Para consultar los datos de demostración en SQL Editor:

```sql
select e.id, e.name as evento, e.date, t.id as entrada_id,
       t.name as participante, t.code, t."checkedIn"
from pase.events e
join pase.tickets t
  on t.space = e.space and t."eventId" = e.id
order by e.date, t.position;
```

Usa únicamente nombres y datos ficticios en las demostraciones.

## Ejecución local

```powershell
npm ci
npm run check
npm test
npm run build
npm start
```

Abre [http://localhost:3000](http://localhost:3000). `npm start` carga `.env.local` si existe. Sin las dos variables de Supabase, la interfaz estática abre, pero las operaciones de datos responden con error de configuración; no se simula una conexión real.

## Pruebas

`npm test` prueba la API y el generador QR. La prueba de API confirma el primer ingreso y el rechazo del segundo. Para comprobar el bloqueo transaccional real, la reversión del estado y la carrera entre dos conexiones a PostgreSQL, ejecuta las migraciones en una base desechable y luego:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/pase_test'
psql $env:TEST_DATABASE_URL -v ON_ERROR_STOP=1 -f supabase/migrations/20261216161000_esquema_qr.sql
psql $env:TEST_DATABASE_URL -v ON_ERROR_STOP=1 -f supabase/migrations/20261217090000_ingreso_unico.sql
psql $env:TEST_DATABASE_URL -v ON_ERROR_STOP=1 -f supabase/tests/aislamiento.sql
psql $env:TEST_DATABASE_URL -v ON_ERROR_STOP=1 -f supabase/tests/check_in.sql
npm run test:db
```

La prueba necesita `psql`, las bases de datos `anon` y `authenticated`, y una base local desechable. No apuntes `TEST_DATABASE_URL` a producción. GitHub Actions crea una instancia efímera de PostgreSQL 17 y ejecuta estas comprobaciones en cada push.

## Docker

Con `.env.local` ya completado:

```powershell
docker compose build
docker compose up -d
docker compose logs -f pase
```

Abre [http://localhost:3000](http://localhost:3000). Para comprobar persistencia, crea un evento, emite una entrada, reinicia con `docker compose restart pase` y vuelve a cargar la aplicación en el mismo navegador. Los registros quedan en Supabase, no en el contenedor. `.env.local` se lee al iniciar Compose y está excluido de la imagen y de Git.

## Integración continua

`.github/workflows/ci.yml` se ejecuta en cada push y en pull requests. Instala dependencias, revisa sintaxis, ejecuta las pruebas de Node, compila y ejecuta las pruebas SQL y concurrentes en PostgreSQL 17. Cualquier paso fallido marca el workflow como fallido.

## Vercel

`vercel.json` define `npm run build`, sirve `dist` y deja las funciones de `api/` disponibles como funciones Node. El proyecto está vinculado a la copia personal `ReyesAdrian-11/Proyecto-Pase`, usa la rama `examen`, Node.js 24.x y exige el check de GitHub Actions `CI / verify` antes de promover a producción.

Las variables `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` están configuradas en Vercel para Production y Preview. El proyecto Supabase `proyecto-pase`, en `us-east-1`, tiene aplicadas las migraciones de `supabase/migrations/` en orden cronológico.

URL de producción: [https://proyecto-pase.vercel.app](https://proyecto-pase.vercel.app).

Verificación en producción: la página y `/api/workspace` respondieron HTTP 200; se creó un evento y una entrada de prueba, el primer ingreso fue aceptado y el segundo fue rechazado. Los datos sintéticos se eliminaron después de la prueba. El workflow `CI / verify` también pasó en GitHub para el commit `751f99a`.

Supabase reporta advertencias por las dos RPC `SECURITY DEFINER` ejecutables por `anon`. Están expuestas para permitir la demo sin inicio de sesión y aplican el aislamiento por espacio; el sistema no sustituye autenticación de usuarios. Usa únicamente alias y datos ficticios.

## Variables

| Variable | Uso |
| --- | --- |
| `SUPABASE_URL` | Project URL de Supabase, usada por la API del servidor. |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key de Supabase; no uses la service role key. |
| `PORT` | Puerto del servidor local/contenedor; predeterminado `3000`. |
| `HOST` | Interfaz de red del servidor; Compose usa `0.0.0.0`. |
| `TEST_DATABASE_URL` | Solo pruebas contra una base PostgreSQL desechable. |

No guardes `.env.local`, tokens de Vercel ni credenciales en Git, artefactos de CI o capturas.

## Evidencias del examen

La carpeta [`evidencias/`](evidencias/README.md) contiene el índice de capturas, la guía para preparar el informe PDF y el guion de video de 3–5 minutos. Completa las capturas con resultados observados; no reutilices datos ni URLs inventados.
