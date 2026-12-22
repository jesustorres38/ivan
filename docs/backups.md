# Copias de seguridad

El plan Free de Supabase no permite descargar sus copias. Por eso [`.github/workflows/backup.yml`](../.github/workflows/backup.yml) hace una copia diaria de producción (F6-04, [#82](https://github.com/jesustorres38/ivan/issues/82)).

## Qué se guarda

Todos los días a las 03:23 UTC (y a mano desde Actions → **Backup** → _Run workflow_), con `supabase db dump`:

| Archivo | Contenido |
| --- | --- |
| `roles.sql` | Roles propios del proyecto (no hay ninguno: queda casi vacío) |
| `schema.sql` | Esquema completo, como referencia. Para restaurar se usan las migraciones |
| `data.sql` | Datos de `public` (perfiles, clientes, sesiones, notas, enlaces) y de `auth` (usuarios con sus contraseñas cifradas, identidades, sesiones). Sin `supabase_migrations.schema_migrations`, que rehace `db push` |

Se empaquetan en un `.tar.gz` **cifrado con [age](https://age-encryption.org/)** para una clave pública. GitHub solo tiene la clave pública (variable `BACKUP_AGE_RECIPIENT` del environment `production`): con ella se cifra, pero no se descifra. La copia se guarda **30 días** como _artifact_ de la ejecución, que en un repo privado solo ven quienes tienen acceso al repo.

El job falla, y GitHub avisa por email, si falta configuración, si no puede conectar o si al volcado le falta alguna tabla de la app.

GitHub desactiva los workflows programados de un repo sin actividad durante 60 días. Si pasa, Actions → **Backup** → _Enable workflow_.

## Configuración (una vez)

1. **Crear el par de claves** en tu ordenador. Con [age](https://github.com/FiloSottile/age#installation) instalado (`brew install age`):

   ```bash
   age-keygen -o ivanbcn-backup-key.txt
   ```

   O sin instalarlo, con Docker:

   ```bash
   docker run --rm -v "$PWD":/w -w /w alpine:3.22 sh -c 'apk add -q age && age-keygen -o ivanbcn-backup-key.txt'
   ```

   Muestra la clave pública (`age1…`). El archivo `ivanbcn-backup-key.txt` contiene la **privada**.

2. **Guardar la clave privada fuera del repo y de GitHub**: en un gestor de contraseñas (como nota segura o adjunto) y, si quieres, en un segundo sitio offline. **Sin ella, las copias no se pueden abrir.** Después, borra el archivo del ordenador.

3. **Guardar la clave pública** en GitHub → Settings → Environments → `production` → _Environment variables_ → `BACKUP_AGE_RECIPIENT` = `age1…`.

4. Lanzar Actions → **Backup** → _Run workflow_ y comprobar que la ejecución termina en verde con un artifact `ivanbcn-prod-….tar.gz.age`.

## Restaurar

### 1. Descargar y descifrar

Actions → **Backup** → la ejecución del día que quieras → _Artifacts_ → descargar. GitHub lo entrega dentro de un `.zip`:

```bash
unzip ivanbcn-prod-*.zip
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
2. Aplicar las migraciones: en su GitHub Environment, cambiar `SUPABASE_PROJECT_REF` (y la contraseña y el token si es otro proyecto) y lanzar Actions → **Migraciones** → `production`.
3. Cargar los datos con la cadena de conexión del proyecto (botón **Connect** → _Session pooler_):

   ```bash
   psql "postgresql://postgres.<ref>:<contraseña>@<host del pooler>:5432/postgres" \
     --single-transaction -v ON_ERROR_STOP=1 \
     -c "set session_replication_role = replica" -f data.sql
   ```

4. Revisar la configuración de Auth del proyecto ([`desarrollo.md`](desarrollo.md#configuración-de-supabase-auth)) y, si cambió el proyecto, las variables de Netlify.
