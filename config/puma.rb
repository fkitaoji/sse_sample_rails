# SSE (Server-Sent Events) keeps one Puma thread open per connected client.
# Set RAILS_MAX_THREADS high enough to accommodate concurrent SSE connections.
# WEB_CONCURRENCY=1 (single process) keeps the architecture simple for learning.
threads_count = ENV.fetch("RAILS_MAX_THREADS", 16)
threads threads_count, threads_count

port ENV.fetch("PORT", 3000)

plugin :tmp_restart

pidfile ENV["PIDFILE"] if ENV["PIDFILE"]
