const config = {
  database: {
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    name: process.env.DB_NAME || "dummy",
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    ssl: process.env.DB_SSL === "true",
  },

  salt: process.env.HASH_SALT || "poiajsoidaloisfhnosenfoinhsoif",

  jwt: {
    secret: process.env.JWT_SECRET || "transistor-local-secret",
    expiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS || 3600),
  },

  rabbitmq: {
    url: process.env.RABBITMQ_URL || "amqp://localhost",
  },
};

export default config;
