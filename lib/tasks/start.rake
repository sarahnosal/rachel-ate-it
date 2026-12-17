desc "Run the Rails API (port 3000) and the React app (port 4000) together; Ctrl-C stops both"
task :start do
  servers = [
    spawn("bundle exec rails s -p 3000"),
    spawn("npm start --prefix client") # the client's start script uses port 4000
  ]

  # Ctrl-C reaches both servers directly, so let them shut down on their own.
  trap("INT") {}
  Process.wait # until either server stops...
ensure
  # ...then stop the other one too.
  Array(servers).each do |pid|
    Process.kill("TERM", pid)
  rescue Errno::ESRCH
    # already stopped
  end
  Process.waitall
end
