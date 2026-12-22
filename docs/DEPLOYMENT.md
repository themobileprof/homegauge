# Deployment

No Docker/Kubernetes for MVP.

## Suggested path

1. Managed PostgreSQL (Neon/Supabase/RDS)
2. Managed Redis (Upstash/ElastiCache)
3. S3-compatible storage (R2/S3) for documents
4. API on a VM or Fly/Render/Railway Go service
5. Frontend on Vercel or same host
6. n8n on a small VPS for notification webhooks
7. Claude API key in secrets store

## Checklist

- Rotate `SESSION_SECRET`
- Set `APP_ENV=production`, HTTPS, secure cookies
- Configure real mailer (replace log mailer)
- Verify mortgage product sources before marking `verified`
- Legal review of disclaimers
- Rate limiting and malware scanning before public document upload

## Moving to homeowners.com.ng

1. DNS at the registrar: `A @ → 157.230.148.144` and `A www → 157.230.148.144`.
2. When both resolve, add `DEPLOY_SITE_URL=https://homeowners.com.ng` to `.env.deploy`
   and run `make deploy`. The app is rebuilt for the domain root; the uploaded
   `.env` gets `APP_URL` and `CORS_ORIGINS` for the new domain.
3. On the server, right after the deploy:
   `sudo bash ~/apps/homegauge/deploy-nginx/install-homeowners-domain.sh`
   It installs the nginx site, gets the HTTPS certificate, then redirects
   `themobileprof.com/mortgage/*` to the new domain. `/mortgage/api/` keeps working.
4. Paystack needs no change. Payments go through the TheMobileProf Paystack account,
   and its webhook stays at `https://themobileprof.com/mortgage/api/v1/webhooks/paystack`,
   which the redirect snippet keeps serving.

Between steps 2 and 3 the old `/mortgage` address shows errors, so run them back to back.
Users sign in again once on the new domain (cookies are per domain).
