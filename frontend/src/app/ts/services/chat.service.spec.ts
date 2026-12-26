import { TestBed, fakeAsync, tick } from '@angular/core/testing';

import { ChatService } from './chat.service';
import { ChatReply, ChatRequest } from '../types';

describe('ChatService', () => {
  const request: ChatRequest = { prompt: 'Olá', providerId: 'claude', level: 'medio' };
  let service: ChatService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ChatService);
  });

  function enviar(req: ChatRequest): ChatReply | undefined {
    let reply: ChatReply | undefined;
    service.send(req).subscribe((r) => (reply = r));
    tick(2000);
    return reply;
  }

  it('responde com sucesso e calcula o custo no nível médio', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);

    // 3 caracteres * 4 + 200 + 0.1 * 1200 = 332 tokens; 332 * 0.000015 = 0.005
    const reply = enviar(request);

    expect(reply?.content).toContain('Claude');
    expect(reply?.usage).toEqual({ quantity: 332, unit: 'tokens', costUsd: 0.005 });
  }));

  it('o nível alto consome o dobro do médio e o baixo, a metade', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);

    expect(enviar({ ...request, level: 'alto' })?.usage.quantity).toBe(664);
    expect(enviar({ ...request, level: 'baixo' })?.usage.quantity).toBe(166);
  }));

  it('cobra o Devin em ACUs', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);

    // (0.3 + 0.1 * 2.2) = 0.52 → 0.5 ACU; 0.5 * 2.25 = 1.125
    const reply = enviar({ ...request, providerId: 'devin' });

    expect(reply?.usage).toEqual({ quantity: 0.5, unit: 'ACUs', costUsd: 1.125 });
  }));

  it('cobra o GPT em requisições inteiras, como o Copilot', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);

    // (1 + 0.1 * 4) = 1.4 → 1 requisição; 1 * 0.04 = 0.04
    const reply = enviar({ ...request, providerId: 'gpt' });

    expect(reply?.usage).toEqual({ quantity: 1, unit: 'requisições', costUsd: 0.04 });
  }));

  it('responde com erro quando o sorteio fica acima da taxa de sucesso', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.95);
    let error: Error | undefined;

    service.send(request).subscribe({ error: (e: Error) => (error = e) });
    tick(2000);

    expect(error?.message).toContain('falha simulada');
  }));

  it('não responde antes do atraso simulado', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);
    let reply: ChatReply | undefined;

    service.send(request).subscribe((r) => (reply = r));
    tick(100);
    expect(reply).toBeUndefined();

    tick(2000);
    expect(reply).toBeDefined();
  }));

  it('recusa uma IA que não existe', () => {
    let error: Error | undefined;
    service.send({ ...request, providerId: 'nao-existe' }).subscribe({ error: (e: Error) => (error = e) });

    expect(error?.message).toContain('IA desconhecida');
  });
});
