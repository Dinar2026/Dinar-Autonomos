# DINAR AUTÓNOMOS — v2.0.9

Calculadora orientativa del neto mensual y anual de autónomos en España. Proyecto estático preparado para GitHub Pages.

## v2.0.9 — activación manual independiente de Parámetros

- Corrige un error de ejecución: la interfaz calculaba el ahorro incremental usando `round()` sin haber definido esa función. Al marcar la reducción, se producía una excepción y la actualización dejaba el neto como pendiente.
- La fecha introducida en Parámetros se normaliza al formato `AAAA-MM-DD` antes de enviarla al motor fiscal. El campo usa el selector nativo de fecha para evitar problemas de escritura y formato.
- Se mantiene compatibilidad con fechas antiguas guardadas en formato `DD/MM/AAAA` o `AAAA-MM`.
- Se evita duplicar listeners de la casilla de activación manual.
- Se añaden pruebas de regresión para los errores de recálculo y fecha.

## Uso local

Requiere Node.js 18 o superior.

```bash
npm test
npm run check
npm start
```

Abre la dirección local indicada por el servidor.

## Publicación

El workflow `.github/workflows/deploy.yml` publica el contenido de `public/` en GitHub Pages al subir cambios a `main`. En Settings → Pages, Source debe estar configurado como GitHub Actions.

## Alcance

DINAR ofrece una estimación, no una liquidación oficial del IRPF, IVA o RETA. Las funciones y ejercicios no validados se identifican como pendientes. Los datos se guardan localmente en el navegador.

Versión de carpeta, ZIP, `package.json`, README y pie de aplicación: **2.0.9**.


## Corrección v2.0.9
- La casilla principal es la fuente directa de la confirmación manual enviada al motor IRPF.
- Los recálculos generales ya no revalidan Parámetros ni pueden anular la selección manual.
- Añadida prueba del motor para aplicar el 20% sin fecha ni datos de elegibilidad cuando el usuario confirma manualmente.
