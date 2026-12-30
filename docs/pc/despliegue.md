# Pipeline de despliegue

En este documento se explica cómo se despliega CicloHub en AWS. Comparamos dos arquitecturas: la que hemos implementado, con todo en una instancia EC2, y la que usaríamos en producción, con servicios gestionados. La integración continua es un documento aparte.

## 1. Punto de partida

- Al fusionar en `main`, `release.yml` publica en GHCR una imagen por servicio con la etiqueta del commit.
- El sistema completo ya se levanta con Docker Compose: la pasarela, cuatro microservicios, tres procesos que publican los eventos del Outbox, PostgreSQL, MongoDB con tres nodos, KurrentDB, Redis y Kafka.
- Usamos una cuenta de AWS con el plan gratis: 100 $ en créditos al abrirla, un máximo de seis meses y solo algunos tipos de instancia. Descartamos el laboratorio de AWS Academy porque sus credenciales caducan con cada sesión y no deja crear roles de IAM.

## 2. Arquitectura implementada: una instancia EC2

```mermaid
flowchart LR
  U[Cliente] -->|HTTP 80| EIP[IP elástica]
  subgraph VPC[VPC, subred pública]
    subgraph EC2[EC2 m7i-flex.large con Docker Compose]
      G[Pasarela] --> M[4 microservicios]
      G --> R[(Redis)]
      M --> D[(PostgreSQL, MongoDB, KurrentDB)]
      M <--> K[Kafka]
    end
  end
  EIP --> G
  GH[GitHub Actions] -.->|orden de Systems Manager| EC2
  GHCR[GHCR] -.->|imágenes| EC2
```

Todo está en `infra/`. Las decisiones principales son:

| Decisión | Motivo |
|---|---|
| Reutilizar el `docker-compose.yml` de desarrollo | Se despliega lo mismo que probamos en local. `docker-compose.despliegue.yml` solo cambia dos cosas: usa las imágenes publicadas en vez de construirlas y sirve la pasarela en el puerto 80 |
| `cloud-init` para preparar la máquina | En el primer arranque instala Docker, descarga el repositorio y genera las contraseñas. No hace falta conectarse a la máquina |
| Systems Manager para instalar las versiones | El pipeline ordena a la instancia que pase a un commit concreto. La instancia no se reemplaza y los datos se conservan, aunque cambie el Compose. Y no hay que abrir ningún puerto |
| `m7i-flex.large` (8 GB) | En reposo, los contenedores ocupan unos 2 GB medidos en local. Queda margen para la carga, y es de los tipos que admite el plan gratis |
| Solo está abierto el puerto 80 | No hay SSH. Para entrar se usa Session Manager, que no necesita abrir puertos ni repartir claves |
| Las contraseñas se generan en la instancia | No pasan por GitHub ni quedan en el estado de Terraform |
| IMDSv2 con un solo salto | Un contenedor comprometido no puede pedir las credenciales de la instancia |

## 3. El pipeline

```mermaid
flowchart TB
  PR[PR que cambia infra/] --> V[Formato, validate y pruebas]
  V --> P[terraform plan]
  P --> C[Comentario en la PR]
  C --> RV[Revisión y fusión en main]
  RV --> REL[Release: imágenes en GHCR]
  REL -->|si hay instancia| S
  REL --> W{{Lanzamiento manual}}
  W -->|deploy| I[Comprobar que existen las imágenes]
  I --> A[plan y apply]
  A --> S[Systems Manager instala la versión]
  S --> M[Esperar a los microservicios]
  M --> H[Prueba de humo]
  W -->|destroy| X[terraform destroy]
```

| Workflow | Cuándo se ejecuta | Qué hace |
|---|---|---|
| `infra-plan.yml` | En las PR que cambian la infraestructura | Valida Terraform y publica el plan en un comentario, que se actualiza con cada commit. No aplica nada |
| `release.yml` | En cada cambio en `main` | Publica las imágenes y las instala en la instancia, si hay una en marcha |
| `despliegue.yml` | A mano, desde `main` | `deploy` crea o cambia la infraestructura e instala la versión. `destroy` la borra |

