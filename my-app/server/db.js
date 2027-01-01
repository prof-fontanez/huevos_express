// server/db.js
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import crypto from 'crypto';

const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development';
dotenv.config({ path: envFile });

const decrypt = (encryptedText) => {
    const key = process.env.ENCRYPTION_KEY;
    const [iv, encrypted] = encryptedText.split(':');
    const decipher = crypto.createDecipheriv(
        'aes-256-cbc',
        Buffer.from(key, 'hex'),
        Buffer.from(iv, 'hex')
    );
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
};

// Pasting a certificate into a form can add quotes or lose its line breaks.
// Returns it clean, or null if it is not the certificate of an authority.
const parseCertificate = (text) => {
    const body = text.match(/BEGIN CERTIFICATE-----(.*?)-----END/s)?.[1].replace(/\\[rn]|[^A-Za-z0-9+/=]/g, '');
    if (!body) return null;
    try {
        const pem = `-----BEGIN CERTIFICATE-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`;
        return new crypto.X509Certificate(pem).ca ? pem : null;
    } catch {
        return null;
    }
};

// DB_SSL_CA is the certificate (PEM) of the authority that signed the MySQL
// server's own. With it, we only talk to that server. MySQL's automatic
// certificates do not carry the host name, so the name is not checked.
export const getSslOptions = (value = process.env.DB_SSL_CA) => {
    const ca = value && parseCertificate(value);
    if (ca) return { ca, rejectUnauthorized: true };
    console.warn('DB_SSL_CA is %s: the identity of the database server is not verified',
        value ? 'not a valid authority certificate' : 'missing');
    return { rejectUnauthorized: false };
};

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: decrypt(process.env.DB_PASSWORD),
    database: process.env.DB_NAME,
    ssl: getSslOptions(),
});

const TIMEOUT_MS = Number(process.env.DB_TIMEOUT_MS) || 8000;

// Like the pool's own, but it gives up if the database does not answer. It also
// closes that connection: otherwise they would all end up waiting.
pool.execute = async (sql, values) => {
    let connection;
    let timer;
    let gaveUp = false;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
            gaveUp = true;
            connection?.destroy();
            reject(Object.assign(new Error('The database did not answer in time'), { code: 'DB_TIMEOUT' }));
        }, TIMEOUT_MS);
    });
    const work = async () => {
        connection = await pool.getConnection();
        try {
            return gaveUp ? undefined : await connection.execute(sql, values);
        } finally {
            connection.release();
        }
    };
    try {
        return await Promise.race([work(), timeout]);
    } finally {
        clearTimeout(timer);
    }
};

export default pool;
