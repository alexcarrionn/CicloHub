import { SERVICIOS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Test } from '@nestjs/testing';
import { KAFKA_CONECTAR_PRODUCTOR_AL_INICIO } from './configuracion';
import { KafkaEventBus } from './kafka-event-bus';
import { KafkaModule } from './kafka.module';

describe('KafkaModule', () => {
  it('enlaza EventBusPort con el adaptador de Kafka', async () => {
    // Sin llamar a init(): no se conecta a ningún broker.
    const modulo = await Test.createTestingModule({
      imports: [KafkaModule.forRoot(SERVICIOS.PRESTAMOS)],
    }).compile();

    const bus = modulo.get(EventBusPort);

    expect(bus).toBeInstanceOf(KafkaEventBus);
    await modulo.close();
  });

  it('permite aplazar la conexión del productor para el relay Outbox', async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        KafkaModule.forRoot(SERVICIOS.ESTACIONES_BICI, {
          conectarProductorAlInicio: false,
        }),
      ],
    }).compile();

    expect(modulo.get(KAFKA_CONECTAR_PRODUCTOR_AL_INICIO)).toBe(false);
    await modulo.close();
  });
});
