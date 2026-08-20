# Segurança

Não publique vulnerabilidades em issues abertas. Envie o relato diretamente ao responsável pelo repositório privado.

## Segredos

Os arquivos `.dev.vars`, `.env`, `.env.local`, a pasta `data` e o estado local do Wrangler não devem ser versionados. Em produção, use os segredos do provedor de hospedagem.

## Contas administrativas

- Cada colaborador deve usar sua própria conta; nunca compartilhe senhas ou códigos 2FA.
- Convites devem ser enviados diretamente à pessoa correta e revogados quando não forem mais necessários.
- Ao remover um colaborador, as sessões daquela conta são encerradas imediatamente.
- Apenas a conta com papel de proprietário pode administrar acessos e consultar o histórico completo.

## Rotação segura de AUTH_SECRET

Nunca substitua `AUTH_SECRET` sem uma janela de transição, pois ele protege os segredos 2FA e os códigos de recuperação.

1. Copie o valor atual para o segredo temporário `AUTH_SECRET_PREVIOUS`.
2. Gere e configure um novo `AUTH_SECRET` com alta entropia.
3. Implante a configuração.
4. Peça que cada administrador faça login com TOTP; o segredo 2FA será recriptografado com a chave atual.
5. Cada administrador deve renovar seus códigos de recuperação.
6. Remova `AUTH_SECRET_PREVIOUS` somente depois que todas as contas forem migradas.

`ADMIN_SETUP_TOKEN` pode ser rotacionado diretamente depois que o proprietário estiver configurado.

## Resposta recomendada

Em caso de suspeita de acesso indevido:

1. Bloqueie ou remova a conta afetada e revise os eventos de segurança.
2. Rotacione `AUTH_SECRET` pelo procedimento acima e troque `ADMIN_SETUP_TOKEN`.
3. Troque as senhas administrativas e renove os códigos de recuperação.
4. Revise o histórico do painel e os logs da Cloudflare.
5. Publique uma versão corrigida e confirme os testes antes de reabrir o acesso.

## Automação

O CI executa análise estática, testes, auditoria de dependências de produção e build. O fluxo CodeQL é manual porque repositórios privados podem exigir GitHub Code Security; habilite esse recurso antes de executá-lo.
