# Guion de demostración (4–5 minutos)

Graba después de tener una URL pública que funcione y un run aprobado de GitHub Actions. Usa exclusivamente datos ficticios. Antes de comenzar, verifica el mismo SHA en el commit, el push, Actions y Vercel. No muestres `.env.local`, cookies ni valores de claves.

## 0:00–0:30 · Versión inicial

Muestra la versión anterior publicada si existe una URL real y verificable. Indica brevemente qué aspecto o limitación se mejoró. Si no hay despliegue previo verificable, muestra la rama base `examen` en GitHub o una captura tomada antes del cambio y explica que no se confirmó una URL inicial; no inventes una.

## 0:30–1:00 · Mejora local

Abre Pase en `http://localhost:3000`. Señala el dashboard, los eventos, el aforo y los estados de entradas. Abre una entrada y muestra su QR.

## 1:00–1:30 · Commit y push a la copia personal

En terminal, confirma que estás en el clon local y en la rama `examen`:

```powershell
git status --short
git branch --show-current
git add -A
git status --short
git commit -m "Implementa ingreso QR de un solo uso y CI/CD"
$commit = git rev-parse --short HEAD
Write-Host "Commit de la demostración: $commit"
git push origin examen
```

`origin` debe apuntar al repositorio personal público, no al repositorio del docente. Reutiliza el valor mostrado en `$commit` durante el resto del video.

## 1:30–2:10 · GitHub Actions

Abre Actions y selecciona el run de ese mismo SHA. Muestra instalación, pruebas, compilación y prueba SQL concurrente. Espera a que el resultado final esté disponible; no describas un run pendiente como aprobado.

## 2:10–2:40 · Despliegue

En Vercel, muestra la rama de producción `examen`, el check `CI / verify` y el deployment asociado al mismo SHA. Explica que se promovió tras pasar los checks. No muestres valores de entorno.

## 2:40–4:30 · Uso público y Supabase

Abre la URL pública observada. Crea un evento con nombre ficticio, emite una entrada, muestra el QR y registra el primer ingreso. Intenta el mismo código de nuevo y muestra el rechazo. Luego consulta el evento y la entrada relacionados en Supabase y muestra `checkedIn = true`.

## 4:30–5:00 · Cierre

Resume la regla de uso único, la relación entre tablas y qué parte de CI bloquea la promoción. Termina con la URL pública y el SHA de la demostración.
