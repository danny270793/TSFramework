<div align="center">

# TSFramework

**A small TypeScript web framework built on Node's `http` module, made for learning how routing works.**

![NPM Type Definitions](https://img.shields.io/npm/types/%40danny270793%2Ftsframework)
![NPM Version](https://img.shields.io/npm/v/%40danny270793%2Ftsframework)
![NPM Downloads](https://img.shields.io/npm/dy/%40danny270793%2Ftsframework)
![GitHub repo size](https://img.shields.io/github/repo-size/danny270793/TSFramework)
![GitHub code size in bytes](https://img.shields.io/github/languages/code-size/danny270793/TSFramework)
![GitHub commit activity](https://img.shields.io/github/commit-activity/m/danny270793/TSFramework)
![GitHub License](https://img.shields.io/github/license/danny270793/TSFramework)
![GitHub Tag](https://img.shields.io/github/v/tag/danny270793/TSFramework)

</div>

---

Register a route, return an object, and the framework sends it back as JSON:

```ts
usersRouter.get('/:userId', [], async (request: GetRequest<{ userId: string }>) => {
    return { id: request.parameters.userId }
})
```

It has no runtime dependencies. It runs on Node.js.

## Table of contents

- [Features](#features)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Routes](#routes)
- [Requests](#requests)
- [Middlewares](#middlewares)
- [Errors](#errors)
- [Environment](#environment)
- [Development](#development)
- [License](#license)
- [Follow me](#follow-me)

## Features

| | |
|---|---|
| 🛣️ **Routes for every verb** | `get`, `post`, `put`, `patch` and `delete`, with the path as a template such as `/users/:userId`. |
| 🧾 **Typed requests** | Body, url parameters and query string are typed per route. |
| 🔗 **Middlewares** | A chain that runs before each route, and can stop the request early. |
| 🚨 **JSON errors** | Errors become a JSON response with a status code and a `type`. |
| 📦 **No dependencies** | Only what ships with Node.js. |

## Installation

```sh
npm install @danny270793/tsframework
```

## Quick start

Create `index.ts`:

```ts
import { TSFramework, Router, Request, GetRequest } from '@danny270793/tsframework'

const apiRouter: Router = new Router()

apiRouter.get(
    '/users/:user_id/location/:location_id',
    [],
    async (request: GetRequest<{ user_id: string; location_id: string }>) => {
        return request.parameters
    }
)

const app: TSFramework = new TSFramework()
app.set('/api', apiRouter)
app.run(8000)
```

Call it:

```sh
curl http://localhost:8000/api/users/25/location/35
```

```json
{
    "user_id": "25",
    "location_id": "35"
}
```

## Routes

Create one `Router` for each group of routes, then mount it on a prefix with `app.set`. The prefix plus the route path is the full url, so `/users` mounted on `/api` answers at `/api/users`.

```ts
const usersRouter: Router = new Router()

usersRouter.post('/', [], async (request: Request<{ name: string }>) => { /* ... */ })
usersRouter.get('/:userId', [], async (request: GetRequest<{ userId: string }>) => { /* ... */ })
usersRouter.delete('/:userId', [], async (request: GetRequest<{ userId: string }>) => { /* ... */ })

app.set('/api/users', usersRouter)
```

- The method is the function name: `get`, `post`, `put`, `patch` or `delete`.
- The second argument is the list of [middlewares](#middlewares). Use `[]` when there are none.
- A trailing slash does not matter: `/api/users` and `/api/users/` reach the same route.
- A route can return any value. The framework sends it as JSON with status `200`.
- A path can't use the same parameter name twice, for example `/:id/:id`.
- When two paths match, the one with more fixed text wins: `/users/me` beats `/users/:id`.
- When two prefixes match, the longer one wins: a router on `/api/users` is used before one on `/api`. A request that the longer router doesn't have is not passed to the shorter one.

## Requests

Every route receives a `request` with these fields:

| Field | Contains |
|---|---|
| `method` | `GET`, `POST`, ... |
| `url` | The path, without the query string. |
| `parameters` | Values from the path template, `/users/:userId` gives `{ userId }`. |
| `query` | Values from the query string, `?page=2` gives `{ page: '2' }`. A key that repeats is joined with commas. |
| `headers` | The request headers. |
| `body` | The json body, or `{}` when there is none. |

`Request` takes three type parameters, in this order: body, parameters and query. All of them are optional:

```ts
Request<CreateUser>                        // body is CreateUser
Request<CreateUser, { id: string }>        // and parameters are { id }
Request<unknown, { id: string }>           // no body, only parameters
```

For `get` and `delete` routes there is usually no body, so `GetRequest` is a shortcut for that:

```ts
GetRequest<{ userId: string }>             // same as Request<unknown, { userId: string }>
GetRequest<{ userId: string }, { page: string }>   // parameters and query
```

The types describe your code, they don't check the incoming data. If you need the body to be validated, check it inside the route.

## Middlewares

A middleware runs before the route, receives the `request` and a `next` function, and returns what the route would return:

```ts
import { MiddlewareCallback, NextCallback, Request } from '@danny270793/tsframework'

export const LoggerMiddleware: MiddlewareCallback = async (
    request: Request,
    next: NextCallback
): Promise<unknown> => {
    const start: number = Date.now()
    const result: unknown = await next(request)
    console.log(`${request.method} ${request.url} ${Date.now() - start}ms`)
    return result
}
```

Add it to the route, in the order you want it to run:

```ts
usersRouter.get('/:userId', [LoggerMiddleware], async (request) => { /* ... */ })
```

- Call `next(request)` to continue. `next` returns the response of the route, so a middleware can change it.
- To answer the request yourself, return a value without calling `next`: the route is skipped and that value is sent as the response.
- A middleware that returns nothing, without calling `next`, gets a `500`.
- `Request`, `NextCallback` and `MiddlewareCallback` take optional type parameters: `MiddlewareCallback<Body, Response>` when a middleware needs a specific body type, `Request` alone when it doesn't read the body.

## Errors

When a middleware or a route throws, the framework answers with a JSON body:

```json
{
    "type": "UserNotFoundError",
    "error": "user 42 not found"
}
```

There are two kinds of error:

| Thrown | Status | `type` |
|---|---|---|
| A class that extends `BusinessError` | `422` | the class name |
| Anything else | `500` | `InternalServerError` |

Create your own errors on purpose by extending `BusinessError`:

```ts
import { BusinessError } from '@danny270793/tsframework'

export class UserNotFoundError extends BusinessError {}
```

```ts
throw new UserNotFoundError(`user ${userId} not found`)
```

Outside development, other errors say `Internal server error` instead of their message, so internal details don't leak. The real error is still logged on the server.

With `APP_MODE=DEVELOPMENT`, the body shows the real message and also has a `stacktrace` array with the lines of the stack.

## Environment

| Variable | Values | Effect |
|---|---|---|
| `APP_MODE` | `DEVELOPMENT` | Adds `stacktrace` to error responses. |

## Development

Clone the repository and install the dependencies:

```sh
npm install
```

Run the example server with [tsx](https://tsx.is), which restarts when a file changes. tsx does not check types, so use `npm run typecheck` for that:

```sh
npm run start:watch
```

Run the tests with [Vitest](https://vitest.dev). They use ports 8431 to 8433:

```sh
npm test
```

Check the types of the library, the example and the tests:

```sh
npm run typecheck
```

Lint and format with [Biome](https://biomejs.dev):

```sh
npm run lint      # report problems
npm run format    # fix them
```

Build the package into `build/`:

```sh
npm run build
```

The layout of the repository:

```text
src/
    app/          TSFramework, the server that dispatches requests
    routes/       Router, the request types and the middleware types
    exceptions/   BusinessError, the parent of the errors you throw on purpose
examples/         a small app that uses the framework
```

## Releasing

Releases are automatic. You don't edit the version or the changelog by hand.

1. Merge your pull requests to `master`. Use Conventional Commits, for example `feat: add a route` or `fix: keep the query value`. `feat` makes a minor release, `fix` a patch, and `feat!` or a `BREAKING CHANGE:` footer a major one. Those messages become the changelog.
2. release-please keeps a release pull request open. It bumps `version` in `package.json` and adds the changelog section.
3. Merge the release pull request. That creates the tag and the GitHub release.
4. The workflow runs the checks and waits for approval in the `npm` environment. Approve it, and the package is published to npm.

## License

MIT. See [license.md](license.md).

## Follow me

[![YouTube](https://img.shields.io/badge/YouTube-%23FF0000.svg?style=for-the-badge&logo=YouTube&logoColor=white)](https://www.youtube.com/channel/UC5MAQWU2s2VESTXaUo-ysgg)
[![GitHub](https://img.shields.io/badge/github-%23121011.svg?style=for-the-badge&logo=github&logoColor=white)](https://www.github.com/danny270793/)
[![LinkedIn](https://img.shields.io/badge/linkedin-%230077B5.svg?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/danny270793)
[![Website](https://img.shields.io/badge/website-%23000000.svg?style=for-the-badge&logo=githubpages&logoColor=white)](https://danny270793.github.io/)
