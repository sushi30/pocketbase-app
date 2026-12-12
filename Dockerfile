# syntax=docker/dockerfile:1
FROM node:24-alpine AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.js ./
COPY src ./src
RUN npm run build

FROM golang:1.27.2-alpine AS backend
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY main.go ./
COPY migrations ./migrations
COPY docs ./docs
RUN CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o /todo .

FROM alpine:3.22
WORKDIR /app
RUN addgroup -S todo && adduser -S -G todo todo && mkdir /pb_data && chown todo:todo /pb_data
COPY --from=backend /todo /app/todo
COPY --from=frontend /app/dist /app/dist
USER todo
EXPOSE 8090
VOLUME ["/pb_data"]
ENTRYPOINT ["/app/todo"]
CMD ["serve", "--http=0.0.0.0:8090", "--dir=/pb_data"]
