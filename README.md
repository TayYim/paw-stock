# Paw Stock｜猫用品管家

Paw Stock 是一个自托管的多猫家庭管理系统，用来管理猫档案、猫用品库存、批次过期、偏好、健康事件、补货清单和站内通知。系统面向手机浏览器和 PWA 安装场景，默认中文界面，默认时区为 `Asia/Shanghai`。

## 功能概览

- 多用户、多家庭、owner/admin/member/viewer 权限模型。
- 猫档案、健康事件、物品偏好和健康事件关联物品。
- 分类、位置、物品主数据、条码绑定、批次库存。
- 入库、消耗、调整、丢弃均记录库存流水，扣库存逻辑由服务端事务保护。
- 当前库存、低库存、临期、已过期、补货清单和站内通知。
- 自定义字段支持猫、物品、批次、健康事件。
- 本地 volume 存储猫和物品照片，数据导出通过浏览器直接下载，不依赖商业 SaaS。
- PWA 支持添加到手机主屏幕。

## 技术栈

- Next.js App Router、TypeScript、Tailwind CSS
- PostgreSQL、Drizzle ORM、drizzle-kit migrations
- Better Auth email/password 登录与 session
- React Hook Form、Zod、decimal.js、date-fns/date-fns-tz
- Vitest、Playwright
- Docker Compose、PostgreSQL volume、uploads volume
- `@zxing/browser` 用于条码/二维码扫描

## 本地开发

```bash
pnpm install
cp .env.example .env
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
pnpm dev
```

本地开发默认访问 `http://localhost:3000`。seed 会清空业务和认证演示数据并重建示例家庭，默认账号：

- 邮箱：`owner@pawstock.local`
- 密码：`PawStockDemo123!`

如需修改演示账号，编辑 `.env` 中的 `SEED_DEMO_EMAIL`、`SEED_DEMO_PASSWORD`、`SEED_DEMO_NAME` 后重新执行 `pnpm db:seed`。

## Docker 启动

```bash
cp .env.example .env
# Edit POSTGRES_PASSWORD and BETTER_AUTH_SECRET before deploying outside local development.
docker compose up --build
```

Compose 包含：

- `postgres`：自托管 PostgreSQL
- `migrate`：一次性迁移任务，等待 PostgreSQL 健康后执行 `pnpm db:migrate`，成功退出后应用和 worker 才会启动
- `app`：Next.js 应用，不直接执行迁移
- `worker`：通知 worker，默认每天生成一次低库存、临期、已过期站内通知
- `paw_stock_postgres_data`：数据库 volume
- `paw_stock_uploads_data`：猫和物品照片上传 volume

Docker 环境中应用访问 `http://localhost:3000`。需要重新 seed 时：

```bash
docker compose exec app pnpm db:seed
```

## 环境变量

本地开发必需变量：

- `DATABASE_URL`：PostgreSQL 连接字符串。
- `PAW_STOCK_E2E_DATABASE_URL`：Playwright E2E 使用的隔离 PostgreSQL 数据库。`pnpm test:e2e` 会重建该数据库，不会清空 `DATABASE_URL` 指向的开发库。
- `BETTER_AUTH_SECRET`：Better Auth 密钥，生产必须换成随机 32 字符以上字符串。
- `BETTER_AUTH_URL`：认证服务 URL，例如 `https://paw.example.com`。
- `APP_URL`：服务端信任的应用 URL。
- `NEXT_PUBLIC_APP_URL`：浏览器端使用的应用 URL。
- `UPLOAD_DIR`：猫和物品照片上传目录，Docker 中为 `/data/uploads`。数据导出不写入该目录，而是按请求直接下载。

Docker Compose 必需变量：

- `POSTGRES_DB`：PostgreSQL 数据库名。
- `POSTGRES_USER`：PostgreSQL 用户名。
- `POSTGRES_PASSWORD`：PostgreSQL 原始密码，传给 postgres 容器。
- `POSTGRES_PASSWORD_URLENCODED`：同一密码的 URL 编码值，用于 Compose 生成容器内 `DATABASE_URL`。
- `BETTER_AUTH_SECRET`：Better Auth 密钥，生产必须换成随机 32 字符以上字符串。

如果 `POSTGRES_PASSWORD` 包含 `@`、`:`、`/`、`#`、`%` 等 URL 保留字符，必须同步更新 `POSTGRES_PASSWORD_URLENCODED`。

可选变量：

- `SMTP_HOST`、`SMTP_PORT`、`SMTP_USER`、`SMTP_PASSWORD`、`SMTP_FROM`：邮件提醒配置。配置后 worker 会把提醒邮件发送给 household 成员账号邮箱；未配置 SMTP 时，站内通知照常工作。
- `NOTIFICATION_WORKER_INTERVAL_SECONDS`：worker 循环间隔。`0` 表示只运行一次。
- `DOCKER_NOTIFICATION_WORKER_INTERVAL_SECONDS`：Docker Compose 中 worker 的循环间隔，默认 `86400`，即每天运行一次。
- `SEED_DEMO_EMAIL`、`SEED_DEMO_PASSWORD`、`SEED_DEMO_NAME`：演示账号覆盖。

不要提交真实 `.env` 或生产密钥。

## 数据库迁移与 seed

生成迁移：

```bash
pnpm db:generate
```

