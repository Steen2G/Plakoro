const databaseConfig = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 100,
    timezone: 'Z',
    ...(process.env.PLAKORO_RSA_FILE ? {serverPublicKey: require('fs').readFileSync(process.env.PLAKORO_RSA_FILE,'utf8')} : {})
};

module.exports = databaseConfig;
