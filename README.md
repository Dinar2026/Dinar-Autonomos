# DINAR AUTÓNOMOS — v2.0.7

Calculadora local para estimar cuánto dinero queda disponible a un trabajador autónomo en España, después de gastos de actividad, cotización RETA e IRPF incremental estimado.

**No es un simulador del Modelo 100 ni pretende reproducir una declaración de la Renta.** El objetivo es ofrecer una previsión orientativa de neto mensual y anual.

## v2.0.7 — corrección de persistencia de la activación manual

- Se corrige el arranque de la aplicación: ya no se sobrescribe el modo manual restaurado desde el almacenamiento local.
- Si la casilla de Calculadora estaba marcada y una versión anterior no guardó correctamente el modo, se interpreta como una elección manual explícita y se limpian los datos de inicio antiguos que podían bloquearla.
- La casilla de Parámetros se sincroniza como indicador; la confirmación manual no depende de la fecha ni de los campos opcionales.
- Se añade una prueba de regresión para impedir que el estado manual se reinicie al cargar la aplicación.
- Se conserva el campo de fecha de inicio con máscara `DD/MM/AAAA`, barras automáticas y validación de calendario.
- Versión de carpeta, ZIP, package.json, README y pie de la aplicación: 2.0.7.

## Cambios de v1.5.0

- El cálculo del IRPF incremental se centraliza en una función que compara la cuota estimada con actividad y sin actividad, manteniendo las otras rentas, la base del ahorro y los mínimos introducidos.
- Las retenciones y pagos fraccionados no alteran el coste fiscal incremental; solo afectan al saldo provisional de la cuota.
- Se incorporan las 15 escalas autonómicas de régimen común para el ejercicio 2026: Cataluña, Galicia, Andalucía, Asturias, Cantabria, La Rioja, Murcia, Comunitat Valenciana, Aragón, Castilla-La Mancha, Canarias, Extremadura, Illes Balears, Madrid y Castilla y León.
- Las escalas de Valencia y Extremadura se actualizan con sus respectivas leyes autonómicas posteriores al resumen de Hacienda de abril de 2026.
- Se incorporan los mínimos básicos autonómicos del contribuyente cuando difieren del mínimo estatal. El usuario puede ajustar el total para incluir edad, descendientes, ascendientes y discapacidad.
- Canarias utiliza su escala autonómica de IRPF 2026; el IGIC y sus particularidades indirectas siguen fuera del cálculo.
- Los campos de otras rentas ahora aclaran que deben introducirse rendimientos netos reducidos y bases del ahorro, no ingresos brutos ni importes netos bancarios.
- Se añade un campo para otras reducciones de la base general, introducidas manualmente y sin validación automática de requisitos o límites.
- País Vasco y Navarra mantienen motores forales pendientes; Ceuta y Melilla también requieren tratamiento específico.
- 2027 continúa pendiente de validación y no reutiliza automáticamente las escalas de 2026.

## Cambios de v1.4.0

- Guardado automático local de los campos básicos, perfil, parámetros, ingresos, gastos, activos y operaciones de IVA.
- Recuperación de los datos al volver a abrir o actualizar la aplicación.
- Opción para borrar todos los datos guardados en el navegador y volver a los valores iniciales.
- No se envían los datos a un servidor ni se requiere cuenta. El guardado depende de que el navegador permita almacenamiento local y de que el usuario no borre sus datos del navegador.
- Avisos en la calculadora sobre las hipótesis de deducibilidad del modo rápido y el tratamiento de gastos no confirmados en el modo detallado.
- Corrección de la conexión RETA: la estimación del tramo utiliza el rendimiento fiscal derivado de gastos confirmados, no todos los pagos de caja registrados.
- Se aclara que el IRPF descontado es el incremento atribuible a la actividad, no el IRPF total de la declaración.

## Cambios de v1.3.0

