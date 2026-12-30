# Pruebas sin cuenta de AWS: el proveedor está simulado.
#   terraform -chdir=infra test

mock_provider "aws" {
  mock_data "aws_ec2_instance_type_offerings" {
    defaults = { locations = ["us-east-1b", "us-east-1a"] }
  }
}

variables {
  commit = "0123456789abcdef0123456789abcdef01234567"
}

run "solo_expone_la_pasarela" {
  command = plan

  assert {
    condition     = aws_vpc_security_group_ingress_rule.http.from_port == 80 && aws_vpc_security_group_ingress_rule.http.to_port == 80
    error_message = "La única entrada tiene que ser el puerto 80."
  }

  assert {
    condition     = aws_instance.ciclohub.metadata_options[0].http_tokens == "required"
    error_message = "La instancia tiene que exigir IMDSv2."
  }
}

run "sigue_las_imagenes_de_main" {
  command = plan

  assert {
    condition     = strcontains(aws_instance.ciclohub.user_data, "IMAGEN_ETIQUETA=latest\"")
    error_message = "Por defecto se usa latest, que es lo que actualiza Watchtower."
  }

  assert {
    condition     = yamldecode(aws_instance.ciclohub.user_data).runcmd[0][0] == yamldecode(aws_instance.ciclohub.user_data).write_files[0].path
    error_message = "cloud-init tiene que ejecutar el script que escribe."
  }
}

run "sin_datos_de_ejemplo" {
  command = plan

  variables {
    datos_ejemplo = false
  }

  assert {
    condition     = strcontains(aws_instance.ciclohub.user_data, "COMPOSE_PROFILES=\"")
    error_message = "Sin datos de ejemplo no se activa ningún perfil."
  }
}

run "rechaza_un_commit_abreviado" {
  command = plan

  variables {
    commit = "0123456"
  }

  expect_failures = [var.commit]
}
