import type { MiddlewareCallback, NextCallback, Request } from '../../src'

export const LoggerMiddleware: MiddlewareCallback = async (
    request: Request,
    next: NextCallback,
): Promise<unknown> => {
    const start: number = Date.now()
    const result: unknown = await next(request)
    console.log(`${request.method} ${request.url} ${Date.now() - start}ms`)
    return result
}