- **Hay dos caminos.** El código llega solo: al fusionar, se publican las imágenes y se instalan. La infraestructura se despliega a mano, porque puede reemplazar la instancia y gasta créditos.
- **El estado está en un bucket de S3** con versiones y bloqueo, porque cada ejecución de GitHub Actions empieza en una máquina vacía. Sin él, `destroy` no sabría qué borrar.
- **Un despliegue no es correcto hasta que responde la aplicación.** `terraform apply` acaba cuando existe la instancia, pero los contenedores tardan más. Por eso, en cada versión, se espera a `GET /salud/servicios` y se pasa la prueba de humo. Si falla, el workflow sale en rojo.
- **Para volver a una versión anterior** se revierte el cambio en `main`. El pipeline instala la versión resultante.
- **No hay claves de AWS en GitHub.** Cada ejecución se identifica con OIDC y recibe credenciales que caducan en una hora.
- **Hay un rol para cada cosa.** El de las PR solo puede leer. El que despliega solo se puede usar desde `main`, y no puede crear roles ni ampliar sus permisos. Los dos se crean aparte, en `infra/cuenta/`.
- **Las personas entran con usuarios de IAM:** uno de administración para el equipo y otro de solo lectura para el profesor. AWS recomienda IAM Identity Center, pero necesita AWS Organizations, que pasa la cuenta al plan de pago. El del equipo se crea fuera de Terraform, para no perder el acceso pase lo que pase con la infraestructura. Las contraseñas se ponen a mano para que no queden en el estado.

### Cómo se instala una versión

1. GitHub Actions busca la instancia y le envía una orden con Systems Manager.
2. La instancia pasa su copia del repositorio al commit que se despliega y descarga las imágenes de ese mismo commit (`sha-xxxxxxx`).
3. Docker Compose recrea solo los contenedores que han cambiado.
4. GitHub Actions comprueba desde fuera que la aplicación responde.

Lo hemos probado en local, en un Ubuntu como el de la instancia. La actualización tardó menos de un minuto, aplicó también un cambio en el Compose y conservó los datos. Con una versión que no existe, falla antes de parar nada.

También valoramos **Watchtower**, un contenedor que busca imágenes nuevas cada pocos minutos. Es más sencillo, pero no aplica los cambios del Compose, no comprueba que la versión funcione y necesita controlar Docker desde dentro de un contenedor. Además, el proyecto original está archivado.

**Límites.** Mientras se recrean los contenedores hay un corte de unos segundos. Si la versión nueva falla, el pipeline avisa, pero no vuelve solo a la anterior.

## 4. Propuesta con servicios gestionados

![Arquitectura con servicios gestionados de AWS](arquitectura-gestionada.png)

| Hoy, en Docker Compose | Servicio gestionado | Qué ganamos | Qué habría que resolver |
|---|---|---|---|
| Contenedores del backend | ECS con Fargate | Reinicio automático y escalado sin administrar servidores | Las migraciones se aplican al arrancar. Para escalar habría que pasarlas a una tarea previa |
| PostgreSQL | RDS | Copias de seguridad automáticas y parches | Mantener una base y un usuario por servicio |
| MongoDB | DocumentDB | Copias de seguridad automáticas y parches | Es compatible con la API de MongoDB, pero no es MongoDB. Antes habría que pasar las pruebas de incidencias. La alternativa es MongoDB Atlas |
| KurrentDB | No existe en AWS | — | Usar Kurrent Cloud, conectado a nuestra VPC, o mantenerlo nosotros en una EC2 |
| Redis | ElastiCache | Menos mantenimiento | Es solo una caché, así que perderla no es grave |
| Kafka | MSK | Brokers gestionados | Exige dos brokers como mínimo. Convendría replicar los topics en los dos |
| Fichero `.env` | Secrets Manager | Permisos por servicio y rotación | — |
| Puerto 80 | Balanceador con ACM | HTTPS y comprobación de salud | Un dominio, y configurar `trust proxy` en la pasarela (E3-196) |

El pipeline tendría la misma forma, con estos cambios:

1. Habría un entorno de pruebas y otro de producción, este con aprobación manual.
2. La orden de Systems Manager se cambiaría por una actualización del servicio de ECS, con la etiqueta del commit.
3. ECS arrancaría la versión nueva antes de parar la anterior. Si no pasa la comprobación de salud, volvería a la versión anterior.
4. Los datos estarían fuera de las máquinas que se reemplazan.

## 5. Comparación

| | EC2 con Docker Compose | Servicios gestionados |
|---|---|---|
| Coste aproximado | 76 $ al mes | 330 $ al mes |
| Puesta en marcha | Poco Terraform y el Compose que ya teníamos | Muchos más recursos, permisos y redes |
| Si falla algo | Si cae la máquina, se cae todo | Falla solo esa pieza, y ECS vuelve a arrancar los servicios caídos |
| Desplegar una versión | Unos segundos de corte | Sin corte |
| Datos | Se conservan al instalar versiones, pero se pierden al reemplazar la instancia. No hay copias | Están fuera de los servicios y con copias de seguridad automáticas, salvo KurrentDB |
| Escalado | Solo con una máquina más grande | Cada servicio por separado |
| Mantenimiento | Parches y versiones a nuestro cargo | Lo hace AWS en su mayor parte |
| Parecido con local | Casi igual | Hay diferencias, sobre todo en DocumentDB |
| Dependencia de AWS | Baja. Sirve cualquier máquina con Docker | Alta |
| Seguridad | HTTP sin cifrar y todo en la misma máquina | HTTPS, subredes privadas y permisos por servicio |

