variable "repositorio" {
  description = "Repositorio público de GitHub, como usuario/nombre."
  type        = string
  default     = "alexcarrionn/CicloHub"
}

variable "tipo_instancia" {
  description = "Tipo de la instancia EC2. Los contenedores ocupan unos 2 GB en reposo; con 8 GB queda margen. El laboratorio de AWS Academy no admite tipos mayores que large."
  type        = string
  default     = "t3.large"
}

variable "disco_gb" {
  description = "Tamaño del disco de la instancia, en GB."
  type        = number
  default     = 30
}

variable "perfil_instancia" {
  description = "Perfil de IAM de la instancia. Viene creado en el laboratorio, que no deja crear roles."
  type        = string
  default     = "LabInstanceProfile"
}

variable "origen_permitido" {
  description = "Rango de IP que puede entrar en la pasarela."
  type        = string
  default     = "0.0.0.0/0"
}
