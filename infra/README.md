# Infraestructura de CicloHub en AWS

Terraform crea una red, un grupo de seguridad, una IP fija y una instancia EC2. En su primer arranque, `cloud-init` instala Docker, descarga este repositorio y genera las contraseñas. Después, el pipeline levanta con Systems Manager el `docker-compose.yml` del proyecto con las imágenes de GHCR, y lo actualiza con cada cambio en `main`. El porqué de cada decisión está en [`docs/pc/despliegue.md`](../docs/pc/despliegue.md).

## Antes de empezar: el laboratorio

Se despliega en el laboratorio de AWS Academy de una persona del equipo. Sus credenciales caducan con la sesión, así que **hay que hacer esto cada vez que se inicia**:

1. En el laboratorio, **Start Lab** y esperar a que el círculo esté en verde.
2. En **AWS Details > AWS CLI > Show**, copiar el bloque y pegarlo en `~/.aws/credentials`.
3. Desde la raíz del repositorio y en Git Bash, con la CLI de AWS y la de GitHub (`gh`) instaladas:

```bash
sh scripts/subir-credenciales-aws.sh
```

El script comprueba que valen y las guarda como secretos del repositorio en GitHub. No se copian en ningún otro sitio.

Hay que usar siempre el mismo laboratorio. Cada uno es una cuenta distinta, con su propio estado de Terraform: desde otro, `destroy` no encontraría lo desplegado.

Al terminar la sesión, AWS para la instancia, y al iniciar la siguiente la arranca. Los contenedores se levantan solos y los datos se conservan. **No uses Reset**, que borra la cuenta entera.

## Desplegar y destruir

En **Actions > Despliegue en AWS > Run workflow**, sobre `main`:

- **deploy** crea la infraestructura o aplica sus cambios, e instala el último commit de `main`. Termina cuando responden los cuatro microservicios, y deja la dirección en el resumen.
- **destroy** la borra entera, con sus datos. Queda el bucket del estado, que no cuesta casi nada.

La instancia gasta presupuesto del laboratorio mientras está encendida, así que conviene destruirla cuando no se use.

### Qué se actualiza solo y qué no

| Cambio en `main` | Qué pasa |
|---|---|
| Código, Compose, `db/` o topics de Kafka | Se instala solo al terminar Release, si el laboratorio está abierto. Los datos se conservan |
| `infra/` | Hay que lanzar `deploy`. El plan de la PR dice si la instancia se reemplaza (`must be replaced`). **Si se reemplaza, se pierden los datos** |

Una excepción: `db/postgres/` solo se ejecuta con la base vacía. Si ahí se añade una base de datos, hay que crearla a mano o volver a crear la instancia.

## Entrar en la instancia

No hay SSH. Se entra desde la consola de AWS, en **EC2 > Conectar > Session Manager**. Las contraseñas se generan en la instancia y solo están allí:

```bash
sudo grep -E 'ADMIN|EJEMPLO' /opt/ciclohub/.env     # cuentas para probar
sudo tail -n 50 /var/log/cloud-init-output.log      # si algo no arranca
cd /opt/ciclohub && sudo docker compose ps
sudo grep IMAGEN .env                               # qué versión hay
```

## Desde tu ordenador

Con el laboratorio iniciado y las credenciales pegadas como arriba:

```bash
sh scripts/preparar-estado.sh
terraform -chdir=infra plan
```

Para probar una rama antes de fusionarla, súbela, aplica su infraestructura con `terraform -chdir=infra apply` e instala su commit con las imágenes de `main`, porque las ramas no publican las suyas:

```bash
sh scripts/desplegar-version.sh "$(git rev-parse HEAD)" latest
```

Las comprobaciones que no necesitan AWS:

```bash
terraform -chdir=infra fmt -check -recursive
terraform -chdir=infra init -backend=false && terraform -chdir=infra test
```