执行迁移：

```bash
pnpm db:migrate
```

重建演示数据：

```bash
pnpm db:seed
```

seed 会清空当前数据库中的业务表和 Better Auth 相关表，然后创建 1 个家庭、4 只猫、默认分类和位置、14 个物品、22 个库存批次、库存流水、偏好、健康事件、补货清单、通知和自定义字段。不要在生产库上直接运行 seed，除非明确要重置演示数据。

## 通知 worker

本地运行一次：

```bash
pnpm worker
```

Docker 中默认循环运行：

```bash
docker compose logs -f worker
```

worker 会按每个 household 的时区和提醒设置生成低库存、缺货、临期、已过期站内通知。配置 SMTP 后会额外发送邮件提醒；未配置 SMTP 不会影响站内通知。

## 测试与质量门禁

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
```

最终发布前需要全部通过。`pnpm test:e2e` 使用本地 PostgreSQL，并会自动重建 `PAW_STOCK_E2E_DATABASE_URL` 指向的隔离测试库；请先按本地开发步骤启动 `postgres`。关键 E2E 应覆盖全新账户空数据流程、登录、入库、消耗、防负库存、临期/过期、补货、权限隔离和 PWA 基础能力。

## PWA 安装

手机浏览器打开应用地址后：

- iOS Safari：点击分享按钮，选择“添加到主屏幕”。
- Android Chrome：打开菜单，选择“安装应用”或“添加到主屏幕”。

生产环境建议使用 HTTPS，否则部分 PWA 能力和摄像头权限会受限制。

## 条码扫描与权限

条码/二维码扫描使用浏览器摄像头权限。首次使用扫描时请选择允许访问摄像头。生产环境必须通过 HTTPS 提供应用；本地 `localhost` 通常可直接调试摄像头权限。若摄像头不可用，可以手动输入条码绑定或搜索物品。

## 角色与权限

- `owner`：全部权限，管理成员、邀请码、导出、归档家庭数据和转移 owner。
- `admin`：管理猫、物品、分类、位置、库存、健康事件、偏好和邀请码。
- `member`：入库、消耗、库存调整、记录健康事件和偏好、查看库存与补货清单。
- `viewer`：只读。

服务端会从当前 session 推导 household，不信任客户端提交的 `household_id`。

## 生产部署

建议部署方式：

1. 使用 Docker Compose 或等价容器编排运行 `app`、`postgres`、`worker`。
2. 使用 Nginx、Caddy、Traefik 等反向代理终止 HTTPS。
3. 将 `BETTER_AUTH_URL`、`APP_URL`、`NEXT_PUBLIC_APP_URL` 设置为同一个外部 HTTPS 域名。
4. 使用强随机 `BETTER_AUTH_SECRET`，不要复用示例值。
5. 将 PostgreSQL volume 和 uploads volume 放到可靠磁盘，并配置定期备份。
6. 发布新版本时使用一次性迁移任务先执行 `pnpm db:migrate`，迁移成功后再启动应用和 worker；Docker Compose 已通过 `migrate` 服务处理这个顺序。

## PostgreSQL 备份

创建备份目录：

```bash
mkdir -p backups
```

导出数据库：

```bash
docker compose exec -T postgres pg_dump -U pawstock -d pawstock > backups/pawstock_$(date +%F).sql
```

上面的备份命令使用 `.env.example` 的默认 `POSTGRES_USER=pawstock`、`POSTGRES_DB=pawstock`。如果修改过数据库名或用户，请替换 `-U` 和 `-d` 参数。

恢复数据库前请先停应用并确认目标库可以被覆盖：

```bash
docker compose stop app worker
docker compose exec -T postgres psql -U pawstock -d pawstock < backups/pawstock_YYYY-MM-DD.sql
docker compose start app worker
```

## uploads 备份

导出照片上传 volume：

```bash
mkdir -p backups
docker run --rm \
  -v paw_stock_uploads_data:/data \
  -v "$PWD/backups:/backup" \
  alpine tar czf /backup/uploads_$(date +%F).tgz -C /data .
```

恢复：

```bash
docker run --rm \
  -v paw_stock_uploads_data:/data \
  -v "$PWD/backups:/backup" \
  alpine sh -c "cd /data && tar xzf /backup/uploads_YYYY-MM-DD.tgz"
```

## FAQ

### 可以不配置 SMTP 吗？

可以。低库存、临期、已过期提醒会生成站内通知。SMTP 只是邮件提醒扩展。

### Docker 里为什么不用 `.env.example` 的 localhost 数据库地址？

容器内访问 PostgreSQL 要使用 Compose 服务名 `postgres`。`docker-compose.yml` 已为 app 和 worker 设置了容器内连接串；`.env.example` 的 `localhost` 适合在宿主机运行 `pnpm dev`。

### seed 会删除数据吗？

会。`pnpm db:seed` 是演示数据重建脚本，会清空业务表和认证表后重新创建示例 owner 和 household。生产环境不要误执行。

### 摄像头无法打开怎么办？

确认浏览器允许摄像头权限，并使用 HTTPS 域名访问。iOS 上请优先使用 Safari；Android 上请优先使用 Chrome。

### 如何检查 worker 是否在运行？

```bash
docker compose logs -f worker
```

日志中会输出每次生成的通知数量。
