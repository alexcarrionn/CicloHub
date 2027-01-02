terraform {
  # 1.11 es la primera versión con el bloqueo del estado en S3 sin DynamoDB
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # El bucket lleva el número de cuenta, así que lo pasa
  # scripts/preparar-estado.sh al hacer init.
  backend "s3" {
    key          = "ciclohub/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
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
