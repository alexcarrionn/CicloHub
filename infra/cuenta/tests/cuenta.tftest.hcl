# Pruebas sin cuenta de AWS: el proveedor está simulado.
#   terraform -chdir=infra/cuenta test

mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
  mock_resource "aws_iam_role" {
    defaults = { arn = "arn:aws:iam::123456789012:role/simulado" }
  }
  mock_resource "aws_iam_openid_connect_provider" {
    defaults = { arn = "arn:aws:iam::123456789012:oidc-provider/simulado" }
  }
}

run "solo_main_puede_desplegar" {
  assert {
    condition     = jsondecode(aws_iam_role.github["despliegue"].assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:sub"] == "repo:alexcarrionn@160739382/CicloHub@1457975393:ref:refs/heads/main"
    error_message = "El rol de despliegue solo lo puede usar main."
  }
}

run "el_plan_no_puede_cambiar_nada" {
  assert {
    condition = alltrue([
      for s in jsondecode(aws_iam_role_policy.github["plan"].policy).Statement :
      contains(["ec2:Describe*", "ssm:GetParameter", "s3:ListBucket", "s3:GetObject"], s.Action)
    ])
    error_message = "El rol del plan solo puede leer."
  }
}

run "el_profesor_solo_puede_leer" {
  assert {
    condition = toset([
      for p in aws_iam_user_policy_attachment.profesor : p.policy_arn
      ]) == toset([
      "arn:aws:iam::aws:policy/ReadOnlyAccess",
      "arn:aws:iam::aws:policy/IAMUserChangePassword",
    ])
    error_message = "El usuario del profesor solo puede leer y cambiar su contraseña."
  }
}
