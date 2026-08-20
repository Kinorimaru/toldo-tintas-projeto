# Toldo Tintas

Site full-stack da Toldo Tintas, com catálogo, orçamento, integração com WhatsApp e API local.

## Rodar localmente

1. Instale o Node.js 20 ou superior.
2. Copie `.env.example` para `.env.local` e troque o número pelo WhatsApp real da loja.
3. Rode `npm install`.
4. Rode `npm run dev`.
5. Abra `http://localhost:3000`.

## API local

- `GET /api/health` — estado da API.
- `GET /api/products` — catálogo.
- `POST /api/orders` — valida produtos e devolve o link de orçamento no WhatsApp.

Exemplo de pedido:

```json
{
  "items": [
    { "id": "acrilica-premium", "quantity": 2 },
    { "id": "kit-pintura", "quantity": 1 }
  ]
}
```

## Segurança

O projeto inclui validação estrita no servidor, limite de payload, rate limit básico, CSP, HSTS em produção, bloqueio de iframe, política de permissões e respostas sem cache para pedidos. Nenhum dado pessoal é armazenado.

## Testes

Rode `npm test` para testar as validações do backend.

Rode `npm run build:sites` para gerar o pacote OpenNext usado pelo Sites.

## Antes de publicar para clientes

- Configure `NEXT_PUBLIC_WHATSAPP_NUMBER` e `WHATSAPP_NUMBER` somente com números, incluindo 55 e DDD.
- Troque preços, endereço, horário e condições comerciais pelos dados reais.
- Para uma operação com pagamento ou cadastro, adicione banco de dados, autenticação, termos e política de privacidade.
