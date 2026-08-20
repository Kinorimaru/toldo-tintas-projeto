# Auditoria de segurança — 20/08/2026

## Escopo e resultado

A revisão cobriu todas as rotas em `app/api`, autenticação e autorização administrativas, persistência D1, uploads R2, validação, cabeçalhos, dependências e tratamento de erros.

Os dois riscos altos encontrados foram corrigidos no código:

1. gravações concorrentes podiam sobrescrever sessões, senhas, revogações ou conteúdo;
2. o limite de requisições dependia de memória isolada de um Worker e as tentativas persistidas podiam crescer sem limite.

Não foi encontrada SQL injection confirmada nem IDOR clássico. As consultas D1 são estáticas e usam parâmetros com `.bind()`. Identificadores administrativos são sempre resolvidos depois da autorização; chaves de mídia são validadas e a leitura pública dessas imagens é intencional.

## Matriz de rotas

| Rota | Acesso | Validação, autorização e IDOR | Limites e erros |
|---|---|---|---|
| `GET /api/health` | Público | Sem entrada; retorna apenas saúde básica | Limite Cloudflare; sem segredos |
| `GET /api/site` | Público | Sem entrada; somente conteúdo publicado | Cache curto; erro genérico e log estruturado |
| `GET /api/products` | Público | Sem entrada; somente produtos ativos | Cache curto; erro genérico e log estruturado |
| `GET /api/media/:key` | Público intencional | Caminho com lista permitida, sem `..`; MIME salvo pelo servidor | Cache imutável, `nosniff`, erro genérico |
| `POST /api/orders` | Público | JSON até 16 KB; produto e preço vêm do catálogo do servidor | Limite Cloudflare; resposta sem cache; erros genéricos |
| `GET /api/admin/status` | Público | Informa somente configuração/autenticação; detalhes de infraestrutura removidos | Sem cache; erro genérico |
| `POST /api/admin/setup` | Chave de ativação | Mesma origem, identidade e senha validadas; chave comparada por hash | JSON até 16 KB; limite de autenticação |
| `POST /api/admin/setup/confirm` | Chave + TOTP | Confirma somente proprietário pendente e cria recuperação/sessão | JSON até 8 KB; limite de autenticação |
| `POST /api/admin/login` | Senha + TOTP/recuperação | Resposta genérica; sessão e CSRF aleatórios; código de recuperação é uso único | JSON até 8 KB; limites por conta, origem e Cloudflare |
| `POST /api/admin/logout` | Sessão + CSRF | Revoga apenas a sessão apresentada | Sem cache; auditoria |
| `GET /api/admin/data` | Sessão | Editor lê conteúdo; somente proprietário recebe histórico de auditoria | Sem cache; erro genérico |
| `PUT /api/admin/data` | Sessão + CSRF | Estrutura completa validada; URLs, cores, textos e produtos limitados | JSON até 512 KB; gravação condicional |
| `POST /api/admin/publish` | Sessão + CSRF | Publica o rascunho autorizado | Gravação condicional; auditoria |
| `POST /api/admin/media` | Sessão + CSRF | Multipart realmente limitado; MIME, tamanho e assinatura verificados | Até 5 MB + envelope; nome aleatório |
| `PUT /api/admin/password` | Sessão + CSRF + senha + TOTP | Altera somente a própria conta; encerra as sessões da conta | JSON até 8 KB; auditoria |
| `POST /api/admin/recovery-codes` | Sessão + CSRF + senha + TOTP | Renova somente os códigos da própria conta | JSON até 8 KB; códigos anteriores invalidados |
| `GET /api/admin/collaborators` | Proprietário | Lista acessos e convites somente após checagem de papel | Sem cache |
| `POST /api/admin/collaborators` | Proprietário + CSRF + senha + TOTP | Convite individual, expirável e de uso único; limite de 20 contas | JSON até 8 KB; auditoria |
| `DELETE /api/admin/collaborators` | Proprietário + CSRF + senha + TOTP | ID resolvido no estado autorizado; proprietário não pode ser removido | JSON até 8 KB; sessões revogadas |
| `POST /api/admin/invite` | Token de convite | Token por hash, expiração e uso único; identidade e senha validadas | JSON até 16 KB; limite de autenticação |
| `POST /api/admin/invite/confirm` | Token + TOTP | Ativa somente a conta pendente ligada ao convite | JSON até 8 KB; limite de autenticação |

