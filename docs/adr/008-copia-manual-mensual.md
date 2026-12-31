# ADR-008: Copia manual mensual en vez de backup en Actions

- **Estado:** Aceptada. Cambia lo decidido en F6-04 ([#82](https://github.com/jesustorres38/ivan/issues/82))
- **Fecha:** 2026-12-31

## Contexto

El plan Free de Supabase no permite descargar sus copias. En F6-04 se añadió un workflow de GitHub Actions (`backup.yml`) que cada noche hacía `supabase db dump` de producción, lo cifraba con [age](https://age-encryption.org/) y lo guardaba 30 días como _artifact_ de la ejecución. Se puede ver tal como era en el commit [`2624bd4`](https://github.com/jesustorres38/ivan/blob/2624bd4/.github/workflows/backup.yml).

El repo se hace público para el portafolio. En un repo público, **cualquiera con cuenta de GitHub puede descargar los artifacts** de Actions. La copia iba cifrada, pero seguiría siendo un archivo con datos personales de usuarios reales a disposición de cualquiera durante 30 días. Además, el workflow necesitaba los secretos de producción en un repo al que llegan PRs de desconocidos.

## Decisión

- Se borra `backup.yml` y la variable `BACKUP_AGE_RECIPIENT`.
- El titular hace **una copia manual cada mes** desde su ordenador, con los mismos comandos que usaba el workflow, y la cifra con la misma clave de age ([`docs/backups.md`](../backups.md)).
- Se guardan **las 3 últimas copias**, fuera de GitHub. La política de privacidad se actualiza: no hay copias en GitHub y los datos borrados desaparecen de las copias en un máximo de 3 meses.

## Alternativas consideradas

- **Mantener el workflow en el repo público:** la copia es descargable por cualquiera, aunque esté cifrada. Descartada.
- **Mover el workflow a un repo privado aparte:** mantiene la copia diaria, pero duplica secretos y configuración en un segundo repo. Se puede retomar si los datos crecen.
- **Subir la copia a un almacenamiento privado (S3, R2…) desde Actions:** obliga a otro servicio y a más secretos, con un coste que no compensa con el volumen actual.

## Consecuencias

- **A favor:** ningún dato de producción pasa por GitHub; el repo público no guarda nada descargable con datos personales.
- **En contra / lo que se sacrifica:**
  - En el peor caso, se pierde hasta un mes de datos.
  - Depende de acordarse: conviene una alarma mensual en el calendario.
  - Sin aviso automático si la copia falla: hay que comprobar que `data.sql` tiene las tablas de la app (lo explica `backups.md`).
- **Cuándo revisarla:** si entran más entrenadores o el uso es diario, volver a una copia automática en un repo privado o en un almacenamiento privado.
