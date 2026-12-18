# Despliegue en Hetzner Cloud con Caddy y dominio propio

Esta guía despliega **Calibre Web Studio** + **`calibre-server`** (en un único contenedor Docker) detrás de **Caddy** con HTTPS automático (Let's Encrypt) y autenticación por contraseña (`basic_auth`).

---

## 1. Crear el servidor en Hetzner Cloud

1. Entra en [Hetzner Cloud Console](https://console.hetzner.cloud/) y crea un proyecto.
2. Pulsa **Add Server**:
   - **Location:** Nuremberg / Falkenstein (Alemania) o Helsinki (Finlandia).
   - **Image:** Ubuntu 24.04.
   - **Type:** Shared vCPU (x86) → **CX23** (2 vCPU, 4 GB RAM, 40 GB NVMe).
   - **Networking:** deja **Public IPv4** e **IPv6** activados.
   - **SSH keys:** añade tu clave pública SSH (`~/.ssh/id_ed25519.pub`).
   - **Firewalls:** crea un firewall llamado `calibre-web` con solo 3 reglas entrantes (*Inbound*):
     - `TCP 22` (SSH — idealmente restringido a tu IP, o abierto con autenticación solo por clave SSH)
     - `TCP 80` (HTTP — necesario para emitir/renovar certificados Let's Encrypt y redirigir a HTTPS)
     - `TCP 443` y `UDP 443` (HTTPS + HTTP/3)
3. Crea el servidor y anota su **IPv4 pública** (y su IPv6 si quieres usarla también).

---

## 2. Configurar el DNS de tu dominio

En caso de que ya uses tu dominio raíz para otros servicios (como correo electrónico u otra web), **no toques** tus registros `MX`, `TXT` ni `CNAME` existentes.

Simplemente añade un **subdominio** nuevo en tu proveedor de DNS (Cloudflare, Namecheap, Porkbun, OVH, etc.):

| Tipo | Nombre / Host | Valor | TTL |
| :--- | :--- | :--- | :--- |
| `A` | `libros` *(o `calibre`)* | `<IPv4_DE_TU_VPS_HETZNER>` | Auto / 300 |
| `AAAA` *(opcional)* | `libros` | `<IPv6_DE_TU_VPS_HETZNER>` | Auto / 300 |

> Si tu DNS está en Cloudflare, deja el icono de la nube en **DNS only (gris)** para que Caddy gestione directamente el certificado HTTPS de Let's Encrypt y no te aplique el límite de subida de 100 MB de Cloudflare.

---

## 3. Instalar Docker en el VPS

Conéctate por SSH al servidor:

```bash
ssh root@<IPv4_DE_TU_VPS>
```

Instala Docker y el plugin de Compose:

```bash
apt-get update && apt-get upgrade -y
curl -fsSL https://get.docker.com | sh
docker --version
docker compose version
```

---

## 4. Clonar el proyecto y configurar `.env`

```bash
mkdir -p /opt/calibre-web
cd /opt/calibre-web
git clone <URL_DE_TU_REPO> .
cp .env.example .env
```

Genera el hash bcrypt para tu contraseña de acceso en Caddy:

```bash
docker run --rm caddy:2-alpine caddy hash-password --plaintext "TU_CONTRASENA_MUY_SEGURA"
```

Edita `.env` (`nano .env`) y rellena tus valores:

```env
DOMAIN=libros.tudominio.com
BASIC_AUTH_USER=tu_usuario
BASIC_AUTH_HASH='$2a$14$PEGAR_AQUI_EL_HASH_COMPLETO'
CALIBRE_LIBRARIES=/libraries/Biblioteca
CALIBRE_ENABLE_LOCAL_WRITE=true
ALLOW_SYSTEM_MUTATIONS=false
```

> **Importante:** conserva las comillas simples `'...'` alrededor de `BASIC_AUTH_HASH` para que Docker Compose no interprete los símbolos `$` del hash bcrypt.

---

## 5. Subir tu biblioteca local de Calibre (opcional)

Si ya tienes una biblioteca en Windows (la carpeta que contiene `metadata.db` y las carpetas de autores), súbela al servidor antes de arrancar:

1. En el servidor crea el directorio destino:
   ```bash
   mkdir -p /opt/calibre-web/libraries/Biblioteca
   ```
2. Desde **PowerShell en tu PC Windows** (con Calibre cerrado para evitar copiar `metadata.db` a mitad de escritura):
   ```powershell
   scp -r "C:\Ruta\A\Tu\Biblioteca de calibre\*" root@<IPv4_DE_TU_VPS>:/opt/calibre-web/libraries/Biblioteca/
   ```
   *(Si tienes muchos GB y quieres poder reanudar transferencias, usa WinSCP o `rclone` por SFTP).*

> Si prefieres empezar con una biblioteca vacía y subir libros desde la web, no hace falta subir nada: `docker-entrypoint.sh` crea automáticamente un `metadata.db` vacío en el primer arranque.

---

## 6. Arrancar Calibre Web Studio + Caddy

En el servidor (`/opt/calibre-web`):

```bash
docker compose up -d --build
```

*(La primera construcción tarda unos 2–3 minutos porque descarga e instala el binario oficial de Calibre para Linux).*

Comprueba los logs:

```bash
docker compose logs -f
```

Deberías ver:
- `[gateway] Escuchando en http://0.0.0.0:4173`
- `[gateway] Calibre (managed) -> CONECTADO`
- Caddy obteniendo el certificado TLS para `https://libros.tudominio.com`.

Abre `https://libros.tudominio.com` en tu navegador, introduce el usuario/contraseña de Caddy y ya tendrás acceso completo (catálogo, lector embebido, subida, edición y conversión de formatos).

---

## 7. Mantenimiento y backups

### Actualizar la aplicación
```bash
cd /opt/calibre-web
git pull
docker compose up -d --build
```

### Backup seguro de `metadata.db` y libros
Para no copiar `metadata.db` mientras SQLite escribe, haz primero un volcado consistente con `sqlite3` dentro del contenedor y después respalda la carpeta (por ejemplo a S3 o a un Hetzner Storage Box):

```bash
docker exec calibre-web-studio sqlite3 /libraries/Biblioteca/metadata.db ".backup '/libraries/Biblioteca/metadata.db.bak'"
```

También puedes activar los **Backups automáticos de Hetzner** (+20% sobre el precio del VPS, ~1,20 €/mes) para tener snapshots completos diarios del servidor sin configurar nada extra.
