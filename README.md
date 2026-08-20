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

O administrativo em `/admin` inclui senha protegida, autenticação TOTP em dois fatores, códigos de recuperação, sessões seguras, proteção CSRF, limitação de tentativas, validação de conteúdo e histórico de ações. Imagens passam por validação de formato e assinatura.

Os dados editáveis usam Cloudflare D1 e as imagens usam R2. No computador, ambos são simulados localmente pelo Wrangler.

## Testes

- `npm test` — valida catálogo, conteúdo, senha, criptografia e TOTP.
- `npm run build` — compila a loja, o painel e todas as APIs.
- `node tests/admin-flow.mjs` — testa o fluxo integrado com um servidor local ativo.

## Painel administrativo

1. Rode `npm run setup:admin`.
2. Rode `npm run dev`.
3. Abra `http://localhost:3000/admin`.
4. Crie a conta, escaneie o QR Code e guarde os códigos de recuperação.

O painel permite editar textos, WhatsApp, produtos, preços, cores e imagens sem alterar código. Mudanças ficam em rascunho até a publicação.

Leia [ADMINISTRACAO.md](./ADMINISTRACAO.md) para o primeiro acesso, uso diário, recuperação e configuração em produção.

## Antes de vender

- Troque o WhatsApp, preços e condições comerciais no painel.
- Publique termos de venda, política de privacidade, entrega, troca e devolução adequados à operação.
- O fluxo atual envia pedidos ao WhatsApp; ele não processa pagamentos nem armazena dados de clientes.
