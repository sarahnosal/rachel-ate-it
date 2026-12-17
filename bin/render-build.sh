#!/usr/bin/env bash
# Render runs this to build the app (see render.yaml). It installs the gems,
# builds the React client, puts the build in public/ (where Rails serves it)
# and brings the database up to date.
set -o errexit

bundle install

npm ci --prefix client
npm run build --prefix client

# Rails serves public/ as the site's front end.
cp -a client/build/. public/

# Last, so a failed build above never touches the database. (Render's free plan
# has no pre-deploy step, so migrations run here; this works on paid plans too.)
bundle exec rails db:migrate

# On a brand-new database: loads the starting content and creates Rachel's
# admin account (see app/services/site_setup.rb). Does nothing after that.
bundle exec rails site_setup
