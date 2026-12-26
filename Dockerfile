FROM golang:1.27-alpine AS build
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
COPY web ./web
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /praktiki .

FROM alpine:3.23
RUN apk add --no-cache ca-certificates
COPY --from=build /praktiki /praktiki
USER 65532:65532
ENV LISTEN=:8787
EXPOSE 8787
ENTRYPOINT ["/praktiki"]
