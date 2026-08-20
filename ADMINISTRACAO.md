# Painel administrativo da Toldo Tintas

O painel fica em `/admin` e foi criado para ser usado sem conhecimento de programação.

## Primeiro acesso local

1. Rode `npm install`.
2. Rode `npm run setup:admin` para criar os segredos privados.
3. Rode `npm run dev`.
4. Abra `http://localhost:3000/admin`.
5. Informe seu nome, e-mail, uma senha forte e a chave de ativação mostrada no passo 2.
6. Escaneie o QR Code com Google Authenticator, Microsoft Authenticator, Authy ou outro aplicativo compatível.
7. Guarde os oito códigos de recuperação fora do computador.

## Convidar colaboradores

1. Entre no painel como **Proprietário**.
2. Abra **Segurança** e localize **Colaboradores**.
3. Informe o e-mail da pessoa, sua senha de proprietário e o código atual do seu autenticador.
4. Clique em **Criar convite seguro** e envie o link gerado diretamente ao colaborador.
5. A pessoa abre o link, cria a própria senha, ativa o próprio 2FA e guarda os próprios códigos de recuperação.

O convite expira em 72 horas, funciona uma única vez e pode ser revogado antes do uso. Colaboradores podem editar e publicar a loja, mas não podem convidar ou remover outras pessoas. Somente o proprietário gerencia os acessos.

## O que pode ser alterado

- Nome e identidade da loja.
- Número de WhatsApp.
- Textos do banner, benefícios, produtos, cores, serviços, contato e rodapé.
- Produtos, categorias, volumes, preços, cores, selos e visibilidade.
- Cores principais da identidade visual.
- Imagens do banner e do ambiente.

As alterações são salvas primeiro como rascunho. A loja pública só muda quando o botão **Publicar alterações** é usado.

## Segurança

- Senhas são derivadas com PBKDF2-SHA-256 e salt individual.
- O segredo do autenticador é criptografado com AES-GCM.
- Cada pessoa usa conta, senha, TOTP e códigos de recuperação próprios.
- Convites são armazenados apenas como hash, expiram em 72 horas e funcionam uma única vez.
- Somente o proprietário pode convidar, revogar convites ou remover colaboradores.
- Oito códigos de recuperação de uso único são fornecidos na ativação.
- As sessões expiram em 12 horas e usam cookie `HttpOnly` e `SameSite=Strict`.
- Alterações usam proteção CSRF e validação de origem.
- Tentativas de login são limitadas.
- Imagens são verificadas por tamanho, formato declarado e assinatura binária; SVG não é aceito.
- O painel não é indexado por mecanismos de busca.
- Um histórico recente registra acessos e publicações.

Nunca envie `.dev.vars`, `.env.local` ou a pasta `data` para o GitHub.

## Publicação com Cloudflare

O modo local usa D1 e R2 simulados. Para que alterações e imagens permaneçam disponíveis na loja publicada, conecte recursos reais:

1. Entre na Cloudflare com `npx wrangler login`.
2. Crie o banco com `npx wrangler d1 create toldo-tintas-db`.
3. Copie o `database_id` retornado para `wrangler.jsonc`.
4. Crie o armazenamento com `npx wrangler r2 bucket create toldo-tintas-media`.
5. Aplique a estrutura com `npx wrangler d1 migrations apply toldo-tintas-db --remote`.
6. Cadastre `AUTH_SECRET` com `npx wrangler secret put AUTH_SECRET`.
7. Cadastre `ADMIN_SETUP_TOKEN` com `npx wrangler secret put ADMIN_SETUP_TOKEN`.
8. Publique com `npm run deploy:vinext`. Esse comando gera o pacote sem copiar as credenciais locais e só então envia a versão para a Cloudflare.

Os valores usados nos passos 6 e 7 podem ser copiados do arquivo local `.dev.vars`. Esse arquivo é privado e ignorado pelo Git.

## Recuperação e manutenção

- Se perder o celular, use um código de recuperação no campo do código de seis dígitos.
- Depois de usar um código de recuperação, entre em **Segurança** e gere um novo conjunto.
- Para trocar a senha, abra **Segurança**; todas as sessões existentes serão encerradas.
- Faça backup periódico do banco D1 e do bucket R2 pelo painel da Cloudflare.
