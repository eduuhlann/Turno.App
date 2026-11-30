# Turno

## Executar no computador

Instale o Node.js 22 ou 24 com npm. Extraia o ZIP e abra um terminal na pasta Turno, onde está o arquivo package.json.

```sh
npm install
npm run dev -- --host 127.0.0.1
```

Abra o endereço local exibido no terminal. Mantenha o terminal aberto durante o uso. Pressione Ctrl+C para encerrar.

## Dados

A instalação local começa vazia. O sistema cria automaticamente a pasta dados/ e grava arquivos JSON para colaboradores, clientes, janelas de atendimento e almoços. Para fazer backup dos registros locais, feche o servidor e copie toda a pasta dados/, incluindo indice.json.
