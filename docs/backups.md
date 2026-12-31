# Copias de seguridad

El plan Free de Supabase no permite descargar sus copias. Por eso el titular hace **una copia manual cada mes** de producción desde su ordenador ([ADR-008](adr/008-copia-manual-mensual.md)).

Hasta que el repo se hizo público, un workflow de GitHub Actions hacía esta misma copia cada noche (F6-04, [#82](https://github.com/jesustorres38/ivan/issues/82)). Se quitó porque en un repo público cualquiera puede descargar los artifacts de Actions. Se puede ver tal como era en el commit [`2624bd4`](https://github.com/jesustorres38/ivan/blob/2624bd4/.github/workflows/backup.yml).

## Qué se guarda

Con `supabase db dump`:

| Archivo | Contenido |
| --- | --- |
| `roles.sql` | Roles propios del proyecto (no hay ninguno: queda casi vacío) |
| `schema.sql` | Esquema completo, como referencia. Para restaurar se usan las migraciones |
| `data.sql` | Datos de `public` (perfiles, clientes, sesiones, notas, enlaces) y de `auth` (usuarios con sus contraseñas cifradas, identidades, sesiones). Sin `supabase_migrations.schema_migrations`, que rehace `db push` |

Se empaquetan en un `.tar.gz` **cifrado con [age](https://age-encryption.org/)**. Se guardan **las 3 últimas copias**, fuera de GitHub (por ejemplo, en una carpeta de tu nube personal o en un disco externo). Así lo promete la política de privacidad: los datos borrados desaparecen de las copias en un máximo de 3 meses. Si cambias cuántas guardas, cambia también ese texto (`Legal.privacy` en `messages/`).

## Configuración (una vez)

1. **Instalar age** (`brew install age`) y **crear el par de claves** si no lo tienes ya:

   ```bash
   age-keygen -o ivanbcn-backup-key.txt
   ```

   Muestra la clave pública (`age1…`). El archivo contiene la **privada**.

2. **Guardar la clave privada en un gestor de contraseñas** (como nota segura o adjunto) y borrar el archivo del ordenador. **Sin ella, las copias no se pueden abrir.** Apunta la clave pública junto a ella: es la que se usa para cifrar.

3. **Token de Supabase:** Account → Access Tokens, uno de solo lectura limitado a `ivanbcn-prod` (los permisos de [`desarrollo.md`](desarrollo.md#entornos)). Con caducidad corta: se puede generar uno nuevo cada mes.

## Hacer la copia (cada mes)

Desde la raíz del repo, con Docker abierto (la CLI ejecuta `pg_dump` en un contenedor). La contraseña de la base de datos y el Project ID están en tu gestor de contraseñas:

```bash
export SUPABASE_ACCESS_TOKEN=sbp_…        # el token de solo lectura
export SUPABASE_DB_PASSWORD='…'           # contraseña de la base de datos de producción
export AGE_RECIPIENT=age1…                # clave pública de age

pnpm supabase link --project-ref <Project ID de ivanbcn-prod>

out=$(mktemp -d)
dump() { pnpm -s exec supabase db dump --remote --password "$SUPABASE_DB_PASSWORD" "$@"; }
dump --role-only -f "$out/roles.sql"
dump -f "$out/schema.sql"
dump --data-only --use-copy -x supabase_migrations.schema_migrations -f "$out/data.sql"

# Una copia sin las tablas de la app no sirve
for t in profiles clients training_sessions notes invitations; do
  grep -q "^COPY \"public\".\"$t\"" "$out/data.sql" || echo "FALTA public.$t: la copia no vale"
done

name="ivanbcn-prod-$(date -u +%Y-%m-%d)"
tar -C "$out" -czf - roles.sql schema.sql data.sql | age -r "$AGE_RECIPIENT" -o "$name.tar.gz.age"
rm -rf "$out"                             # sin copias en claro
ls -lh "$name.tar.gz.age"
```

Después, mueve `ivanbcn-prod-AAAA-MM-DD.tar.gz.age` a donde guardes las copias y **borra la más antigua** si ya tienes 3. No lo dejes en la carpeta del repo: `.gitignore` no lo cubre.

Solo lee la base de datos: no aplica migraciones ni cambia nada en producción. `supabase link` guarda el proyecto enlazado en `supabase/.temp/`, que no se versiona.

## Restaurar

### 1. Descifrar

```bash
age -d -i ivanbcn-backup-key.txt ivanbcn-prod-*.tar.gz.age | tar -xz   # roles.sql, schema.sql, data.sql
```

Los archivos descifrados tienen datos personales: trabaja con ellos en local y bórralos al terminar.

### 2a. En local (para probar una copia)

Así se probó en la #82: se vacía la base local, quedando el esquema de las migraciones, y se cargan los datos. **Borra los datos locales**; `pnpm supabase db reset` vuelve a dejar el seed.

```bash
pnpm supabase db reset --no-seed
docker cp data.sql supabase_db_ivanbcn:/tmp/data.sql
docker exec supabase_db_ivanbcn psql -U postgres -d postgres --single-transaction -v ON_ERROR_STOP=1 \
  -c "set session_replication_role = replica" -f /tmp/data.sql
```

`session_replication_role = replica` desactiva los triggers y las claves foráneas mientras se cargan las tablas, porque `pg_dump` no las ordena por dependencias. Después se puede entrar con las cuentas de la copia.

### 2b. En un proyecto de Supabase (si se pierde producción)

1. Crear un proyecto nuevo (Fráncfort) o usar el que haya que recuperar, vacío.
2. Aplicar las migraciones: en el GitHub Environment `production`, cambiar `SUPABASE_PROJECT_REF` (y la contraseña y el token si es otro proyecto) y lanzar Actions → **Migraciones** → `production`.
3. Cargar los datos con la cadena de conexión del proyecto (botón **Connect** → _Session pooler_):

   ```bash
   psql "postgresql://postgres.<ref>:<contraseña>@<host del pooler>:5432/postgres" \
     --single-transaction -v ON_ERROR_STOP=1 \
     -c "set session_replication_role = replica" -f data.sql
   ```

4. Revisar la configuración de Auth del proyecto ([`desarrollo.md`](desarrollo.md#configuración-de-supabase-auth)) y, si cambió el proyecto, las variables de Netlify.
5. Al restaurar una copia, las cuentas borradas después de esa fecha vuelven a aparecer: hay que borrarlas otra vez ([`desarrollo.md`](desarrollo.md#privacidad-y-borrado-de-cuentas)).