- El resultado incluye una tabla de desglose con columnas de importe anual y media mensual.
- Se muestran ingresos, gastos desembolsados, cuota RETA, resultado antes de IRPF, IRPF incremental y neto disponible.
- Gastos, RETA e IRPF aparecen con signo negativo para que la operación se lea como una cuenta sencilla.
- La cifra mensual es siempre la media anual dividida entre 12; no representa necesariamente el dinero que entra o sale en cada mes concreto.

## Interfaz

La aplicación sigue el patrón de navegación de la aplicación DINAR original, manteniendo ambos proyectos independientes:

- **Calculadora:** pantalla simple con ingresos, gastos, cuota de autónomos y periodicidad. El resultado anual y la media mensual aparecen destacados.
- **Parámetros:** perfil fiscal y territorial, configuración RETA, hipótesis fiscales, desglose detallado de ingresos y gastos, amortizaciones, IVA y ajustes para afinar la estimación.
- Los datos de ambos niveles permanecen en la página al cambiar de pestaña o de nivel de detalle y se guardan localmente en el navegador.
- El modo detallado sustituye los totales del modo básico como fuente del cálculo; la pantalla Calculadora indica cuándo el resultado procede del desglose de Parámetros.

## Qué estima

- Ingresos y gastos desembolsados de la actividad.
- Cuotas RETA, separadas de los gastos generales.
- Rendimiento fiscal aproximado a partir de los gastos marcados o estimados como deducibles.
- IRPF incremental atribuible a la actividad, comparando una estimación con actividad frente a otra sin actividad y manteniendo las otras rentas introducidas.
- Dinero disponible anual y promedio mensual (neto anual dividido entre 12).
- Desglose comparativo anual / media mensual: ingresos, gastos desembolsados, RETA, resultado antes de IRPF, IRPF incremental y neto disponible.
- IVA en un libro aritmético separado; el IVA no se suma al ingreso ni se resta como gasto recuperable en el neto.

Las retenciones y pagos fraccionados son anticipos fiscales: no se vuelven a restar del dinero disponible después de estimar el IRPF anual. Las amortizaciones reducen el rendimiento fiscal, pero no se tratan como una salida de caja del año.

## Parámetros fiscales

- Parámetros por ejercicio separados en `public/data/fiscal-years/`.
- Estimación RETA 2026 con tramos, bases, tipos y regularización aproximada. El tramo se estima a partir del rendimiento fiscal calculado y las cuotas RETA abonadas.
- IRPF parcial 2026: escala general estatal, escalas autonómicas de las 15 CCAA de régimen común, escala del ahorro, mínimos agregados por ámbito, reducción por inicio de actividad y comparación incremental con/sin actividad.
- Gastos de difícil justificación 2026 según el estado incorporado en el motor.
- Reglas asistidas para suministros de vivienda, manutención, seguro de enfermedad y vehículos.
- Amortización lineal ordinaria según tablas incluidas, con prorrateo y porcentaje de afectación.

## Límites importantes

- El IRPF es parcial y orientativo; no calcula una declaración Modelo 100 ni todas las circunstancias personales, familiares, reducciones o deducciones.
- Las escalas autonómicas 2026 están incorporadas para las 15 CCAA de régimen común. No se calcula la tributación foral de País Vasco/Navarra ni el régimen especial de Ceuta/Melilla. En Canarias se estima IRPF, pero no IGIC.
- Algunos perfiles y regímenes especiales devuelven estado pendiente.
- La deducibilidad de los gastos no se determina automáticamente en todos los casos; la clasificación del usuario no sustituye la comprobación documental y normativa.
- El motor RETA no sustituye Importass ni la regularización oficial de TGSS; no cubre todas las bonificaciones y situaciones especiales.
- El IVA es un libro aritmético y no una liquidación del modelo 303.
- Si faltan datos o parámetros validados, el neto después de IRPF puede mostrarse como pendiente. No se inventa una cifra para rellenar el resultado.

## Fuentes oficiales de parámetros 2026

