# cloud-asset-s3-frontend

Administration dashboard of cloud-asset-s3, the media asset management, optimization, and delivery platform for images and video.

> Work in progress: for now it has what every screen shares, and only shows in which environment it runs.

> This repository is public. It holds no keys, addresses, domains or client names, and that includes the tests and `.env.example`.

## Requirements

git, and [pnpm](https://pnpm.io) in the version set by `packageManager` in `package.json`. pnpm downloads the version of Node.js of `devEngines` if it is missing.

The tests need Google Chrome, so they run on your machine: the container that `make up` starts does not have it. Docker is only needed for the [image](#image), and to start it with the API.

## Development

To start it with the API, clone [cloud-asset-s3-backend](https://github.com/doctagrouparg/cloud-asset-s3-backend) next to this folder: its `make up` also starts the dashboard, at http://admin.localhost. To start it alone:

```bash
pnpm install
cp .env.example .env
pnpm run dev
```

The dashboard answers at http://localhost:3001. When a change is saved, the browser shows it on its own.

| Command               | What it does                                                                          |
| --------------------- | ------------------------------------------------------------------------------------- |
| `pnpm run dev`        | Starts the dashboard and watches the code                                             |
| `pnpm run lint`       | Checks format and code, and that nobody edited the [API client](#requests-to-the-api) |
| `pnpm run lint:fix`   | Fixes what can be fixed automatically                                                 |
| `pnpm run typecheck`  | Checks types                                                                          |
| `pnpm run api`        | Generates the API client again                                                        |
| `pnpm test`           | Compiles, and tests the result and the components in Chrome                           |
| `pnpm run test:image` | Builds the Docker image and tests it                                                  |
| `pnpm run build`      | Compiles to `.next/`                                                                  |

After a `git pull`, run `pnpm install`. If `.env.example` has new variables, copy them to your `.env`.

Direct dependencies use exact versions, and `pnpm-lock.yaml` is always committed.

## Environment variables

The server checks them when it starts. If one is missing or is not valid, it says which one and ends.

| Variable           | What it is                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `APP_ENV`          | Where it runs: `local`, `develop`, `staging` or `production`                                               |
| `API_INTERNAL_URL` | The API, for the server of the dashboard. The browser does not use this address                            |
| `MEDIA_URL`        | Where the images and the videos come from                                                                  |
| `APP_VERSION`      | The version that the [logs](#logs) show. Nobody sets it here: the image has it since it is [built](#image) |

The same image has to work in every environment, so no value can be left fixed when it is compiled:

- The pages read them with `await getEnv()`, from `config/env.ts`. With it, Next.js makes the page again for each request.
- `pnpm run lint` rejects `process.env` anywhere else.
- No variable starts with `NEXT_PUBLIC_`: Next.js writes the value of those in the code when it compiles. If a component of the browser needs one, its page gives it as a property.

## Screens

A new section needs two things:

1. Its page, in `app/(dashboard)/`. What is in there has the menu and the header around it.
2. Its line in `components/menu.tsx`. If the address does not exist, it does not compile.

The states that every screen shares are already made, in `components/`:

| When                                     | What to use                                                          |
| ---------------------------------------- | -------------------------------------------------------------------- |
| There is nothing yet                     | `EmptyState`                                                         |
| It is loading                            | `LoadingState`, with a `Skeleton` of the same size as what is coming |
| A request failed                         | `ErrorState`, which receives the error as it came                    |
| The person arrived without permission    | `NoPermissionState`                                                  |
| The session expired                      | `SessionExpiredState`                                                |
| The action cannot be undone              | `ConfirmAction`                                                      |
| Somebody else changed it in the meantime | `ChangedByOtherState`                                                |

`tests/components/sample.tsx` has all of them in one screen. Some things to know:

- A form is sent with `onSubmit`. With `action`, React empties it when it ends, also if it failed.
- The dates are shown with `formatDate()`, from `lib/dates.ts`: always in the time of Argentina.
- If a page fails in the server, the code that the person sees is in the [logs](#logs), with the reason.

## Requests to the API

`api/client.ts` has a function for each route of the API, with the types of what it receives and answers. [Orval](https://orval.dev) generates it from the contract that the API publishes, and nobody edits it. A screen only calls the function:

```ts
const { data } = await getAuthSession();
```

The browser calls `/api`, in the same address as the dashboard, and Nginx takes it to the API.

What every request shares is in `lib/request.ts`, so no screen has to do it:

- The session goes in its cookie, which the browser sends on its own. The code cannot read it.
- Every change has the `X-CSRF-Token` header. The token comes with the answer of the sign in and of `getAuthSession()`, and it is only kept in memory: after loading the page, ask for the session before changing anything.
- If the API answers with an error, it throws an `ApiError`, with its code, its message and its `requestId`. `details` says which field is wrong, and `retryAfter` how many seconds to wait.
- If there is no answer in 15 seconds, or it is cut, it throws a `ConnectionError`. `ErrorState` shows both.

Some things to know:

- To stop a request when the screen is closed, give it a `signal`, as with `fetch`. That is not an error of the ones above.
- The list of values of an answer, like the role of a user, can grow: the API can send one that the type does not have.
- The server of the dashboard does not go through Nginx. From there, give the function `baseUrl`, with `API_INTERNAL_URL`, and the cookie of the person in `headers`.

To move to another version of the API, change it in `orval.config.ts` and run `pnpm run api`. If a screen uses something that is not there any more, `pnpm run typecheck` says where.

## Logs

In the image, every line is a JSON, like the ones of the API:

```json
{
  "level": "error",
  "time": "2026-12-25T15:04:05.678Z",
  "service": "dashboard",
  "version": "develop-aabb001-152",
  "requestId": "…",
  "path": "/",
  "err": { "type": "TypeError", "message": "fetch failed", "stack": "…", "digest": "2440644437" },
  "msg": "fetch failed"
}
```

When a page fails, the code that it shows is the `digest` of its line, which says why. All the lines of a request have the same `requestId`. The ones that do not come from a request have an ID for each time that the server starts.

- To log something from the server, use `console`. `logs/start.ts` takes all that it prints, and also what Next.js prints. With `pnpm run dev` it stays as plain text.
- `logs/hide-secrets.ts` hides the passwords, keys, tokens, cookies, emails and file names, by the name of the property that has them or by their shape. So the data goes apart from the text, as in `console.error("Cannot open it", { fileName })`. It is the same file as in the API: what changes in one has to change in the other.
- The log has the path of the page, without what goes after the `?`. A link with a token has it after the `#`, which the browser does not send to any server.

## Components

The components of [shadcn/ui](https://ui.shadcn.com) are copied to `components/ui/`, and from then on they are code of the dashboard. To add one:

```bash
pnpm dlx shadcn@4.24.1 add button
pnpm run lint:fix
```

Always use that version: the styles that its components need, in `app/shadcn.css`, come from it too.

## Structure

| Folder           | What goes in it                                                             |
| ---------------- | --------------------------------------------------------------------------- |
| `app/`           | Routes, and the styles of the whole dashboard                               |
| `features/`      | One folder for each section: its screens, its forms and its requests        |
| `components/`    | What every screen shares: the menu, the header and the states               |
| `components/ui/` | Components of shadcn/ui                                                     |
| `lib/`           | Functions that any screen can use, like the ones for dates and requests     |
| `config/`        | Environment variables                                                       |
| `logs/`          | What starts the server in the image, and turns all that it prints into JSON |
| `api/`           | [API client](#requests-to-the-api). It is generated, and nobody edits it    |
| `tests/`         | Tests of the dashboard as a whole, and of what every screen shares          |

## Image

```bash
docker build --tag cloud-asset-s3-frontend .
docker run --rm --env-file .env --publish 3001:3000 cloud-asset-s3-frontend
```

It runs as `node`, a user without privileges that cannot change the code. To change a variable, start another container: the image is the same.

To build it with the version that its logs show, add `--build-arg APP_VERSION=…`. Without it, they say `unknown`.

## Branches

| Branch          | Use                                   | Enters through                                                             |
| --------------- | ------------------------------------- | -------------------------------------------------------------------------- |
| `develop`       | Latest finished work                  | Squash, from `feature/CAS3-ID-description` or `bugfix/CAS3-ID-description` |
| `release/X.Y.0` | One version. It leaves from `develop` | Squash, from `bugfix/CAS3-ID-description`                                  |
| `staging`       | The version that is being validated   | Merge commit, from `release/X.Y.0`                                         |
| `master`        | Released versions                     | Merge commit, from `release/X.Y.0`                                         |

- Nothing is pushed directly to any of them.
- The pull request title starts with `feat`, `fix`, `refactor`, `test`, `docs` or `chore`. It becomes the commit message on `develop`.
- A hotfix, `hotfix/CAS3-ID-description`, leaves from `master` and only carries the correction. It goes into `develop` first and, once it was tested there, into `master` and `staging`: always with a merge commit.
- A version is a `vX.Y.Z` tag on `master`. Once published, it is never moved or deleted: a mistake is fixed in the next version.
- After each version, `master` is merged into `develop`.

The checks come from [platform-cicd](https://github.com/doctagrouparg/platform-cicd) and are required to merge into these branches.

## License

`UNLICENSED`. The code can be read, but no permission is granted to use it.
