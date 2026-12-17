# PortStatus

**¿Ya corre GTA VI en PC?** Web estática hecha con HTML, CSS y JavaScript puro que sigue los intentos de la comunidad por recompilar, emular o portar la build filtrada de Xbox Series a PC. Todo se puntúa en una sola escala, de 0 a 100 %.

PortStatus es una versión modernizada y renombrada, inspirada en el tracker comunitario PortWatch VI, con los mismos sistemas:

- **Inicio**: respuesta rápida (¿ya corre?), cronómetro desde la filtración, barra de progreso global, hito más lejano, media del top 3, testers y builds rankeadas.
- **La carrera**: ranking de builds con filtros por GPU, orden (progreso, estrellas, actividad), buscador y ficha detallada de cada build (cimientos, escalera, pistas de calidad, puntos fuertes y bloqueos).
- **Qué cambió**: feed de cambios recientes del tracker.
- **Watchlist**: proyectos tempranos en observación.
- **Mods**: catálogo completo con pick del día, búsqueda, categorías, orden por tendencia, me gusta, estrellas o actualización.
- **Noticias**: archivo con filtros por categoría y lector con fuentes.
- **PortStatus Lab**: builds del Lab, formulario de reporte de pruebas y nominación de builds.
- **Estimador de FPS**: calcula los FPS de una build en tu PC con las pruebas reales guardadas en `data/samples.json` (mediana ponderada por similitud de hardware, rango probable y precisión medida).
- **Toolkit** y **Metodología**: herramientas de la comunidad y explicación de la puntuación.

## Estructura

```
├── index.html               Inicio
├── lab.html                 PortStatus Lab
├── fps.html                 Estimador de FPS
├── mods.html                Catálogo de mods
├── news.html                Archivo de noticias
├── assets/
│   ├── css/style.css        Estilos
│   └── js/
│       ├── common.js        Utilidades (cabecera, pie, modal, formato)
│       ├── scoring.js       Modelo de puntuación (compartido)
│       ├── hardware.js      Tablas de GPU y CPU
│       ├── fps-estimate.js  Motor del estimador de FPS
│       ├── home.js, lab.js, fps.js, mods.js, news.js
├── data/
│   ├── tracker.json         Builds, noticias, cambios, watchlist, toolkit…
│   ├── mods.json            Catálogo de mods
│   └── samples.json         Muestras anónimas de pruebas para el estimador
├── scripts/refresh.mjs      Refresco de estrellas/forks/push con la API de GitHub
└── .github/workflows/
    ├── deploy.yml           Publica la web en GitHub Pages
    └── refresh.yml          Refresca los datos cada día y vuelve a publicar
```

## Publicar gratis en GitHub Pages (5 pasos)

1. Crea un repositorio nuevo en GitHub (público), por ejemplo `portstatus`. No marques "Add a README".
2. En tu PC, dentro de esta carpeta, ejecuta:
   ```bash
   git init -b main
   git add .
   git commit -m "PortStatus: sitio inicial"
   git remote add origin https://github.com/TU_USUARIO/portstatus.git
   git push -u origin main
   ```
   (Cambia `TU_USUARIO` y `portstatus` por los tuyos.)
3. En el repositorio, entra en **Settings → Pages** y en **Source** elige **GitHub Actions**.
4. Entra en **Settings → Actions → General** y comprueba que los workflows están permitidos.
5. Ve a **Actions → Deploy site** y espera a que termine (o haz un push a `main`). La web quedará en:
   `https://TU_USUARIO.github.io/portstatus/`

Desde ese momento, cada push a `main` vuelve a publicar la web sola. No necesitas servidor ni pagar nada.

> Si tu repositorio se llama `TU_USUARIO.github.io`, la web queda directamente en `https://TU_USUARIO.github.io/`.

## Refresco automático de datos

El workflow **Refresh data** se ejecuta cada día (06:17 UTC) y también a mano desde **Actions → Refresh data → Run workflow**. Usa `scripts/refresh.mjs`, consulta la API pública de GitHub con el token del propio workflow y actualiza estrellas, forks, issues y último push de builds, herramientas y mods. Si hay cambios, hace commit y vuelve a desplegar.

Para probarlo en local:

```bash
GITHUB_TOKEN=tu_token node scripts/refresh.mjs
```

Sin token funciona igual, pero con el límite de 60 peticiones por hora.

## Editar los datos a mano

Todo está en `data/`:

- `tracker.json`: `efforts[]` (builds), `news[]`, `changes[]`, `tools[]`, `candidates[]`, `flagged[]`, `dmca[]`, `exe` (cronómetro) y `site`.
- `mods.json`: `mods[]` (catálogo), `pick` (mod del día), `testers`.
- `samples.json`: muestras anónimas que usa el estimador de FPS.

La puntuación se calcula en el navegador con `assets/js/scoring.js`: los cimientos llenan 0–10 %, y la escalera marca 10 (exe corre), 20 (primer frame), 30 (menú), 40 (en el mundo), 50 (jugable) y 100 (completo). Las pistas de calidad (historia, renderizado, rendimiento, estabilidad) solo cuentan a partir de Jugable.

## Notas

- **Lab sin servidor**: los reportes y nominaciones del Lab se guardan en `localStorage` del navegador (modo demo). Para recibir reportes reales haría falta un backend.
- **Sin descargas**: el sitio no aloja ni enlaza archivos, claves ni ejecutables del juego.
- **Datos**: los datos iniciales son públicos y provienen del tracker comunitario PortWatch VI y su catálogo de mods.
- **Aviso**: sitio hecho por fans. No está afiliado ni respaldado por Rockstar Games, Take-Two ni Microsoft. Grand Theft Auto y sus marcas pertenecen a sus dueños.

## Vista previa local

Cualquier servidor estático sirve (hace falta por los módulos ES y `fetch`):

```bash
npx serve .
# o
python -m http.server 8080
```

Luego abre `http://localhost:8080/`.
