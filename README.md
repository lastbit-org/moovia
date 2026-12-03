# Moovia

Descubra filmes e séries, veja trailers, elenco e onde assistir, e organize sua própria lista de "ver depois" e "já assisti".

O Moovia é um monorepo com um frontend em React e um backend em Fastify que funciona como proxy seguro para a API do [TMDB](https://www.themoviedb.org/). Assim, a chave da API nunca fica exposta no navegador.

## Funcionalidades

- **Início** com destaques em carrossel (trailer em um clique), em alta hoje/na semana, populares, nos cinemas, em breve, aclamados e séries no ar
- **Explorar filmes e séries** com filtros combináveis: gênero (vários), ordenação, ano, nota mínima e **serviço de streaming no Brasil** (Netflix, Prime Video, Max...), com rolagem infinita e filtros salvos na URL
- **Busca com sugestões ao vivo** no cabeçalho (atalho `/` ou `Ctrl+K`, navegação por teclado), página de busca por tipo (tudo, filmes, séries, pessoas) e buscas recentes
- **Detalhes** de filmes e séries: classificação indicativa, elenco com fotos, equipe principal, onde assistir no Brasil, trailers e vídeos, temporadas e episódios, coleção do filme, recomendações, informações e palavras-chave
- **Pessoas**: biografia, "conhecido por" e filmografia completa (filmes e séries), filtrável por função
- **Listas curadas** (ex.: "Filmes mais assistidos", top 100): ranking ou grade, progresso de quantos você já viu, filtros (vistos/não vistos), ordenação, busca na lista e "Sortear um que não vi". Novas listas são adicionadas em `frontend/src/data/lists.ts`
- **Minha lista**: "Quero ver" e "Já vi", nota pessoal em estrelas, filtros, ordenação, estatísticas, "Sortear" um título, exportar/importar backup e "Desfazer" em cada ação
- **Validação de usuários**: o catálogo é público, mas "Minha lista" e as marcações exigem login com Google e aprovação de um administrador. Contas novas ficam pendentes e são liberadas automaticamente após a aprovação
- **Comentários** em filmes e séries: leitura pública; contas aprovadas comentam, editam e excluem os próprios comentários, com marcação de spoiler (texto borrado até o leitor revelar). Admins podem remover qualquer comentário
- **Painel de admin** (`/admin`): lista de cadastros com filtros por status, busca, aprovação/rejeição individual ou em lote e "Desfazer"
- Conteúdo em português (pt-BR), tema claro e escuro, layout responsivo com barra de navegação inferior no celular
- Backend com cache em memória, compressão, rate limit, CORS restrito e headers de segurança (Helmet)

## Stack

| Camada   | Tecnologias                                                  |
| -------- | ------------------------------------------------------------ |
| Frontend | React 19, TypeScript, Vite, React Router 7, TanStack Query, Firebase |
| Backend  | Node.js, Fastify 5, TypeScript, Axios                        |
| Infra    | Docker, Nginx, GitHub Actions, Google Cloud Run              |

## Estrutura

```
.
├── backend/              # API Fastify (proxy do TMDB)
│   └── src/
│       ├── routes/       # media (filmes/séries/gêneros/coleções) e misc (busca, trending, pessoas)
│       ├── services/     # cliente do TMDB com cache
│       └── lib/          # cache, validação e respostas HTTP
├── frontend/             # SPA React
│   └── src/
│       ├── pages/        # Home, Explorar, Detalhes, Pessoa, Busca, Minha lista
│       ├── components/
│       ├── context/      # Auth, Theme, Toast e Trailer
│       ├── api/          # cliente HTTP e queries (TanStack Query)
│       ├── lib/          # biblioteca pessoal, formatação, imagens, Firebase
│       └── styles/       # design system em CSS puro
├── docker-compose.yml
└── .github/workflows/    # deploy do backend e do frontend
```

## Pré-requisitos

- Node.js 20 ou superior
- [pnpm](https://pnpm.io/)
- Uma chave de API do [TMDB](https://www.themoviedb.org/settings/api)
- Um projeto no [Firebase](https://console.firebase.google.com/) com o login Google habilitado

## Como rodar localmente

1. Instale as dependências:

   ```bash
   pnpm install
   pnpm --dir backend install
   pnpm --dir frontend install
   ```

2. Configure as variáveis de ambiente:

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Preencha `TMDB_API_KEY` em `backend/.env` e as variáveis `VITE_FIREBASE_*` em `frontend/.env`.

3. Inicie backend e frontend juntos:

   ```bash
   pnpm dev
   ```

   - Frontend: http://localhost:5173
   - Backend: http://localhost:3001

## Variáveis de ambiente

**Backend** (`backend/.env`)

| Variável       | Descrição                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------ |
| `TMDB_API_KEY` | Chave da API do TMDB                                                                       |
| `PORT`         | Porta do servidor (padrão `3001`)                                                          |
| `CORS_ORIGIN`  | Origens permitidas, separadas por vírgula. Obrigatória em produção; sem ela, só localhost  |
| `ADMIN_EMAILS` | E-mails dos administradores, separados por vírgula                                         |
| `FIREBASE_PROJECT_ID` | ID do projeto Firebase                                                              |
| `FIREBASE_SERVICE_ACCOUNT` | JSON (ou base64) de uma conta de serviço do Firebase. Opcional no Cloud Run, que usa a conta de serviço do próprio serviço |

**Frontend** (`frontend/.env`)

| Variável                            | Descrição                                |
| ----------------------------------- | ---------------------------------------- |
| `VITE_API_URL`                      | URL do backend (ex.: `http://localhost:3001`) |
| `VITE_FIREBASE_API_KEY`             | Configuração do Firebase                 |
| `VITE_FIREBASE_AUTH_DOMAIN`         | Configuração do Firebase                 |
| `VITE_FIREBASE_PROJECT_ID`          | Configuração do Firebase                 |
| `VITE_FIREBASE_STORAGE_BUCKET`      | Configuração do Firebase                 |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Configuração do Firebase                 |
| `VITE_FIREBASE_APP_ID`              | Configuração do Firebase                 |

## Validação de usuários

O backend usa o Firebase Admin SDK para verificar o login, gravar os comentários no **Firestore** (`media/{movie:603}/comments`) e guarda o status de cada conta (`pending`, `approved`, `rejected`) nos *custom claims* do Firebase Auth, sem banco de dados extra.

- **Local**: em *Firebase Console › Configurações do projeto › Contas de serviço*, gere uma chave e use o JSON em `FIREBASE_SERVICE_ACCOUNT` (ou aponte `GOOGLE_APPLICATION_CREDENTIALS` para o arquivo).
- **Cloud Run**: dê à conta de serviço do backend o papel **Firebase Authentication Admin** (`roles/firebaseauth.admin`) no projeto Firebase e defina `ADMIN_EMAILS` e `FIREBASE_PROJECT_ID`.
- **Firestore**: crie o banco em *Firebase Console › Firestore Database* (modo produção). O app só acessa o Firestore pelo backend, então as regras padrão, que negam acesso direto do navegador, podem ficar como estão.
- Sem credenciais, o backend registra um aviso: a validação fica desligada (quem fizer login usa "Minha lista" normalmente) e a seção de comentários não aparece.
- Administradores são sempre aprovados e precisam ter o e-mail verificado (contas Google já são).

> As listas pessoais ficam no navegador (localStorage). O bloqueio impede o uso pela interface, mas não é uma barreira de segurança sobre esses dados locais.

## Docker

Com as variáveis `TMDB_API_KEY` e `VITE_FIREBASE_*` exportadas no ambiente:

```bash
docker compose up --build
```

- Frontend: http://localhost
- Backend: http://localhost:3001

As credenciais do Firebase são injetadas no build do frontend como Docker secrets.

## API

Todas as rotas ficam sob `/api`, aceitam apenas `GET` e retornam conteúdo em pt-BR por padrão (`?language=` para mudar).

| Rota                                                   | Descrição                                                             |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| `/api/movies/{popular,top_rated,now_playing,upcoming}` | Listas de filmes (`?page=`)                                           |
| `/api/tv/{popular,top_rated,on_the_air,airing_today}`  | Listas de séries (`?page=`)                                           |
| `/api/{movies,tv}/discover`                            | Descoberta com `genres`, `sort`, `year`, `min_rating`, `providers`    |
| `/api/{movies,tv}/trending`                            | Em alta por tipo (`?time_window=day\|week`)                           |
| `/api/{movies,tv}/providers`                           | Serviços de streaming disponíveis no Brasil                           |
| `/api/movies/:id`, `/api/tv/:id`                       | Detalhes completos (créditos, vídeos, recomendações, onde assistir)   |
| `/api/tv/:id/season/:season`                           | Episódios de uma temporada                                            |
| `/api/{movies,tv}/batch?ids=1,2,3`                     | Resumo de vários títulos de uma vez (máx. 100), na ordem pedida       |
| `/api/collection/:id`                                  | Filmes de uma coleção                                                 |
| `/api/person/:id`                                      | Pessoa + filmografia combinada (filmes e séries)                      |
| `/api/genres/{movie,tv}`                               | Gêneros                                                               |
| `/api/search?q=&type=multi\|movie\|tv\|person`          | Busca                                                                 |
| `/api/trending`                                        | Em alta (filmes e séries)                                             |
| `/api/health`                                          | Health check                                                          |
| `/api/comments/{movie,tv}/:id`                         | Comentários (`GET` público; `POST` exige conta aprovada; `PATCH`/`DELETE` em `/:commentId` para autor ou admin) |
| `/api/me`                                              | Status da conta logada (requer `Authorization: Bearer <token>`)       |
| `/api/admin/users`                                     | Lista de usuários e contagens (somente admins)                        |
| `PATCH /api/admin/users/:uid`                          | Altera o status: `{ "status": "approved" \| "rejected" \| "pending" }` |

Respostas da TMDB ficam em cache em memória (10 min para listas, 1 h para detalhes, 24 h para gêneros) e são enviadas com `Cache-Control` público. O rate limit é de 300 requisições por minuto por IP em produção.

## Scripts

Na raiz:

| Comando             | Ação                                  |
| ------------------- | ------------------------------------- |
| `pnpm dev`          | Sobe backend e frontend em paralelo   |
| `pnpm dev:backend`  | Sobe só o backend                     |
| `pnpm dev:frontend` | Sobe só o frontend                    |

Em `frontend/`: `build`, `lint`, `preview`. Em `backend/`: `build`, `start`.

## Deploy

Os workflows em [.github/workflows](.github/workflows) publicam backend e frontend no Google Cloud Run a cada push na `main` que altere `backend/**` ou `frontend/**`, respectivamente. A autenticação usa Workload Identity Federation.

## Créditos

Dados e imagens fornecidos pelo [TMDB](https://www.themoviedb.org/). Este produto usa a API do TMDB, mas não é endossado nem certificado por ele.
