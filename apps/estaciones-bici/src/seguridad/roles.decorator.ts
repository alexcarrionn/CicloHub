import { SetMetadata } from '@nestjs/common';
import type { RolToken } from '@app/contratos';

export const CLAVE_ROLES = 'roles';

/** Roles que pueden usar el endpoint. Lo comprueba `RolesGuard`. */
export const Roles = (...roles: RolToken[]) => SetMetadata(CLAVE_ROLES, roles);
