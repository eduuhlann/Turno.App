# Turno

## Executar no computador

Instale o Node.js 22 ou 24 com npm. Extraia o ZIP e abra um terminal na pasta Turno, onde está o arquivo package.json.

```sh
npm install
npm run dev -- --host 127.0.0.1
```

Abra o endereço local exibido no terminal. Mantenha o terminal aberto durante o uso. Pressione Ctrl+C para encerrar.

## Publicar na Vercel

A Vercel hospeda as páginas e roda o servidor pela função `api/server.mjs` (configurada em `vercel.json`). Como a Vercel não guarda arquivos, os dados ficam num banco Redis gratuito da Upstash:

1. No painel da Vercel, abra o projeto e vá em **Storage** → **Create Database** → **Upstash for Redis** (plano Free).
2. Conecte o banco ao projeto. As variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN` são criadas automaticamente.
3. Em **Deployments**, clique em **Redeploy** no último deploy.

### Endereço do site (domínio)

O site funciona em qualquer endereço sem mudar o código (login e segurança usam o endereço atual automaticamente).

- **Grátis — trocar o nome `.vercel.app`:** no projeto da Vercel, vá em **Settings → Domains**, clique em **Edit** no endereço `turnoapp-gamma.vercel.app` e troque por um nome livre, como `turno-suaempresa.vercel.app`.
- **Domínio próprio (ex.: `turno.suaempresa.com.br`):**
  1. Compre o domínio (domínios `.com.br` são registrados no **registro.br**, cerca de R$ 40/ano) ou use um que a empresa já tenha.
  2. Na Vercel, em **Settings → Domains**, clique em **Add Domain** e digite o endereço (ex.: `turno.suaempresa.com.br`).
  3. A Vercel mostra um registro DNS para criar — normalmente um **CNAME** apontando `turno` para `cname.vercel-dns.com`. Crie esse registro no painel de DNS do domínio (no registro.br: **DNS → Editar zona**).
  4. Em alguns minutos (às vezes até algumas horas) a Vercel confirma, ativa o **HTTPS** sozinha e o site passa a abrir no novo endereço.
- As contas e os dados continuam os mesmos, mas cada pessoa precisa **entrar de novo** no endereço novo (o login fica salvo por endereço).

Os dados da Vercel são separados dos dados do seu computador (pasta `dados/`): cada lugar tem as próprias contas e registros.

## Contas de acesso

O painel exige login. Na primeira vez, use "Cadastre-se" na tela de entrada. O sistema aceita no máximo 3 contas (constante `AUTH_MAX_USERS` em `server/auth.mjs`); depois disso o cadastro fica bloqueado. Clique na foto no canto superior direito para trocar a foto de perfil (PNG, JPG, WEBP ou GIF animado, até 4 MB) ou sair.

### Esqueci minha senha

Ao criar a conta, o sistema mostra um código de recuperação (ex.: `K7QM-2XHP-9RTD-4WNB`), que pode ser copiado ou baixado em .txt. Para recuperar a senha, use "Esqueci minha senha" na tela de entrada e informe o usuário, o código e a nova senha. Cada código vale uma vez: depois de usado, o sistema mostra um novo e encerra as sessões abertas dessa conta. Pelo perfil, é possível gerar um novo código (pedindo a senha atual); o anterior deixa de valer. Quem perder a senha e o código precisa ter a conta apagada e se cadastrar de novo.

As contas ficam em `dados/usuarios.json` (senhas guardadas apenas como hash PBKDF2) e as fotos em `dados/avatares/`. Para remover uma conta e liberar a vaga, feche o servidor e apague o usuário correspondente nesse arquivo.

## Dados

A instalação local começa vazia. O sistema cria automaticamente a pasta dados/ e grava arquivos JSON para colaboradores, clientes, janelas de atendimento e almoços. Para fazer backup dos registros locais, feche o servidor e copie toda a pasta dados/, incluindo indice.json.