- Ministerio de Hacienda, *Tributación Autonómica. Medidas 2026*, Capítulo I, actualizado a 23/09/2026, resumen de escalas y mínimos: https://www.hacienda.gob.es/SGFAL/FinanciacionTerritorial/Autonomica/Capitulo-I-Tributacion-Autonomica-2026.pdf
- Ministerio de Hacienda, *Tributación Autonómica. Medidas 2026*, Capítulo IV, detalle por comunidad: https://www.hacienda.gob.es/SGFAL/FinanciacionTerritorial/Autonomica/Capitulo-IV-Tributacion-Autonomica-2026.pdf
- Comunitat Valenciana: Ley 5/2026, de 31 de julio, artículo 18, con efectos desde 01/01/2026: https://www.boe.es/eli/es-vc/l/2026/07/31/5
- Extremadura: Ley 2/2026, de 3 de agosto, disposición final segunda: https://www.boe.es/eli/es-ex/l/2026/08/03/2
- Ley 35/2006, del IRPF: https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764

## Ejecutar localmente

Requiere Node.js 18 o superior para servidor y tests.

```bash
npm test
npm run check
npm start
```

Abrir `http://localhost:4173`.

## Estructura

```text
public/
  engines/             # Motores financieros y fiscales
  data/fiscal-years/   # Parámetros por ejercicio
  app.js
  index.html
  styles.css
src/
  server.js
tests/                 # Tests unitarios, persistencia local y estructura UI
```

## Publicación

Preparado para GitHub Pages mediante el workflow incluido. No se publica automáticamente desde este ZIP.


## v1.6.0 — aclaración de gastos y RETA

- Los gastos de difícil justificación de 2026 en estimación directa simplificada se calculan automáticamente desde los parámetros fiscales del ejercicio (10 %, máximo 3.000 €); el usuario no los introduce como gasto real ni puede desactivar accidentalmente el ajuste desde la interfaz.
- La cuantía calculada se muestra por separado en la calculadora y en el modo detallado como ajuste fiscal, no como salida de caja.
- La interfaz aclara que los gastos ordinarios del negocio no incluyen la cuota RETA: la cuota se introduce en su campo específico y se trata como gasto deducible separado.
- La validación evita duplicar cuotas RETA si todavía existen registros heredados en el catálogo de gastos.


## v1.7.0 — acceso directo a la reducción por inicio de actividad

- La pestaña Calculadora incorpora la casilla «Aplicar deducción del 20% sobre beneficios por inicio de actividad (2 primeros años)».
- La casilla controla el mismo parámetro del motor IRPF; no duplica el cálculo ni crea una segunda reducción.
- Los datos necesarios para comprobar los requisitos legales (fecha de inicio, primer ejercicio positivo, actividad previa y antiguo empleador) permanecen en Parámetros.
- El estado de la casilla se guarda y restaura con el resto de datos locales del navegador.
- La aplicación solo aplica la reducción cuando los requisitos introducidos permiten calcularla; marcar la casilla no acredita por sí mismo la elegibilidad.

## v1.8.0

- Corregida y aclarada la interacción de la reducción por inicio de actividad del 20%.
- La calculadora muestra si la casilla está desactivada, activada pero pendiente de requisitos o efectivamente aplicada.
- Cuando se aplica, muestra el importe de reducción del rendimiento y el ahorro estimado de IRPF anual y mensual.
- Se explica expresamente que la reducción no incrementa el neto un 20%: reduce la base/rendimiento sujeto a IRPF y el neto mejora por el impuesto ahorrado.
- Añadidas pruebas de motor y de interfaz para comprobar el efecto en el IRPF incremental.


## v1.9.0 — Opciones sin cálculo

En Parámetros, las opciones cuyo tratamiento fiscal todavía no está implementado permanecen visibles pero deshabilitadas. Esto evita que el usuario seleccione perfiles, actividades, territorios o regímenes que producirían una estimación parcial o engañosa.

