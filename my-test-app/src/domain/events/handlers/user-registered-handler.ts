import { IEventHandler } from "../../interfaces/messaging";

interface UserRegisteredPayload {
  userId: number;
  email: string;
  username: string;
}

// ponytail: console.log here — swap for a real notification/email usecase when needed
export class UserRegisteredHandler implements IEventHandler<UserRegisteredPayload> {
  queue = "user.registered";

  async handle(payload: UserRegisteredPayload): Promise<void> {
    console.log(
      `[UserRegisteredHandler] New user registered: ${payload.username} <${payload.email}> (id=${payload.userId})`
    );
  }
}
