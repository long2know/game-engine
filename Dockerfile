FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS node
RUN npm install --global npm@12.2.3 --no-audit --no-fund
FROM mcr.microsoft.com/dotnet/sdk:10.0.404@sha256:cf3f65c82e25016f002204a1940137934f5a368b4fa7084b6b744b08a4832eff AS build
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && test "$(npm --version)" = 12.2.3
WORKDIR /work
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY global.json ./
COPY src ./src
COPY scripts ./scripts
COPY web ./web
RUN npm run build -- /build/lock-nine

FROM mcr.microsoft.com/dotnet/aspnet:10.0.15@sha256:446dbac5f41166b69462c29c109999b5bfc893993c4fe112cfe4a25e953272c5 AS runtime
LABEL org.opencontainers.image.source="https://github.com/long2know/game-engine" \
      org.opencontainers.image.title="Lock Nine: Last Shift" \
      org.opencontainers.image.description="Self-hosted first-person browser game powered by .NET WebAssembly and Three.js"
WORKDIR /app
COPY --from=build /build/lock-nine/ ./
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
ENV BASE_URL=/
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Host.dll"]
