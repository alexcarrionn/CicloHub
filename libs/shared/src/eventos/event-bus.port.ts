/**
 * Manejador de un evento de integración recibido del bus. Si termina sin
 * error, el evento se da por procesado; si falla, el bus lo reintenta.
 */
export type ManejadorEventoIntegracion = (payload: unknown) => Promise<void>;

/**
 * Puerto del bus de eventos de integración entre microservicios.
 *
 * Los servicios publican y se suscriben a través de este puerto sin saber qué
 * broker hay detrás. El adaptador (Kafka) se enlaza en el módulo de cada
 * servicio: `{ provide: EventBusPort, useClass: KafkaEventBus }`. Los nombres
 * de los eventos y sus payloads están en `@app/contratos`.
 */
export abstract class EventBusPort {
  /**
   * Publica un evento y espera a que el broker confirme que lo ha guardado.
   *
   * @param eventName nombre del evento (constante de `@app/contratos`).
   * @param payload objeto plano y serializable a JSON, nunca un agregado.
   * @param key id del agregado al que se refiere el evento: los eventos con
   *   la misma clave llegan en orden.
   */
  abstract publish(
    eventName: string,
    payload: unknown,
    key: string,
  ): Promise<void>;

  /**
   * Se suscribe a un evento publicado por otro servicio.
   *
   * @param consumerName nombre del servicio que consume: las réplicas de un
   *   mismo servicio se reparten los eventos y cada servicio distinto los
   *   recibe todos.
   */
  abstract subscribe(
    eventName: string,
    handler: ManejadorEventoIntegracion,
    consumerName: string,
  ): Promise<void>;
}
