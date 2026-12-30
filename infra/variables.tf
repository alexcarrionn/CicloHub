variable "commit" {
  description = "Commit del que se toman el docker-compose.yml y los datos de ejemplo. Si cambia, se crea otra instancia."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{40}$", var.commit))
    error_message = "commit tiene que ser el SHA completo (40 caracteres)."
  }
}

variable "etiqueta_imagenes" {
  description = "Etiqueta de las imágenes de GHCR. Con latest, Watchtower las actualiza con cada cambio en main. Con sha-xxxxxxx se fija una versión."
  type        = string
  default     = "latest"
}

variable "repositorio" {
  description = "Repositorio público de GitHub, como usuario/nombre."
  type        = string
  default     = "alexcarrionn/CicloHub"
}

variable "tipo_instancia" {
  description = "Tipo de la instancia EC2. Los contenedores ocupan unos 2 GB en reposo; con 8 GB queda margen. Es de los tipos que admite el plan gratis de AWS."
  type        = string
  default     = "m7i-flex.large"
}

variable "disco_gb" {
  description = "Tamaño del disco de la instancia, en GB."
  type        = number
  default     = 30
}

variable "perfil_instancia" {
  description = "Perfil de IAM de la instancia. Lo crea infra/cuenta."
  type        = string
  default     = "ciclohub-instancia"
}

variable "origen_permitido" {
  description = "Rango de IP que puede entrar en la pasarela."
  type        = string
  default     = "0.0.0.0/0"
}

variable "datos_ejemplo" {
  description = "Carga los datos de ejemplo ficticios (perfil ejemplo de Docker Compose)."
  type        = bool
  default     = true
}
