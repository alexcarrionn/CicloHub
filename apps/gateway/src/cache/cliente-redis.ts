import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { ClienteRedisPort } from './cliente-redis.port';

const TTL_MAXIMO_REINTENTO_MS = 2000;

/** Si Redis tarda más, se sigue sin él para no retener la petición. */
const TIEMPO_MAXIMO_COMANDO_MS = 500;

/** Adaptador del cliente Redis. */
@Injectable()
export class ClienteRedis
  extends ClienteRedisPort
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ClienteRedis.name);

  private readonly cliente: RedisClientType;

  private redisDesconectado = false;

  constructor(config: ConfigService) {
    super();
    this.cliente = createClient({
      url: config.get<string>('REDIS_URL') ?? 'redis://localhost:6379',
      socket: {
        connectTimeout: 1000,
        reconnectStrategy: (reintentos) =>
          Math.min(reintentos * 250, TTL_MAXIMO_REINTENTO_MS),
      },
      // Con rejectInFlight cuenta también la espera de la respuesta
      commandOptions: {
        timeout: TIEMPO_MAXIMO_COMANDO_MS,
        rejectInFlight: true,
      },
    });
    this.cliente.on('error', () => this.registrarDesconexion());
    this.cliente.on('ready', () => this.registrarRecuperacion());
  }

  async onModuleInit(): Promise<void> {
    let temporizador: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.cliente
          .connect()
          .then(() => undefined)
          .catch(() => this.registrarDesconexion()),
        new Promise<void>((resolver) => {
          temporizador = setTimeout(resolver, 750);
        }),
      ]);
    } finally {
      if (temporizador !== undefined) {
        clearTimeout(temporizador);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.cliente.isReady) {
      await this.cliente.quit().catch(() => undefined);
    } else if (this.cliente.isOpen) {
      await this.cliente.disconnect().catch(() => undefined);
    }
  }

  async get(clave: string): Promise<string | null> {
    this.exigirClienteDisponible();
    return this.cliente.get(clave);
  }

  async set(clave: string, valor: string, ttlSegundos: number): Promise<void> {
    this.exigirClienteDisponible();
    await this.cliente.set(clave, valor, { EX: ttlSegundos });
  }

  async del(clave: string): Promise<void> {
    this.exigirClienteDisponible();
    await this.cliente.del(clave);
  }

  private exigirClienteDisponible(): void {
    if (!this.cliente.isReady) {
      throw new Error('Redis no disponible');
    }
  }

  private registrarDesconexion(): void {
    if (this.redisDesconectado) {
      return;
    }
    this.redisDesconectado = true;
    this.logger.warn('Redis no disponible; se consultará a los microservicios');
  }

  private registrarRecuperacion(): void {
    if (!this.redisDesconectado) {
      return;
    }
    this.redisDesconectado = false;
    this.logger.log('Redis vuelve a estar disponible');
  }
}
