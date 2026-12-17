ENV['BUNDLE_GEMFILE'] ||= File.expand_path('../Gemfile', __dir__)

require "logger" # Rails 6.1 expects Logger loaded before ActiveSupport (newer concurrent-ruby no longer does it)
require "bundler/setup" # Set up gems listed in the Gemfile.
require "bootsnap/setup" # Speed up boot time by caching expensive operations.
