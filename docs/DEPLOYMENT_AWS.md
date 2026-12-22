# AWS deployment guide (nothing here is created automatically)

Local development needs **no AWS**. Nothing below costs money until *you* create it. Prices are rough estimates (region/usage dependent) - confirm in the AWS Pricing Calculator.

## Option A - cheapest (recommended for a hostel / portfolio): one small server
* 1 x EC2 `t3.small` (or Lightsail 2 GB) running `docker compose --profile full up -d` - roughly **USD 15-20 / month**, plus a few dollars for EBS storage. Free-tier eligibility depends on your account age.
* Postgres and Redis run as containers with the EBS volume as storage. Take EBS snapshots for backups.
* Put Caddy/nginx + Let's Encrypt in front for HTTPS (free).

## Option B - managed ("production-like")
| Piece | Service | Approx. cost / month |
|---|---|---|
| API container | ECS Fargate (0.25 vCPU / 0.5 GB) or App Runner | ~10-20 USD |
| Database | RDS PostgreSQL `db.t4g.micro` | ~13-20 USD + storage |
| Redis | ElastiCache `cache.t4g.micro` (optional - app works without) | ~12 USD |
| Container registry | ECR | pennies |
| Logs | CloudWatch Logs | pennies-few USD |
| Load balancer (if Fargate) | ALB | ~16+ USD |
| Web dashboard | AWS Amplify Hosting, or same container host | ~0-5 USD |

Roughly **50-80 USD / month** for B versus ~15-20 for A. Choose A unless you need managed backups/HA.

## Required environment (set in ECS task definition / SSM Parameter Store / Secrets Manager - never in Git)
`DATABASE_URL`, `REDIS_URL` (optional), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS` (your dashboard URL), `NODE_ENV=production`, optional `FIREBASE_*`.
Do **not** set `SEED_ON_START` in production (it creates development-only accounts).

## Container
`backend/Dockerfile` runs `prisma migrate deploy` on start, then the API on port 3000. Health check: `GET /api/v1/health` (use it for the ALB target group).

## CI image push (optional)
`.github/workflows/deploy-aws.yml` is manual-only. To enable it: create an ECR repo, create an IAM role trusted for GitHub OIDC with ECR push permission, then add repository secret `AWS_DEPLOY_ROLE_ARN` and variables `AWS_REGION`, `ECR_REPOSITORY`. Deploying the new image (ECS service update) is left manual on purpose.

## Behind a load balancer
Rate limiting uses the client IP; set `TRUST_PROXY=true` when running behind ALB/nginx so the real client IP is used.
