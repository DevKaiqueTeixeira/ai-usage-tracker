# API em Go, em duas etapas:
#   1. "build": compila com a imagem completa do Go
#   2. final: copia só o binário para uma imagem mínima, sem shell e sem root
FROM golang:1.25-alpine AS build
WORKDIR /src

# Baixa as dependências antes de copiar o código: se só o código mudar, o Docker reaproveita esta etapa.
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /api /api
EXPOSE 8080
ENTRYPOINT ["/api"]
