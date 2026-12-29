# Running the server, here on a Synology NAS

The scripts and `compose.yaml` work wherever Docker Compose runs as root. This guide is written
for a Synology DS923+ with DSM 7. ADR 0003 explains why there is a server and what it has to
provide. Both installations show the app. Its list is as old as the version, as the server does
not load it from GitHub yet.

| Installation | Changes with | Data | At home | Through the VPN |
|---|---|---|---|---|
| Staging | every merge to `main` | folder `staging` | `http://<IP of the NAS>:8081` | `https://<nas>.<tailnet>.ts.net:8443` |
| Production | every release on GitHub | folder `production` | `http://<IP of the NAS>:8080` | `https://<nas>.<tailnet>.ts.net` |

The NAS asks for new versions every five minutes. GitHub never connects to the NAS.

There is no login: everyone in the home network can open the pages. That is fine for
public data and reminders, but not for private data (ADR 0003). Never forward the ports in
the router, as this would open the pages to the internet.

## One-time setup

Needs a computer, except for step 5.

### 1. Files

1. Install **Container Manager** from the Package Center. It creates the shared folder `docker`.
2. Download `compose.yaml`, `update.sh`, `backup.sh` and `restore.sh` from this folder on GitHub.
3. In File Station, create the folder `docker/orghanize` and upload the four files into it.

### 2. Access to the images

1. [Create a classic token](https://github.com/settings/tokens/new?scopes=read:packages&description=orGHanize%20NAS)
   with only the scope `read:packages`. The registry does not accept fine-grained tokens.
   Give it an expiry date and note it in your calendar.
2. In DSM, turn on SSH under **Control Panel > Terminal & SNMP**.
3. Connect with `ssh <DSM admin>@<address of the NAS>` and run:

   ```
   sudo -i
   docker login ghcr.io -u HeikoKlare
   ```

   Paste the token when asked for the password; it stays invisible. Docker stores it
   unencrypted in `/root/.docker/config.json`, which only administrators can read.
4. Start staging, still in the same window:

   ```
   sh /volume1/docker/orghanize/update.sh
   ```

   Until there is a first release, it reports an error for production. That is expected.
5. Open the address of staging at home. Type `http://`, as browsers may switch to `https://`.
   If only one browser fails on a Mac, check **System Settings > Privacy & Security > Local
   Network**.

### 3. Updates and backups

In **Control Panel > Task Scheduler**, first choose a folder under **Settings > Save output
results**, or errors stay invisible. Then create two tasks with **Create > Scheduled Task >
User-defined script**, both with the user **root**:

| Task | Schedule | Script |
|---|---|---|
| orGHanize update | daily, repeated every 5 minutes, all day | `sh /volume1/docker/orghanize/update.sh` |
| orGHanize backup | daily at 03:12 | `sh /volume1/docker/orghanize/backup.sh` |

Select the update task and choose **Run** once to try it. Turn on emails about
abnormal ends only after the first release: until then, both tasks report that production is
missing.

The backups lie in `staging/backup` and `production/backup`, one file per weekday, where 0
is Sunday. They are on the same disks, so include `docker/orghanize` in the backup of the
NAS, for example with Hyper Backup.

### 4. VPN on the NAS (optional)

Only needed to open the app away from home.

1. Install **Tailscale** from the Package Center and sign in.
2. In the [Tailscale console](https://login.tailscale.com/admin/machines), give the NAS a
   neutral name: names of machines with HTTPS are published in a public list of
   certificates. Then disable its key expiry, or it drops out after 180 days.
3. In the SSH window, as root:

   ```
   tailscale serve --bg --https=443 8080
   tailscale serve --bg --https=8443 8081
   tailscale serve status
   ```

   The first command may show a link to turn on HTTPS. If `tailscale` is not found, use
   `/var/packages/Tailscale/target/bin/tailscale`. Never use `tailscale funnel`: it would
   open the page to the internet.
4. Allow the name of the NAS, still in the same window. Without this, the app only opens by IP
   address and rejects every name, as a foreign website could otherwise use a name of its own
   to get at the data. Use the name from `tailscale serve status`, without `https://` and port:

   ```
   cd /volume1/docker/orghanize
   echo HOST_NAMES=<nas>.<tailnet>.ts.net >> .env
   sh update.sh
   ```

   Separate several names with commas, for example to add the name of the NAS at home. The
   names apply to staging and production. To change them later, edit this line in `.env`.
5. Turn SSH off again.

### 5. VPN on the phone (optional)

Install the Tailscale app, sign in with the same account and open the address from the
table above.

## Daily use

- **Release:** create a release on GitHub with a new tag like `v0.0.1` on `main`. The app
  shows the first seven characters of its commit a few minutes later.
- **"This host name is not listed in HOST_NAMES":** see step 4 of the VPN. If the NAS was set up
  before there was `HOST_NAMES`, first replace its `compose.yaml` with the current one.
- **Updates stop arriving:** choose the task and **Action > View Result**. The usual reason
  is an expired token; repeat step 2. The server keeps running meanwhile.

For the following, turn SSH on, connect and run `sudo -i` as in step 2. Turn SSH off again
afterwards.

- **Go back to an earlier release:**

  ```
  cd /volume1/docker/orghanize
  echo PRODUCTION_TAG=v0.0.1 >> .env
  sh update.sh
  ```

  To follow releases again, run `sed -i /PRODUCTION_TAG/d .env` and the update. For staging,
  use `STAGING_TAG` and `sha-` with the version that the app showed, for example `sha-0123456`.
- **Restore a backup,** here production from Monday. The replaced data is kept next to the
  scripts as `before-restore-…db`:

  ```
  sh /volume1/docker/orghanize/restore.sh production 1
  ```
