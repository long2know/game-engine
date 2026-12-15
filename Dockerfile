ARG BUILD_REVISION=local
FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS node
RUN npm install --global npm@12.2.3 --no-audit --no-fund
FROM mcr.microsoft.com/dotnet/sdk:11.0.101@sha256:6a14ece77c00a311b43289dd63ba7ae5aec70242374648fb9c32e629a1434f7d AS build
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
ARG BUILD_REVISION
RUN npm run build -- /build/lock-nine

FROM mcr.microsoft.com/dotnet/aspnet:11.0.1@sha256:ec42ae2b180bd5ac1bb71d9aa746edacde13428a75ebc4d859917742a63edc30 AS runtime
ARG BUILD_REVISION
LABEL org.opencontainers.image.source="https://github.com/long2know/game-engine" \
      org.opencontainers.image.revision="$BUILD_REVISION" \
      org.opencontainers.image.title="Lock Nine: Last Shift" \
      org.opencontainers.image.description="Self-hosted first-person browser game powered by .NET WebAssembly and Three.js"
WORKDIR /app
COPY --from=build /build/lock-nine/ ./
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
ENV BASE_URL=/
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Host.dll"]
