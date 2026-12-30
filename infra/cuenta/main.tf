# Lo que necesita la cuenta antes del primer despliegue: que GitHub pueda
# entrar sin claves y los roles. Se aplica una vez, con
# scripts/preparar-cuenta-aws.sh, y destroy no lo toca.
#
# Va aparte de infra/ para que el rol que despliega no pueda crear roles ni
# ampliarse los permisos.

terraform {
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  backend "s3" {
    key          = "ciclohub/cuenta.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}

variable "sujeto_github" {
  description = "Cómo se identifica el repositorio en los tokens de GitHub. Lleva los identificadores numéricos porque el repositorio es posterior a julio de 2026. Se consulta con: gh api repos/alexcarrionn/CicloHub/actions/oidc/customization/sub"
  type        = string
  default     = "repo:alexcarrionn@160739382/CicloHub@1457975393"
}

provider "aws" {
  region = "us-east-1"

  default_tags {
    tags = {
      Proyecto = "CicloHub"
      Gestion  = "Terraform"
    }
  }
}

data "aws_caller_identity" "actual" {}

locals {
  bucket = "arn:aws:s3:::ciclohub-tfstate-${data.aws_caller_identity.actual.account_id}"
  estado = "${local.bucket}/ciclohub/terraform.tfstate"

  # Quién puede usar cada rol
  sujetos = {
    plan       = "${var.sujeto_github}:pull_request"
    despliegue = "${var.sujeto_github}:ref:refs/heads/main"
  }

  leer = [
    {
      Effect   = "Allow"
      Action   = "ec2:Describe*"
      Resource = "*"
    },
    {
      # La AMI de Ubuntu que publica Canonical
      Effect   = "Allow"
      Action   = "ssm:GetParameter"
      Resource = "arn:aws:ssm:us-east-1::parameter/aws/service/canonical/*"
    },
    {
      Effect   = "Allow"
      Action   = "s3:ListBucket"
      Resource = local.bucket
    },
    {
      Effect   = "Allow"
      Action   = "s3:GetObject"
      Resource = local.estado
    },
  ]

  desplegar = [
    {
      Effect    = "Allow"
      Action    = "ec2:*"
      Resource  = "*"
      Condition = { StringEquals = { "aws:RequestedRegion" = "us-east-1" } }
    },
    {
      # Instalar versiones en la instancia de CicloHub, y solo en ella
      Effect    = "Allow"
      Action    = "ssm:SendCommand"
      Resource  = "arn:aws:ec2:us-east-1:${data.aws_caller_identity.actual.account_id}:instance/*"
      Condition = { StringEquals = { "ssm:resourceTag/Proyecto" = "CicloHub" } }
    },
    {
      Effect   = "Allow"
      Action   = "ssm:SendCommand"
      Resource = "arn:aws:ssm:us-east-1::document/AWS-RunShellScript"
    },
    {
      Effect   = "Allow"
      Action   = ["ssm:DescribeInstanceInformation", "ssm:GetCommandInvocation"]
      Resource = "*"
    },
    {
      Effect   = "Allow"
      Action   = "s3:PutObject"
      Resource = local.estado
    },
    {
      # El bloqueo del estado
      Effect   = "Allow"
      Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
      Resource = "${local.estado}.tflock"
    },
    {
      # Solo puede dar a la instancia su rol, no otro con más permisos
      Effect    = "Allow"
      Action    = "iam:PassRole"
      Resource  = aws_iam_role.instancia.arn
      Condition = { StringEquals = { "iam:PassedToService" = "ec2.amazonaws.com" } }
    },
  ]

  permisos = {
    plan       = local.leer
    despliegue = concat(local.leer, local.desplegar)
  }
}

# ---- GitHub Actions ----

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

resource "aws_iam_role" "github" {
  for_each = local.sujetos

  name = "ciclohub-${each.key}"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRoleWithWebIdentity"
      Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = each.value
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "github" {
  for_each = local.permisos

  name   = "permisos"
  role   = aws_iam_role.github[each.key].id
  policy = jsonencode({ Version = "2012-10-17", Statement = each.value })
}

# ---- Instancia: solo lo que pide Session Manager ----

resource "aws_iam_role" "instancia" {
  name = "ciclohub-instancia"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "session_manager" {
  role       = aws_iam_role.instancia.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "instancia" {
  name = "ciclohub-instancia"
  role = aws_iam_role.instancia.name
}

# ---- Profesor: solo lectura ----
# Terraform crea el usuario, pero no su contraseña, porque quedaría en el
# estado. Se pone a mano en la consola (ver infra/README.md).
#
# Es un usuario de IAM, y no de IAM Identity Center, porque este necesita AWS
# Organizations y activarlo pasa la cuenta al plan de pago.

resource "aws_iam_user" "profesor" {
  name = "ciclohub-profesor"
  # Permite borrarlo aunque tenga contraseña o MFA, que no gestiona Terraform
  force_destroy = true
}

resource "aws_iam_user_policy_attachment" "profesor" {
  # El segundo permiso es para cambiar su propia contraseña
  for_each = toset(["ReadOnlyAccess", "IAMUserChangePassword"])

  user       = aws_iam_user.profesor.name
  policy_arn = "arn:aws:iam::aws:policy/${each.value}"
}
