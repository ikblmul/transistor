declare namespace Express {
  interface Request {
    auth?: {
      userId: number;
      email: string;
      username: string;
      permissions: string[];
    };
  }
}
