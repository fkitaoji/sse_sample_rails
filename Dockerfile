FROM ruby:3.3-slim

ENV BUNDLE_PATH=/usr/local/bundle

RUN apt-get update -qq && \
    apt-get install -y build-essential libpq-dev git curl libyaml-dev && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

EXPOSE 3000
