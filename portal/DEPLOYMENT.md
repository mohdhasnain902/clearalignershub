# ClearAlignersHub — Deployment Guide

## VPS Setup (CachyOS / Arch)

### 1. Install dependencies

```bash
sudo pacman -S postgresql nginx nodejs npm certbot python3
```

### 2. Configure PostgreSQL

```bash
sudo systemctl enable postgresql
sudo systemctl start postgresql
sudo -u postgres createuser -s arcore
createdb clearalignershub
```

### 3. Deploy backend

```bash
git clone <repo> /var/www/clearalignershub
cd /var/www/clearalignershub/backend
npm install
npx prisma db push
npx prisma db seed
```

Set `.env` with real `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `EMAIL_PASS` (Gmail app password).

Start with PM2:
```bash
npm install -g pm2
pm2 start dist/index.js --name clearalignershub-api
pm2 startup
pm2 save
```

### 4. Build dashboard

```bash
cd /var/www/clearalignershub/dashboard
npm install
npm run build
```

### 5. Build landing

```bash
cd /var/www/clearalignershub/landing
npm install
npm run build
```

### 6. Configure nginx

```nginx
# portal.clearalignershub.com → dashboard + API
server {
    listen 80;
    server_name portal.clearalignershub.com;

    location / {
        root /var/www/clearalignershub/dashboard/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# clearalignershub.com → landing
server {
    listen 80;
    server_name clearalignershub.com;

    location / {
        root /var/www/clearalignershub/landing/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }
}
```

### 7. SSL

```bash
sudo certbot --nginx -d clearalignershub.com -d portal.clearalignershub.com
```

### 8. File storage

```bash
sudo mkdir -p /var/www/clearalignershub/storage/cases
sudo chown -R arcore:arcore /var/www/clearalignershub/storage
```

## Environment Variables (production)

```
DATABASE_URL=postgresql://arcore:<password>@localhost:5432/clearalignershub?schema=public
JWT_SECRET=<strong-random>
JWT_REFRESH_SECRET=<strong-random>
FRONTEND_URL=https://portal.clearalignershub.com
EMAIL_USER=itxxfariha@gmail.com
EMAIL_PASS=<gmail-app-password>
PORT=3000
NODE_ENV=production
```

## Monitoring

```bash
pm2 logs clearalignershub-api
pm2 monit
```