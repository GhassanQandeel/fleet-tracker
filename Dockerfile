# check=skip=SecretsUsedInArgOrEnv
# The check above is off because DASHBOARD_TOKEN is not a secret: it is part of
# the page, so anyone who opens the dashboard can read it.

# One file builds the backend, simulator and frontend images, because all three
# need the shared package. docker-compose.yml picks one with "target".

# ---- Common steps ----

FROM node:24-alpine AS packages
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY simulator/package.json simulator/
COPY frontend/package.json frontend/

FROM packages AS build
RUN npm ci
COPY tsconfig.base.json ./
COPY shared shared
RUN npm run build -w shared

# Only what Node needs to run: no TypeScript, no test tools, no frontend.
FROM packages AS runtime
ENV NODE_ENV=production
RUN npm ci --omit=dev -w backend -w simulator
COPY --from=build /app/shared/dist shared/dist
USER node

# ---- Backend ----

FROM build AS backend-build
COPY backend backend
RUN npm run build -w backend

FROM runtime AS backend
COPY --from=backend-build /app/backend/dist backend/dist
CMD ["node", "backend/dist/server.js"]

# ---- Simulator ----

FROM build AS simulator-build
COPY simulator simulator
RUN npm run build -w simulator

FROM runtime AS simulator
COPY --from=simulator-build /app/simulator/dist simulator/dist
CMD ["node", "simulator/dist/main.js"]

# ---- Frontend ----

FROM build AS frontend-build
COPY frontend frontend
ARG DASHBOARD_TOKEN
RUN npm run build -w frontend

FROM nginx:1.30-alpine AS frontend
# The default signal waits until every open dashboard has left. This one stops
# right away, and dashboards reconnect by themselves.
STOPSIGNAL SIGTERM
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build /app/frontend/dist /usr/share/nginx/html
