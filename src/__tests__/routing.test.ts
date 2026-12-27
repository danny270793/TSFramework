import Axios, { type AxiosResponse } from 'axios'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import {
    BusinessError,
    type MiddlewareCallback,
    type NextCallback,
    type Request,
    Router,
    TSFramework,
} from '..'

const port: number = 8434
const prefixPort: number = 8435
const app: TSFramework = new TSFramework()
const prefixApp: TSFramework = new TSFramework()
let routeRuns: number = 0

beforeAll(() => {
    const logged: Router = new Router()
    const wrapper: MiddlewareCallback = async (
        request: Request,
        next: NextCallback,
    ): Promise<unknown> => {
        const result: unknown = await next(request)
        return { wrapped: result }
    }
    logged.get('/logged', [wrapper], async () => ({ from: 'route' }))

    const shortCircuit: MiddlewareCallback = async (): Promise<unknown> => ({
        from: 'middleware',
    })
    logged.get('/short', [shortCircuit], async () => {
        routeRuns++
        return { from: 'route' }
    })
    logged.get('/silent', [async () => undefined], async () => ({ ok: true }))

    logged.get('/users/me', [], async () => ({ route: 'me' }))
    logged.get('/users/:id', [], async () => ({ route: 'id' }))

    logged.get('/boom', [], async () => {
        throw new Error('secret database password')
    })
    logged.get('/business', [], async () => {
        throw new (class MissingItem extends BusinessError {})('item 7 missing')
    })

    app.set('/api', logged)
    app.run(port)

    const root: Router = new Router()
    root.get('/', [], async () => ({ from: 'root' }))
    const users: Router = new Router()
    users.get('/', [], async () => ({ from: 'users' }))
    prefixApp.set('/api', root)
    prefixApp.set('/api/users', users)
    prefixApp.run(prefixPort)
})

afterAll(() => {
    app.stop()
    prefixApp.stop()
})

function get(path: string, serverPort: number = port): Promise<AxiosResponse> {
    return Axios({
        method: 'get',
        url: `http://127.0.0.1:${serverPort}${path}`,
        validateStatus: () => true,
    })
}

describe('middlewares', () => {
    test('next returns the response of the route', async () => {
        const response: AxiosResponse = await get('/api/logged')
        expect(response.data).toStrictEqual({ wrapped: { from: 'route' } })
    })
    test('a middleware can answer without calling next', async () => {
        routeRuns = 0
        const response: AxiosResponse = await get('/api/short')
        expect(response.data).toStrictEqual({ from: 'middleware' })
        expect(routeRuns).toBe(0)
    })
    test('a middleware that returns nothing gets a 500', async () => {
        const response: AxiosResponse = await get('/api/silent')
        expect(response.status).toBe(500)
    })
})

describe('route matching', () => {
    test('a fixed path wins over a parameter', async () => {
        expect((await get('/api/users/me')).data).toStrictEqual({
            route: 'me',
        })
        expect((await get('/api/users/42')).data).toStrictEqual({
            route: 'id',
        })
    })
    test('the longest prefix wins', async () => {
        expect((await get('/api/users/', prefixPort)).data).toStrictEqual({
            from: 'users',
        })
        expect((await get('/api/', prefixPort)).data).toStrictEqual({
            from: 'root',
        })
    })
})

describe('errors', () => {
    test('a business error is a 422 with its class name', async () => {
        const response: AxiosResponse = await get('/api/business')
        expect(response.status).toBe(422)
        expect(response.data).toStrictEqual({
            type: 'MissingItem',
            error: 'item 7 missing',
        })
    })
    test('other errors hide their message outside DEVELOPMENT', async () => {
        const response: AxiosResponse = await get('/api/boom')
        expect(response.status).toBe(500)
        expect(response.data).toStrictEqual({
            type: 'InternalServerError',
            error: 'Internal server error',
        })
    })
    test('development shows the message and the stacktrace', async () => {
        process.env.APP_MODE = 'DEVELOPMENT'
        try {
            const response: AxiosResponse = await get('/api/boom')
            expect(response.data.error).toBe('secret database password')
            expect(Array.isArray(response.data.stacktrace)).toBe(true)
        } finally {
            delete process.env.APP_MODE
        }
    })
})
