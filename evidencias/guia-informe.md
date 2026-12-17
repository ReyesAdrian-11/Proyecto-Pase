# Guía para el informe PDF

Usa la plantilla institucional del examen si el docente la entregó. La estructura siguiente organiza los requisitos del proyecto y deja claro qué evidencia adjuntar. Incluye resultados observados, fecha, rama y commit reales.

## Portada y contexto

- Título: **Pase – Eventos y entradas QR**.
- Asignatura IS-505 / Modelado Ágil de Software.
- Autor, fecha y enlace al repositorio personal.
- Breve objetivo: crear eventos, emitir pases y controlar ingresos de un solo uso.
- Explica que el proyecto parte de la rama `examen` del repositorio proporcionado y conserva licencia y créditos.

## 1. Análisis del proyecto base

Describe la estructura y el flujo existente antes de los cambios: HTML/CSS/JavaScript, API Node.js, almacenamiento Supabase y generador QR. Anota la rama y el commit base que muestre `git log -1`.

**Capturas:**

- `01-rama-y-commit-base.png`: terminal con rama `examen` y commit real.
- `02-interfaz-base.png`: interfaz inicial abierta antes del cambio, si se conservó esa captura.

Si no tomaste la captura antes de cambiar el código, no presentes una vista reconstruida como captura inicial; utiliza el commit base o la vista de GitHub y explícalo.

## 2. Cambios y mejora visible

Explica qué cambió en el dashboard y en la presentación/validación de la entrada, por qué ayuda a administrar eventos y qué partes originales se conservaron.

**Captura:** `03-interfaz-final-local.png`, con el dashboard final y datos ficticios.

## 3. Supabase y modelo relacional

Incluye los dos nombres de tabla, sus claves y la relación `pase.tickets."eventId"` → `pase.events.id`, acotada por `space`. Describe la migración, RLS y la RPC transaccional que registra un ingreso.

**Capturas:**

- `04-migraciones-aplicadas.png`: SQL Editor con la migración ejecutada, sin mostrar secretos.
- `05-relacion-evento-entrada.png`: consulta SQL con un evento y su entrada ficticia.
- `06-primer-ingreso-y-rechazo.png`: primer ingreso confirmado y segundo intento rechazado por la aplicación.
- `07-estado-usado-postgres.png`: fila con `checkedIn = true` después del intento.

## 4. Docker

Describe el Dockerfile multi-stage, el `.dockerignore`, las variables de entorno del contenedor y que los datos permanecen en Supabase.

**Capturas:**

- `08-docker-build-y-running.png`: `docker compose build` y contenedor activo.
- `09-docker-persistencia.png`: evento visible antes y después de `docker compose restart pase`.

## 5. Pruebas y CI

Resume `npm run check`, `npm test`, `npm run build`, `supabase/tests/aislamiento.sql`, `supabase/tests/check_in.sql` y la prueba concurrente `npm run test:db`. Incluye resultados únicamente de ejecuciones reales.

**Capturas:**

- `10-pruebas-locales.png`: consola con los comandos ejecutados y resumen.
- `11-github-actions-run.png`: GitHub Actions para el commit que se presenta en el informe; debe mostrar el workflow verde.

## 6. CD y Vercel

Explica la conexión a la copia personal, la rama de producción `examen`, las variables de entorno y el check `CI / verify` de Vercel Deployment Checks.

**Capturas:**

- `12-vercel-branch-y-checks.png`: rama de producción y Deployment Checks requeridos.
- `13-vercel-deployment-ready.png`: deployment asociado al SHA real y promovido después de pasar los checks.
- `14-app-publica.png`: URL pública funcional, sin claves en pantalla.

## 7. Comprobación integral

Documenta: crear evento, emitir QR, primer ingreso permitido, segundo rechazo, fila relacional en Supabase, API local y pública, ejecución en Docker, datos persistidos tras reinicio y checks CI/CD.

**Captura:** `15-registro-publico-en-supabase.png`: el registro ficticio creado desde la URL pública aparece en la consulta de Supabase.

## 8. Cierre y límites

Resume lo que quedó comprobado y enumera lo que dependa de cuentas o datos que no se hayan configurado. Si una URL pública, ejecución de Actions o conexión real no se probó, indícalo explícitamente.
