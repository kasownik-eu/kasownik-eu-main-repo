# Builds the static site from data/ and serves out/ with nginx

FROM node:22.23.4-alpine AS builder
WORKDIR /app
# .npmrc (legacy-peer-deps) must be there too, or npm ci resolves peers differently from the lock file
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# docker build --build-arg SITE_URL=https://example.com (default http://localhost:3000)
ARG SITE_URL
RUN npm run build

FROM nginx:1.27-alpine AS runner
# trailingSlash exports pages as <path>/index.html; unknown paths get the exported 404 page
# Markdown twins (.md) are not in nginx's default mime.types and text files carry no charset: without both, agents
# download the files as octet-stream and Polish letters break
RUN sed -i 's#^\([[:space:]]*\)text/html[[:space:]].*#&\n\1text/markdown md;#' /etc/nginx/mime.types \
 && grep -q 'text/markdown' /etc/nginx/mime.types
RUN printf 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n  charset utf-8;\n  charset_types text/html text/plain text/markdown text/xml application/xml application/json application/javascript;\n  error_page 404 /404.html;\n  location / { try_files $uri $uri/ =404; }\n}\n' > /etc/nginx/conf.d/default.conf
COPY --from=builder /app/out /usr/share/nginx/html
EXPOSE 80
