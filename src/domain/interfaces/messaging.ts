export interface IEventHandler<T = unknown> {
  queue: string;
  handle(payload: T): Promise<void>;
}

export interface IEventPublisher {
  publish(queue: string, payload: unknown): Promise<void>;
}
