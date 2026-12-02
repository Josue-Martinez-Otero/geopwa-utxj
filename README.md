# GeoPWA UTXJ

Aplicación React con Vite, Leaflet y geolocalización.

## Publicación

La aplicación se publica en GitHub Pages en:

https://josue-martinez-otero.github.io/geopwa-utxj/

Para publicarla sin GitHub Actions:

1. Ejecuta `npm run build:pages` para generar el sitio en `docs`.
2. En **Settings > Pages**, selecciona **Deploy from a branch**, la rama `main` y la carpeta `/docs`.
3. Sube los cambios, incluida la carpeta `docs`.

Después de cada cambio en la aplicación, vuelve a ejecutar `npm run build:pages` y sube los archivos generados en `docs`.