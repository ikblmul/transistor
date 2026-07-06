import amqp from "amqplib";
import type { Channel, ChannelModel } from "amqplib";
import config from "../config/config";
import { IEventHandler, IEventPublisher } from "../../domain/interfaces/messaging";

let _model: ChannelModel | null = null;
let _channel: Channel | null = null;

const getChannel = async (): Promise<Channel> => {
  if (_channel) return _channel;

  _model = await amqp.connect(config.rabbitmq.url);
  _channel = await _model.createChannel();

  _model.on("close", () => {
    console.error("[RabbitMQ] Connection closed — restart required");
    _model = null;
    _channel = null;
  });

  return _channel;
};

export class RabbitMQPublisher implements IEventPublisher {
  async publish(queue: string, payload: unknown): Promise<void> {
    const ch = await getChannel();
    await ch.assertQueue(queue, { durable: true });
    ch.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), { persistent: true });
  }
}

export const startConsumer = async (handlers: IEventHandler[]): Promise<void> => {
  if (handlers.length === 0) return;

  const ch = await getChannel();
  await ch.prefetch(1);

  for (const handler of handlers) {
    await ch.assertQueue(handler.queue, { durable: true });
    ch.consume(handler.queue, async (msg) => {
      if (!msg) return;
      try {
        const payload = JSON.parse(msg.content.toString());
        await handler.handle(payload);
        ch.ack(msg);
      } catch (err) {
        console.error(`[RabbitMQ] Handler error on queue "${handler.queue}":`, err);
        // ponytail: nack without requeue → dead-letter or discard; add requeue/retry if needed
        ch.nack(msg, false, false);
      }
    });
    console.log(`[RabbitMQ] Consuming queue: ${handler.queue}`);
  }
};
