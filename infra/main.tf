# ---- Red: una VPC con una subred pública ----

data "aws_availability_zones" "disponibles" {
  state = "available"
}

# Las zonas donde se ofrece este tipo de instancia: en us-east-1 no son todas.
data "aws_ec2_instance_type_offerings" "zonas" {
  location_type = "availability-zone"

  filter {
    name   = "instance-type"
    values = [var.tipo_instancia]
  }

  filter {
    name   = "location"
    values = data.aws_availability_zones.disponibles.names
  }
}

resource "aws_vpc" "ciclohub" {
  cidr_block           = "10.16.0.0/16"
  enable_dns_hostnames = true
  tags                 = { Name = "ciclohub" }
}

resource "aws_subnet" "publica" {
  vpc_id            = aws_vpc.ciclohub.id
  cidr_block        = "10.16.10.0/24"
  availability_zone = sort(data.aws_ec2_instance_type_offerings.zonas.locations)[0]
  # Hace falta IP desde el arranque: la elástica se asocia después, y
  # cloud-init ya está descargando Docker y las imágenes.
  map_public_ip_on_launch = true
  tags                    = { Name = "ciclohub-publica" }
}

resource "aws_internet_gateway" "ciclohub" {
  vpc_id = aws_vpc.ciclohub.id
  tags   = { Name = "ciclohub" }
}

resource "aws_route_table" "publica" {
  vpc_id = aws_vpc.ciclohub.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.ciclohub.id
  }

  tags = { Name = "ciclohub-publica" }
}

resource "aws_route_table_association" "publica" {
  subnet_id      = aws_subnet.publica.id
  route_table_id = aws_route_table.publica.id
}

# Solo se abre la pasarela. No hay SSH: para entrar se usa Session Manager.
resource "aws_security_group" "pasarela" {
  name        = "ciclohub-pasarela"
  description = "HTTP hacia la pasarela de CicloHub"
  vpc_id      = aws_vpc.ciclohub.id
}

resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.pasarela.id
  description       = "Pasarela"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = var.origen_permitido
}

resource "aws_vpc_security_group_egress_rule" "salida" {
  security_group_id = aws_security_group.pasarela.id
  description       = "Paquetes, repositorio, imagenes y Session Manager"
  ip_protocol       = "-1"
  cidr_ipv4         = "0.0.0.0/0"
}

# ---- Instancia: Docker Compose con todo el sistema ----

# Ubuntu trae Docker y Compose en sus repositorios, y el agente de Session
# Manager instalado.
data "aws_ssm_parameter" "ubuntu" {
  name = "/aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id"
}

resource "aws_instance" "ciclohub" {
  ami                    = data.aws_ssm_parameter.ubuntu.insecure_value
  instance_type          = var.tipo_instancia
  subnet_id              = aws_subnet.publica.id
  vpc_security_group_ids = [aws_security_group.pasarela.id]
  iam_instance_profile   = var.perfil_instancia

  user_data = templatefile("${path.module}/cloud-init.yaml.tftpl", {
    commit        = var.commit
    repositorio   = var.repositorio
    etiqueta      = var.etiqueta_imagenes
    datos_ejemplo = var.datos_ejemplo
  })
  # cloud-init solo se ejecuta en el primer arranque: si cambia, hay que crear
  # otra instancia, y los datos de la anterior se pierden. Las imágenes nuevas
  # no pasan por aquí: las actualiza Watchtower.
  user_data_replace_on_change = true

  root_block_device {
    volume_type = "gp3"
    volume_size = var.disco_gb
    encrypted   = true
  }

  # Con IMDSv2 y un solo salto, los contenedores no pueden pedir las
  # credenciales de la instancia.
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  tags = { Name = "ciclohub" }

  lifecycle {
    # Canonical publica una AMI nueva cada pocas semanas. Sin esto, un cambio
    # cualquiera reemplazaría también la instancia.
    ignore_changes = [ami]
  }

  # Sin salida a Internet, cloud-init fallaría
  depends_on = [
    aws_route_table_association.publica,
    aws_vpc_security_group_egress_rule.salida,
  ]
}

# La dirección no cambia aunque se reemplace la instancia.
resource "aws_eip" "pasarela" {
  instance   = aws_instance.ciclohub.id
  domain     = "vpc"
  tags       = { Name = "ciclohub" }
  depends_on = [aws_internet_gateway.ciclohub]
}
