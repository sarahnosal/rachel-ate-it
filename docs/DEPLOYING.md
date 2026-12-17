# Deploying Rachel Ate It on Render

The site runs on [Render](https://render.com) as one web service (Rails, which also
serves the React app) and one PostgreSQL database. Both are described in
[`render.yaml`](../render.yaml), so Render creates them for you.

What happens on every deploy ([`bin/render-build.sh`](../bin/render-build.sh)):

1. Installs the gems and builds the React app.
2. Runs any new database migrations.
3. On a brand-new database only: loads the starting baked goods and blog posts
   (`db/seeds.rb`) and creates Rachel's admin account
   ([`app/services/site_setup.rb`](../app/services/site_setup.rb)).

## Before you start

- The code you want to deploy is pushed to `main` on GitHub.
- You have your Stripe **test** keys (Stripe Dashboard → Developers → API keys,
  with Test mode on). Start with test keys and switch to live ones once
  everything works.
- You've chosen a strong password for Rachel's admin account. A password manager
  is the easiest place to make and keep it.

## 1. Create the site from the Blueprint

1. Sign in to the [Render dashboard](https://dashboard.render.com) and choose
   **New → Blueprint**.
2. Connect your GitHub account if asked, and pick the `rachel-ate-it` repository
   and the `main` branch.
3. Render reads `render.yaml` and lists what it will create: the
   `rachel-ate-it-db` database and the `rachel-ate-it` web service.
4. It asks for the values that are kept out of the code:

   | Setting | What to enter |
   | --- | --- |
   | `STRIPE_SECRET_KEY` | Your Stripe test secret key (`sk_test_…`) |
   | `STRIPE_WEBHOOK_SECRET` | Leave empty for now; you'll fill it in at step 3 |
   | `ADMIN_PASSWORD` | Rachel's admin password |
   | `APP_URL` | Leave empty. It's only needed for your own domain (see below) |

5. Choose **Apply**. Render creates the database, then builds and starts the site.

## 2. Check the first deploy

Open the `rachel-ate-it` service and watch its **Logs**. The first build takes a
few minutes. Near the end you should see:

```text
Site setup: seeded 13 baked goods and 8 blog posts.
Site setup: created admin account "admin".
```

The site's address is at the top of the service page, usually
`https://rachel-ate-it.onrender.com`. Render adds a few letters if that name is
taken. Open it, and log in as `admin` with the password from step 1.

Once you've logged in, you can delete `ADMIN_PASSWORD` from the service's
**Environment** page. The account stays, and later deploys never change an
existing account.

## 3. Connect Stripe's webhook

Stripe uses the webhook to tell the site a payment went through, including when
the customer closes the tab before returning to the site.

1. In Stripe (Test mode): **Developers → Webhooks → Add endpoint**.
2. Endpoint URL: `https://<your site address>/stripe/webhook`
3. Events to send:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.expired`
   - `checkout.session.async_payment_failed`
4. Save, then reveal the endpoint's **Signing secret** (`whsec_…`).
5. In Render: `rachel-ate-it` → **Environment** → set `STRIPE_WEBHOOK_SECRET` to it
   and save. Render redeploys with the new setting.

## 4. Try it out

- Browse the menu, filters, search and blog posts; check the photos load.
- Sign up as a customer in a private window, add something to the cart and
  check out with Stripe's test card `4242 4242 4242 4242` (any future date, any
  CVC).
- As `admin`, check the order shows up as paid on the orders page.
- Send Rachel a message as the customer, and reply as `admin`.

## Going live with real payments

When everything works with test keys:

1. In Stripe, switch to **Live mode** and copy the live secret key (`sk_live_…`).
2. Add a webhook endpoint in Live mode too (same URL and events as step 3), and
   copy its signing secret.
3. In Render, replace `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` with the live
   values.

## The free plan, and upgrading

Both the site and the database start on Render's free plan:

- **The free database expires 30 days after it's created.** Before then, change
  the database's `plan: free` to `plan: basic-256mb` in `render.yaml` and push to
  `main`. The data is kept. Put a reminder in your calendar for the day you
  create it.
- The free database holds 1 GB and has no backups. Photos are stored in the
  database, so they use most of the space. Paid plans include daily backups.
- **The free site sleeps** after 15 minutes without visitors, and the next visit
  takes about a minute to load. To keep it awake, change the web service's
  `plan: free` to `plan: starter` and push.

Make plan changes in `render.yaml` rather than in the dashboard, so the two stay
in step.

## Deploying changes

Push to `main`. Render builds and deploys it automatically, and runs any new
migrations. If a build fails, the site keeps running the previous version; the
service's **Events** and **Logs** show what went wrong.

## Your own domain (optional)

1. In Render: `rachel-ate-it` → **Settings → Custom Domains**, add the domain, and
   follow the DNS steps it shows.
2. Set `APP_URL` to `https://yourdomain.com` so Stripe sends customers back there.
3. Update the Stripe webhook endpoint URLs to the new domain.

## Troubleshooting

**The log says `ADMIN_USERNAME / ADMIN_PASSWORD not set`.** Add `ADMIN_PASSWORD` on
the **Environment** page, then choose **Manual Deploy → Deploy latest commit**.

**Forgot the admin password.** The free plan has no console, but you can change
it from your Mac. Copy the database's **External Database URL** from its Render
page, then run this in the project folder and type the new password when it
waits for input:

```bash
DATABASE_URL='paste-external-url-here' RAILS_ENV=production SECRET_KEY_BASE=unused bundle exec rails runner 'User.find_by!(username: "admin").update!(password: $stdin.gets.chomp); puts "Password changed"'
```

(`SECRET_KEY_BASE=unused` only lets Rails start in production mode on your Mac;
this command never touches login cookies, so the real key isn't needed.)

## Heroku

The old Heroku app is no longer used. If you want to remove it entirely:

```bash
heroku apps:destroy rachelateit
```

```bash
git remote remove heroku
```

The `Procfile` and the `heroku-postbuild` script in the root `package.json` are
only used by Heroku, so they can be deleted after that.