Todas as rotas JSON usam leitura em fluxo com limite real, inclusive quando `Content-Length` está ausente ou é falso. Rotas mutáveis que dependem de sessão exigem mesma origem e CSRF; login, configuração e convite exigem mesma origem, token quando aplicável e limites específicos.

## OWASP Top 10:2025

| Categoria | Situação atual |
|---|---|
| A01 — Broken Access Control | Papéis proprietário/editor, CSRF, sessões e checagens antes de IDs. Histórico restrito ao proprietário. |
| A02 — Security Misconfiguration | CSP com nonce, HSTS em produção, `nosniff`, anti-frame, Permissions Policy e detalhes de infraestrutura removidos. A configuração só fica ativa após nova implantação. |
| A03 — Software Supply Chain Failures | Lockfile com integridade, auditoria npm sem vulnerabilidades conhecidas, CI, Dependabot e CodeQL manual preparados. |
| A04 — Cryptographic Failures | AES-GCM para TOTP, Web Crypto, tokens aleatórios, PBKDF2-SHA256 com 600.000 iterações e rotação com `AUTH_SECRET_PREVIOUS`. |
| A05 — Injection | SQL estático parametrizado, validação por lista permitida, React escapa textos e não há `eval` ou HTML arbitrário. |
| A06 — Insecure Design | Atualização otimista evita perda silenciosa por concorrência; coleções e sessões têm limites. Para escala maior, recomenda-se normalizar o estado em tabelas separadas. |
| A07 — Authentication Failures | 2FA obrigatório, recuperação de uso único, resposta genérica, bloqueio por conta/origem, sessão HttpOnly/SameSite/segura e rehash automático. |
| A08 — Software or Data Integrity Failures | Conteúdo é validado antes de persistir/publicar; uploads recebem nome do servidor; CI valida build e lockfile. Assinatura de artefatos/SBOM ainda é melhoria futura. |
| A09 — Security Logging and Alerting Failures | Falhas 401/403/429/500 geram eventos JSON sem credenciais; logs e traces Cloudflare foram habilitados. Alertas devem ser configurados no painel após a implantação. |
| A10 — Mishandling of Exceptional Conditions | Erros internos são genéricos, corpos são interrompidos no limite e conflitos D1 repetem com limite. Testes cobrem JSON truncado e excessivo. |

## Verificações executadas

- ESLint com regras Core Web Vitals: aprovado.
- Testes automatizados: 14 aprovados.
- `npm audit`: zero vulnerabilidades conhecidas no momento da instalação das ferramentas.
- Build de produção aprovado e pacote verificado sem credenciais locais.
- Teste local do pacote: 21 scripts receberam o mesmo nonce da CSP; o limite de autenticação retornou 429 após 20 requisições em 60 segundos.
- Teste dinâmico contra produção não foi executado porque esta revisão não autoriza publicar a nova versão.

## Pendências operacionais e de produto

1. Implantar esta revisão para ativar CSP, observabilidade e limites Cloudflare.
2. Configurar alertas no painel Cloudflare para picos de 401, 403, 429 e 500.
3. Ativar GitHub Code Security, se disponível no plano, antes de executar o fluxo CodeQL manual.
4. Criar a primeira conta proprietária em produção e guardar 2FA/códigos de recuperação.
5. Substituir o WhatsApp de demonstração e revisar catálogo, textos, domínio e documentos legais.
6. Definir política de backup/restauração do D1 e retenção de logs.
7. Fazer teste de invasão externo antes de adicionar pagamento online ou dados financeiros.
