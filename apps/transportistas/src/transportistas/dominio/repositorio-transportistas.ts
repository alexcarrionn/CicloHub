import { Email } from './email';
import { Transportista } from './transportista';

/** Puerto de acceso a las cuentas. El servicio no sabe dónde se guardan. */
export abstract class RepositorioTransportistas {
  abstract findByEmail(email: Email): Promise<Transportista | null>;

  abstract save(transportista: Transportista): Promise<void>;
}
