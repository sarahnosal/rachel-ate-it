# Gets a brand-new database ready, without anyone needing a console (Render's
# free plan has none). Runs on every deploy (bin/render-build.sh), so each part
# only acts when there's something to do:
#
# - Loads db/seeds.rb when there are no baked goods and no blog posts yet.
# - Creates Rachel's admin account from ADMIN_USERNAME / ADMIN_PASSWORD when no
#   account has that username. An existing account is never changed, so the
#   password can be removed from the environment after the first deploy.
module SiteSetup
    module_function

    def run!(env = ENV, out: $stdout)
        seed!(out)
        create_admin!(env, out)
    end

    def seed!(out)
        if BakedGood.exists? || Blog.exists?
            out.puts "Site setup: content already there, not seeding."
        else
            Rails.application.load_seed
            out.puts "Site setup: seeded #{BakedGood.count} baked goods and #{Blog.count} blog posts."
        end
    end

    def create_admin!(env, out)
        username = env["ADMIN_USERNAME"].to_s.strip
        password = env["ADMIN_PASSWORD"].to_s

        if username.empty? || password.empty?
            out.puts "Site setup: ADMIN_USERNAME / ADMIN_PASSWORD not set, no admin account created."
        elsif User.exists?(username: username)
            out.puts "Site setup: account #{username.inspect} already exists, left unchanged."
        else
            User.create!(username: username, name: env["ADMIN_NAME"].presence || "Rachel",
                         password: password, admin: true)
            out.puts "Site setup: created admin account #{username.inspect}."
        end
    end
end
