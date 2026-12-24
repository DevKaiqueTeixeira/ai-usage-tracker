package domain

import (
	"math"
	"time"
)

// FormatoMes é o layout de mês usado pela API: "2026-12".
const FormatoMes = "2006-01"

// TotaisFerramenta soma o consumo de uma ferramenta no mês.
type TotaisFerramenta struct {
	Quantity float64
	CostUSD  float64
	Events   int
}

// Resumo é o consumo de uma pessoa desenvolvedora em um mês.
type Resumo struct {
	DeveloperID  string
	Month        string
	TotalCostUSD float64
	TotalEvents  int
	ByTool       map[Ferramenta]TotaisFerramenta
	// LastActivity é o evento mais recente do mês; nil se o mês não tiver eventos.
	LastActivity *time.Time
}

// CalcularResumo soma os eventos do mês informado. Eventos de outros meses são ignorados.
func CalcularResumo(eventos []Evento, developerID, mes string) Resumo {
	resumo := Resumo{
		DeveloperID: developerID,
		Month:       mes,
		ByTool:      map[Ferramenta]TotaisFerramenta{},
	}

	for _, e := range eventos {
		if e.Timestamp.UTC().Format(FormatoMes) != mes {
			continue
		}

		totais := resumo.ByTool[e.Tool]
		totais.Quantity += e.Quantity
		totais.CostUSD += e.CostUSD
		totais.Events++
		resumo.ByTool[e.Tool] = totais

		resumo.TotalCostUSD += e.CostUSD
		resumo.TotalEvents++

		if resumo.LastActivity == nil || e.Timestamp.After(*resumo.LastActivity) {
			momento := e.Timestamp
			resumo.LastActivity = &momento
		}
	}

	// Somar float deixa sobras (33.760000000000005); a resposta usa 2 casas.
	resumo.TotalCostUSD = arredondar(resumo.TotalCostUSD)
	for ferramenta, totais := range resumo.ByTool {
		totais.Quantity = arredondar(totais.Quantity)
		totais.CostUSD = arredondar(totais.CostUSD)
		resumo.ByTool[ferramenta] = totais
	}
	return resumo
}

func arredondar(valor float64) float64 {
	return math.Round(valor*100) / 100
}
