// Creates an admin user: node scripts/createAdmin.js <username>
// Asks for the password, so that it does not stay in the terminal's history.
import readline from 'node:readline';
import { Writable } from 'node:stream';
import bcrypt from 'bcryptjs';
import db from '../db.js';

const MIN_LENGTH = 12;

const askPassword = () => new Promise((resolve) => {
    process.stdout.write('Password (not shown while typing): ');
    const silent = new Writable({ write: (chunk, encoding, done) => done() });
    const input = readline.createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
    input.question('', (answer) => {
        input.close();
        process.stdout.write('\n');
        resolve(answer);
    });
});

try {
    const username = process.argv[2]?.trim();
    if (!username) throw new Error('Usage: node scripts/createAdmin.js <username>');

    const password = await askPassword();
    if (password.length < MIN_LENGTH) throw new Error(`The password needs at least ${MIN_LENGTH} characters`);

    await db.execute(
        'INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)',
        [username, await bcrypt.hash(password, 10)]
    );
    console.log(`Admin "${username}" created in ${process.env.DB_NAME} at ${process.env.DB_HOST}`);
} catch (error) {
    console.error(error.code === 'ER_DUP_ENTRY' ? 'That username already exists' : error.message);
    process.exitCode = 1;
} finally {
    await db.end();
}