**Cálculo del coste.** Son precios bajo demanda de `us-east-1`, consultados el 30 de diciembre de 2026, con 730 horas al mes y sin contar el tráfico ni las peticiones.

- **EC2:** instancia `m7i-flex.large` (69,9 $), disco de 30 GB (2,4 $) e IP pública (3,6 $).
- **Gestionados, en el tamaño mínimo razonable:**

| Servicio | Configuración | $ al mes |
|---|---|---|
| Fargate | 8 tareas de 0,25 vCPU y 0,5 GB: 5 servicios y 3 procesos del Outbox | 72,1 |
| MSK | 2 brokers `kafka.t3.small`, 20 GB | 68,6 |
| DocumentDB | `db.t4g.medium`, 10 GB | 56,2 |
| NAT | Una pasarela con su IP | 36,5 |
| KurrentDB | EC2 `t3.medium`, 30 GB | 32,8 |
| RDS PostgreSQL | `db.t4g.small`, 20 GB | 25,7 |
| Balanceador | ALB con dos IP | 23,7 |
| ElastiCache | `cache.t4g.micro` | 11,7 |
| Secrets Manager | 7 secretos | 2,8 |

**Conclusión.** Para la entrega usamos EC2: los créditos dan para algo más de un mes, frente a unos nueve días con los servicios gestionados, los datos son de ejemplo y un corte no perjudica a nadie. Con usuarios reales no nos serviría, porque perder una máquina significa perder los alquileres. No haría falta cambiar todo a la vez. Empezaríamos por RDS, que protege los datos más importantes, y después pasaríamos los servicios a Fargate.

## 6. Tecnologías de la asignatura

| Tecnología | ¿Se usa? | Motivo |
|---|---|---|
| Docker y Docker Compose | Sí | Es como ya ejecutábamos el sistema |
| GitHub Actions y GHCR | Sí | Es donde está la integración continua |
| Terraform | Sí | Enseña los cambios antes de aplicarlos, y crea y borra todo con una orden |
| CloudFormation | No | Hace lo mismo que Terraform, pero solo en AWS. El plan de Terraform se lee mejor en una PR |
| Ansible | No | Sirve para configurar servidores que siguen vivos. Aquí basta con `cloud-init` para prepararla y Systems Manager para actualizarla, sin abrir SSH |
| Kubernetes y EKS | No | Es demasiado para cinco servicios y cuatro personas. Hay que pagar y mantener el clúster además de la aplicación. En la propuesta gestionada preferimos ECS |
| ECR | No | GHCR ya funciona y las imágenes son públicas. En la propuesta gestionada sí, para que ECS descargue las imágenes desde AWS |
| CloudWatch y SNS | Solo en la propuesta | La instancia envía las métricas básicas, pero no hemos configurado alarmas |

## 7. Limitaciones

- La pasarela se sirve por HTTP. Para tener HTTPS hace falta un dominio. No se deben usar contraseñas ni datos reales.
- No hay copias de seguridad.
- La aplicación de transportistas no se despliega, porque todavía no tiene imagen Docker.
- La cuenta se cierra a los seis meses o al gastar los créditos. Conviene destruir la infraestructura cuando no se use.

## 8. Bibliografía

- Terraform. *Backend S3*: <https://developer.hashicorp.com/terraform/language/backend/s3>
- cloud-init. *Documentación*: <https://cloudinit.readthedocs.io/>
- AWS. *Systems Manager Run Command*: <https://docs.aws.amazon.com/systems-manager/latest/userguide/run-command.html>
- GitHub. *OpenID Connect*: <https://docs.github.com/en/actions/reference/security/oidc>
- AWS. *Planes gratis y de pago*: <https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html>
- Docker. *Combinar ficheros de Compose*: <https://docs.docker.com/reference/compose-file/merge/>
- AWS. *Lista pública de tarifas*: <https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json>
- AWS. *Precios de EC2 bajo demanda*: <https://aws.amazon.com/ec2/pricing/on-demand/>
- AWS. *Precios de EBS* y *de VPC*: <https://aws.amazon.com/ebs/pricing/> y <https://aws.amazon.com/vpc/pricing/>
- Kurrent. *Conexión privada con AWS*: <https://docs.kurrent.io/cloud/getting-started/private-access/aws>
