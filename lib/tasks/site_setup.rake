desc "Seed an empty database and create the admin account from ADMIN_USERNAME / ADMIN_PASSWORD"
task site_setup: :environment do
  SiteSetup.run!
end
