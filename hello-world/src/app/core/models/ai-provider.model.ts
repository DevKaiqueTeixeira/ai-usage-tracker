/** Unidade de consumo de cada ferramenta (igual ao case: ACUs, requisições ou tokens). */
export type UsageUnit = 'ACUs' | 'requisições' | 'tokens';

export interface AiProvider {
  id: string;
  name: string;
  /** Empresa dona da ferramenta. */
  vendor: string;
  unit: UsageUnit;
  /** Preço simulado, em dólar, de uma unidade de consumo no nível médio. */
  costPerUnit: number;
}

/** Nível de esforço da IA: quanto mais alto, mais ela "pensa" e mais consome. */
export type EffortLevelId = 'baixo' | 'medio' | 'alto';

export interface EffortLevel {
  id: EffortLevelId;
  name: string;
  /** Multiplica o consumo simulado (baixo gasta menos, alto gasta mais). */
  multiplier: number;
}
