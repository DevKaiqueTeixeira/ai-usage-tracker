import { TestBed, fakeAsync, tick } from '@angular/core/testing';

import { ChatReply, ChatRequest } from '../models/chat-message.model';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  const request: ChatRequest = { prompt: 'Olá', providerId: 'claude', modelId: 'claude-opus-5-5' };
  let service: ChatService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ChatService);
  });

  it('responde com sucesso quando o sorteio fica abaixo da taxa de sucesso', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);
    let reply: ChatReply | undefined;

    service.send(request).subscribe((r) => (reply = r));
    tick(2000);

    expect(reply?.content).toContain('Opus 5.5');
    expect(reply?.content).toContain('3 caracteres');
  }));

  it('responde com erro quando o sorteio fica acima da taxa de sucesso', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.95);
    let error: Error | undefined;

    service.send(request).subscribe({ error: (e: Error) => (error = e) });
    tick(2000);

    expect(error?.message).toContain('Falha simulada');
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
});