- Perfil calculado: autónomo individual.
- Actividades disponibles en el motor general: profesional y empresarial.
- Territorios con escala IRPF: territorio común y Canarias.
- Regímenes IRPF disponibles: estimación directa simplificada y normal.
- El selector de régimen de IVA queda deshabilitado e informativo: el libro de operaciones realiza cálculos aritméticos independientes y todavía no aplica reglas por régimen.
- Ejercicio 2027 permanece visible pero deshabilitado hasta validar sus parámetros.

Las categorías de ingresos y gastos del desglose siguen seleccionables porque sí alimentan el cálculo de importes cuando se marcan y validan conforme a las reglas de la aplicación.

## v2.0.0 — sincronización de reducción por inicio de actividad

- La casilla de Calculadora y el selector de Parámetros están sincronizados.
- Activar manualmente en Calculadora activa el selector de Parámetros y limpia fecha, año de primer rendimiento positivo y respuestas anteriores para evitar contradicciones.
- En ese caso se interpreta como confirmación manual del usuario de que cumple los requisitos; el motor aplica el 20% sobre el rendimiento positivo, con base máxima de 100.000 €, y muestra un aviso para verificar los requisitos legales.
- Introducir datos de inicio en Parámetros activa ambas casillas y utiliza la comprobación de elegibilidad con los datos aportados.
- Desactivar cualquiera de los selectores desactiva la reducción en ambos lugares.
- Si faltan datos en la vía de comprobación, no se aplica automáticamente.


## v2.0.1 — corrección definitiva de activación de reducción por inicio

- La casilla de Calculadora es la vía de activación manual: al marcarla, el motor aplica la reducción sin exigir que se rellenen los datos opcionales de Parámetros. Se interpreta como declaración del usuario de que cumple los requisitos legales y se mantiene el aviso de comprobación.
- La activación manual ya no depende de que el checkbox de Parámetros esté marcado; se elimina la doble condición que provocaba el estado «No solicitada».
- La vía de Parámetros es independiente: solo activa ambas casillas cuando fecha de inicio, año del primer rendimiento positivo, actividad previa y antiguo empleador permiten superar las comprobaciones del motor.
- El checkbox de Parámetros pasa a ser informativo y se actualiza automáticamente; no constituye una tercera vía de activación manual.
- Al marcar la casilla principal se limpian los datos de inicio anteriores para evitar contradicciones.
- Versión de carpeta, ZIP, package.json, README y pie de la aplicación: 2.0.1.


## v2.0.5 — activación persistente y fecha de inicio simplificada

- La casilla principal de inicio de actividad es la fuente de verdad para la vía de confirmación manual. Si se restaura marcada desde el almacenamiento local y no hay datos de inicio en Parámetros, la confirmación manual se reconstruye automáticamente; no depende de un campo oculto que pudiera perderse al recargar.
- La vía de Parámetros sigue requiriendo que se completen los datos de elegibilidad.
- La fecha de inicio solicita solo mes y año (`input type=month`); el motor valida el formato `AAAA-MM`.
- Versión de carpeta, ZIP, package.json, README y pie de la aplicación: 2.0.5.


## v2.0.5
- Selector explícito de mes y año para el inicio de actividad.
- Recalculo de elegibilidad de la reducción por inicio en cada actualización, además de los eventos de los campos.
- Mensaje de elegibilidad visible aunque la reducción no se pueda aplicar.


## v2.0.5 — corrección definitiva de activación manual de inicio de actividad

- La casilla de Calculadora activa la reducción manualmente sin requerir datos de Parámetros.
- Al activarla se limpian también los selectores visibles de mes y año, evitando que el siguiente render reconstruya una fecha y anule la confirmación manual.
- El motor recibe la confirmación manual desde el estado explícito, no deduciéndola de que los campos estén vacíos.
- La vía de Parámetros sigue siendo opcional y realiza su propia comprobación de requisitos.
