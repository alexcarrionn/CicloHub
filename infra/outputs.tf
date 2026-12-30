output "url" {
  description = "Dirección de la pasarela."
  value       = "http://${aws_eip.pasarela.public_ip}"
}

output "instancia" {
  description = "Identificador de la instancia, para entrar con Session Manager."
  value       = aws_instance.ciclohub.id
}
