import { TestBed } from '@angular/core/testing';

import { FitaGastoComponent } from './fita-gasto.component';

describe('FitaGastoComponent', () => {
  it('dá a cada trecho a sua parte do total, somando 1 para preencher a fita', () => {
    const fixture = TestBed.createComponent(FitaGastoComponent);
    fixture.componentRef.setInput('trechos', [
      { id: 'a', iaId: 'gpt', custo: 0.001 },
      { id: 'b', iaId: 'claude', custo: 0.003 },
    ]);
    fixture.detectChanges();

    const trechos: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('span[title]'));
    const pesos = trechos.map((t) => Number(t.style.getPropertyValue('--peso')));

    expect(pesos[0]).toBeCloseTo(0.25);
    expect(pesos[1]).toBeCloseTo(0.75);
    expect(trechos[1].classList).toContain('bg-ia-claude');
  });
});
