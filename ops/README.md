# Database Server

MySQL runs on Ubuntu, on a Kamatera server.

## Firewall

`ufw` only lets Render reach MySQL. If Render changes its outbound addresses (**Connect → Outbound** in its dashboard) or the server moves to another region, the site loses its prices until the new ranges are added:

```bash
ufw allow from <range> to any port 3306 proto tcp
```

## Daily Backup

It runs at 3:30 AM, server time. The result is in `/var/log/huevos-backup.log`.

`backup-database.sh` copies the database every night, encrypts it with [age](https://age-encryption.org), and sends it to Google Drive with [rclone](https://rclone.org). It keeps 30 days.

- The server only has the public key, so it cannot open the copies. **Without the private key, nobody can.** Keep it in a password manager, not on the server and not in this repo.
- `rclone` uses the `drive.file` scope, so the server only sees the files it created in Drive.

### Setup

1. On your own computer, create the keys: `age-keygen -o huevos-backup-key.txt`. Save the whole file in a password manager. The public key is the text after `# public key:`. Never share the line that starts with `AGE-SECRET-KEY`.
2. On the server, install the tools and the script:
   ```bash
   apt install -y rclone
   curl -fsSL "https://dl.filippo.io/age/latest?for=linux/amd64" | tar xz -C /usr/local/bin --strip-components=1 age/age age/age-keygen
   curl -fsSL https://raw.githubusercontent.com/prof-fontanez/huevos_express/main/ops/backup-database.sh -o /usr/local/bin/backup-huevos-express
   chmod +x /usr/local/bin/backup-huevos-express
   ```
   `age` comes from its author because the version in Ubuntu 24.04 (1.1) does not accept the keys that start with `age1pq1`.
3. Run `rclone config` and create a remote called `drive`, of type `drive`, with your own client ID and secret and the scope `drive.file`. To sign in from your computer's browser, first connect with `ssh -L 53682:localhost:53682 root@<server>`.
4. Create `/etc/huevos-backup.conf`, and protect it with `chmod 600`:
   ```bash
   DB_NAME=<database>
   PUBLIC_KEY=age1...
   REMOTE=drive:huevos-express-backups
   KEEP_DAYS=30
   # Optional: a check from healthchecks.io, which emails you when a backup does not arrive
   PING_URL=
   ```
5. Run `backup-huevos-express` once, and check that the file is in Drive.
6. Schedule it in `/etc/cron.d/huevos-backup`. The first line matters: without it, cron does not find `age`.
   ```
   PATH=/usr/local/bin:/usr/bin:/bin
   30 3 * * * root /usr/local/bin/backup-huevos-express >> /var/log/huevos-backup.log 2>&1
   ```

### Restore

Download the copy from Drive. Restore it into a **new** database first, and check it before replacing anything:

```bash
mysql -e "CREATE DATABASE restored"
age -d -i huevos-backup-key.txt <copy>.sql.gz.age | gunzip | mysql restored
```

Try this every few months. A backup is only useful if it can be restored.
