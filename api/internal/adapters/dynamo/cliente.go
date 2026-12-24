package dynamo

import (
	"context"
	"fmt"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
)

// Config diz onde está o DynamoDB.
type Config struct {
	// Endpoint é o endereço do DynamoDB. No LocalStack: "http://localstack:4566".
	Endpoint string
	Regiao   string
	// ChaveAcesso e Segredo: o LocalStack aceita qualquer valor (usamos "test").
	ChaveAcesso string
	Segredo     string
}

// NovoCliente cria o cliente do SDK da AWS apontando para o endpoint configurado.
func NovoCliente(ctx context.Context, cfg Config) (*dynamodb.Client, error) {
	awsCfg, err := config.LoadDefaultConfig(ctx,
		config.WithRegion(cfg.Regiao),
		config.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(cfg.ChaveAcesso, cfg.Segredo, "")),
	)
	if err != nil {
		return nil, fmt.Errorf("configurar AWS: %w", err)
	}

	return dynamodb.NewFromConfig(awsCfg, func(o *dynamodb.Options) {
		o.BaseEndpoint = aws.String(cfg.Endpoint)
	}), nil
}
