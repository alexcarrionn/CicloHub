import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { Email } from '../dominio/email';
import { RepositorioTransportistas } from '../dominio/repositorio-transportistas';
import { Transportista } from '../dominio/transportista';
import { pedir } from './pedir';
import {
  TransportistaPersistencia,
  TransportistaPersistenciaMapper,
} from './transportista-persistencia.mapper';

const RUTA = '/transportistas';

@Injectable()
export class RepositorioTransportistasJsonServer extends RepositorioTransportistas {
  constructor(private readonly http: HttpService) {
    super();
  }

  async findByEmail(email: Email): Promise<Transportista | null> {
    const guardados = await pedir(
      this.http.get<TransportistaPersistencia[]>(RUTA, {
        params: { email: email.valor },
      }),
    );
    return guardados.length === 0
      ? null
      : TransportistaPersistenciaMapper.aDominio(guardados[0]);
  }

  async save(transportista: Transportista): Promise<void> {
    await pedir(
      this.http.post<TransportistaPersistencia>(
        RUTA,
        TransportistaPersistenciaMapper.aPersistencia(transportista),
      ),
    );
  }
}
