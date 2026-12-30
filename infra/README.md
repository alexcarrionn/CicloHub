# Infraestructura de CicloHub en AWS

Terraform crea una red, un grupo de seguridad, una IP fija y una instancia EC2. En su primer arranque, `cloud-init` instala Docker, descarga este repositorio y genera las contraseñas. Después, el pipeline levanta con Systems Manager el `docker-compose.yml` del proyecto con las imágenes de GHCR, y lo actualiza con cada cambio en `main`. El porqué de cada decisión está en [`docs/pc/despliegue.md`](../docs/pc/despliegue.md).

| Carpeta | Qué crea | Cuándo se aplica |
|---|---|---|
| `infra/cuenta/` | El acceso de GitHub a AWS, los roles y el usuario del profesor | Una vez, a mano |
| `infra/` | La red y la instancia | Desde el workflow de despliegue |

## Preparar la cuenta (una vez)

Hace falta una cuenta de AWS con el plan gratis. Solo lo tienen las cuentas nuevas de quien no haya tenido otra antes. Al crearla, activa el MFA del usuario raíz y una alerta de presupuesto.

Con Terraform y la CLI de AWS (2.32 o posterior) instalados, desde la raíz del repositorio y en Git Bash:

```bash
aws login --region us-east-1                             # abre el navegador
eval "$(aws configure export-credentials --format env)"  # para que Terraform las use
sh scripts/preparar-cuenta-aws.sh                        # enseña el plan y pide confirmación
```

Al terminar, el script muestra la orden que guarda el número de cuenta en la variable `AWS_CUENTA` de GitHub. No hay que guardar ninguna clave.

### Usuarios

| Usuario | Para qué | Permisos | Quién lo crea |
|---|---|---|---|
| `ciclohub-equipo` | Que el equipo mire o arregle algo a mano | Administrador | A mano, en la consola |
| `ciclohub-profesor` | Que el profesor vea lo desplegado | Solo lectura | El script, sin contraseña |

El del equipo está fuera de Terraform para no perder el acceso pase lo que pase con la infraestructura. Se crea en **IAM > Usuarios > Crear usuario**, con acceso a la consola y la política `AdministratorAccess`. Después se activa el MFA: admite varios dispositivos, así que cada persona puede añadir el suyo.

Al del profesor se le da acceso en **IAM > Usuarios > ciclohub-profesor > Credenciales de seguridad > Habilitar el acceso a la consola**, marcando que haya que cambiar la contraseña en el primer acceso.

Las contraseñas se generan y se pasan por un canal privado. Nunca por el repositorio, Jira ni la memoria.

Se entra en `https://<número de cuenta>.signin.aws.amazon.com/console`. No crees claves de acceso para ninguno. Lo que gestiona Terraform no se cambia a mano, porque el siguiente `deploy` lo desharía.

## Desplegar y destruir

En **Actions > Despliegue en AWS > Run workflow**, sobre `main`:

- **deploy** crea la infraestructura o aplica sus cambios, e instala el último commit de `main`. Termina cuando responden los cuatro microservicios, y deja la dirección en el resumen.
- **destroy** la borra entera, con sus datos. Quedan el bucket del estado, los roles y los usuarios, que no cuestan casi nada.

Los créditos duran algo más de un mes con la instancia encendida, así que conviene destruirla cuando no se use.

### Qué se actualiza solo y qué no

| Cambio en `main` | Qué pasa |
|---|---|
| Código, Compose, `db/` o topics de Kafka | Se instala solo al terminar Release. Los datos se conservan |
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

Con la sesión de AWS iniciada como arriba:

```bash
CUENTA=$(aws sts get-caller-identity --query Account --output text)
terraform -chdir=infra init -backend-config="bucket=ciclohub-tfstate-$CUENTA"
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
terraform -chdir=infra/cuenta init -backend=false && terraform -chdir=infra/cuenta test
```
