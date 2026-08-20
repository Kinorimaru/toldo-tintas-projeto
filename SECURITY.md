# Segurança

Não publique vulnerabilidades em issues abertas. Envie o relato diretamente ao responsável pelo repositório privado.

## Segredos

Os arquivos `.dev.vars`, `.env`, `.env.local`, a pasta `data` e o estado local do Wrangler não devem ser versionados. Em produção, use os segredos do provedor de hospedagem.

## Contas administrativas

- Cada colaborador deve usar sua própria conta; nunca compartilhe senhas ou códigos 2FA.
- Convites devem ser enviados diretamente à pessoa correta e revogados quando não forem mais necessários.
- Ao remover um colaborador, as sessões daquela conta são encerradas imediatamente.
- Apenas a conta com papel de proprietário pode administrar acessos.

## Resposta recomendada

Em caso de suspeita de acesso indevido:

1. Troque `AUTH_SECRET` e `ADMIN_SETUP_TOKEN` na hospedagem.
2. Troque a senha administrativa.
3. Revise o histórico do painel e os logs da hospedagem.
4. Revogue sessões e códigos de recuperação antigos.
5. Publique uma versão corrigida antes de reabrir o acesso.
