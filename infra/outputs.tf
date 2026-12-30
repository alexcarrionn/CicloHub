output "url" {
  description = "Dirección de la pasarela."
  value       = "http://${aws_eip.pasarela.public_ip}"
}

output "instancia" {
  description = "Identificador de la instancia, para entrar con Session Manager."
  value       = aws_instance.ciclohub.id
}

output "commit" {
  description = "Commit desplegado. El plan de las PR lo reutiliza."
  value       = var.commit
}

output "datos_ejemplo" {
  description = "Si se desplegó con datos de ejemplo. El plan de las PR lo reutiliza."
  value       = var.datos_ejemplo
}
