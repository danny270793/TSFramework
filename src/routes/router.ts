import type Http from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import { URL, type URLSearchParams } from 'node:url'
import { BusinessError } from '../exceptions/business-error'

export enum HttpVerb {
    GET = 'GET',
    POST = 'POST',
    PUT = 'PUT',
    PATCH = 'PATCH',
    DELETE = 'DELETE',
}

/**
 * Url parameters, query string and headers when no type is given
 */
export type StringMap = { [key: string]: string }

/**
 * The http request representation, all the type parameters are optional
 *
 * @typeParam Body type of the json body
 * @typeParam Params type of the url parameters
 * @typeParam Query type of the query string
 */
export interface Request<
    Body = unknown,
    Params = StringMap,
    Query = StringMap,
> {
    method: string
    url: string
    parameters: Params
    query: Query
    headers: StringMap
    body: Body
}

/**
 * A request without body, for get and delete routes
 */
export type GetRequest<Params = StringMap, Query = StringMap> = Request<
    unknown,
    Params,
    Query
>

export type RouterCallback<
    Body = unknown,
    Res = unknown,
    Params = StringMap,
    Query = StringMap,
> = (request: Request<Body, Params, Query>) => Promise<Res>
export type MiddlewareCallback<Body = unknown, Res = unknown> = (
    request: Request<Body>,
    next: NextCallback<Body, Res>,
) => Promise<Res | undefined>
export type NextCallback<Body = unknown, Res = unknown> = (
    request: Request<Body>,
) => Promise<Res | undefined>

/**
 * Json returned when a middleware or a route throws
 */
export interface ErrorResponse {
    type: string
    error: string
    stacktrace?: string[]
}
export type Endpoint = {
    [prefix: string]: {
        callback: RouterCallback<any, any, any, any>
        middlewares: MiddlewareCallback<any, any>[]
    }
}
export type Endpoints = {
    [method: string]: Endpoint
}

/**
 * Class that handle all http requests and dispatch to specific callback
 */
export class Router {
    /**
     * Dictionary of the callbacks separated by method and prefix
     */
    private endpoints: Endpoints = {
        GET: {},
        POST: {},
        PUT: {},
        PATCH: {},
        DELETE: {},
    }
    urlToRegexp(url: string): RegExp {
        return new RegExp(`^${url.replace(/:\w+/g, '([^/]+)')}$`)
    }
    checkUrlParametersFormat(url: string) {
        const regExp: RegExp = this.urlToRegexp(url)
        const urlRequestedMatches: RegExpMatchArray | null = url.match(regExp)
        if (urlRequestedMatches === null) {
            throw Error(`url "${url}" does not match regexp`)
        }

        const paramenters: string[] = []
        for (
            let index: number = 0;
            index < urlRequestedMatches.length;
            index++
        ) {
            if (index === 0) {
                continue
            }
            const key: string = urlRequestedMatches[index].slice(1)
            if (paramenters.includes(key)) {
                throw Error(
                    `url "${url}" have parameter "${key}" more than once`,
                )
            }
            paramenters.push(key)
        }
    }
    /**
     * Removes the trailing slash so '/users/' and '/users' are the same route,
     * the root path '/' becomes ''
     *
     * @param path path or pathname to normalize
     * @returns the path without the trailing slash
     */
    normalizePath(path: string): string {
        return path.endsWith('/') ? path.slice(0, -1) : path
    }

    setEndpoint(
        method: HttpVerb,
        path: string,
        middlewares: MiddlewareCallback<any, any>[],
        callback: RouterCallback<any, any, any, any>,
    ) {
        const normalized: string = this.normalizePath(path)
        this.checkUrlParametersFormat(normalized)

        this.endpoints[method][normalized] = {
            callback,
            middlewares,
        }
    }
    /**
     * Register a callback to specific path for get methods
     *
     * @param path path to register the callback
     * @param middlewares executed before the callback
     * @param callback callback executen when request is received
     */
    get<Params = StringMap, Query = StringMap, Res = unknown>(
        path: string,
        middlewares: MiddlewareCallback<any, any>[],
        callback: RouterCallback<unknown, Res, Params, Query>,
    ) {
        this.setEndpoint(HttpVerb.GET, path, middlewares, callback)
    }
    /**
     * Register a callback to specific path for post methods
     *
     * @param path path to register the callback
     * @param middlewares executed before the callback
     * @param callback callback executen when request is received
     */
    post<Body = unknown, Res = unknown, Params = StringMap, Query = StringMap>(
        path: string,
        middlewares: MiddlewareCallback<any, any>[],
        callback: RouterCallback<Body, Res, Params, Query>,
    ) {
        this.setEndpoint(HttpVerb.POST, path, middlewares, callback)
    }
    /**
     * Register a callback to specific path for patch methods
     *
     * @param path path to register the callback
     * @param middlewares executed before the callback
     * @param callback callback executen when request is received
     */
    patch<Body = unknown, Res = unknown, Params = StringMap, Query = StringMap>(
        path: string,
        middlewares: MiddlewareCallback<any, any>[],
        callback: RouterCallback<Body, Res, Params, Query>,
    ) {
        this.setEndpoint(HttpVerb.PATCH, path, middlewares, callback)
    }
    /**
     * Register a callback to specific path for put methods
     *
     * @param path path to register the callback
     * @param middlewares executed before the callback
     * @param callback callback executen when request is received
     */
    put<Body = unknown, Res = unknown, Params = StringMap, Query = StringMap>(
        path: string,
        middlewares: MiddlewareCallback<any, any>[],
        callback: RouterCallback<Body, Res, Params, Query>,
    ) {
        this.setEndpoint(HttpVerb.PUT, path, middlewares, callback)
    }
    /**
     * Register a callback to specific path for delete methods
     *
     * @param path path to register the callback
     * @param middlewares executed before the callback
     * @param callback callback executen when request is received
     */
    delete<Params = StringMap, Query = StringMap, Res = unknown>(
        path: string,
        middlewares: MiddlewareCallback<any, any>[],
        callback: RouterCallback<unknown, Res, Params, Query>,
    ) {
        this.setEndpoint(HttpVerb.DELETE, path, middlewares, callback)
    }

    /**
     * Parses the query as a dictionary, repeated keys are joined with a comma
     *
     * @param searchParams the query of the url
     * @returns the query as a dictionary
     */
    parseQuery(searchParams: URLSearchParams): StringMap {
        const query: StringMap = {}
        searchParams.forEach((_, key: string) => {
            query[key] = searchParams.getAll(key).join(',')
        })
        return query
    }

    /**
     * Parses the headers as a dictionary
     *
     * @param incomingHttpHeaders the headers incoming
     * @returns the headers as a dictionary
     */
    parseHeaders(incomingHttpHeaders: IncomingHttpHeaders): {
        [key: string]: string
    } {
        const headers: { [key: string]: string } = {}
        Object.keys(incomingHttpHeaders).map(
            (key) => (headers[key] = `${incomingHttpHeaders[key]}`),
        )
        return headers
    }

    /**
     * Parses the body as a json
     *
     * @param request the incoming http request
     * @returns the body as a json
     */
    parseBody(request: Http.IncomingMessage): Promise<any> {
        return new Promise<string>((resolve, reject) => {
            const bodyParts: any = []
            request.on('data', (chunk) => bodyParts.push(chunk))
            request.on('end', () => {
                const body: string = Buffer.concat(bodyParts).toString()
                try {
                    resolve(body === '' ? {} : JSON.parse(body))
                } catch (error) {
                    reject(error)
                }
            })
        })
    }

    /**
     * Extract the parameters embedded in the url `/url/:parameter`
     *
     * @param urlAvailable template defined in route.<method>('urlAvailable', callback)
     * @param urlRequested url received in http request
     * @returns the url embedded parameters
     */
    parseParameters(
        urlAvailable: string,
        urlRequested: string,
    ): { [key: string]: string } {
        const regExp: RegExp = this.urlToRegexp(urlAvailable)
        const urlRequestedMatches: RegExpMatchArray | null =
            urlRequested.match(regExp)
        const urlAvailableMatches: RegExpMatchArray | null =
            urlAvailable.match(regExp)

        if (urlRequestedMatches === null || urlAvailableMatches === null) {
            throw new Error('error parsing url paramenters')
        }

        const paramenters: { [key: string]: string } = {}
        for (
            let index: number = 0;
            index < urlRequestedMatches.length;
            index++
        ) {
            if (index === 0) {
                continue
            }
            const key: string = urlAvailableMatches[index].slice(1)
            const value: string = urlRequestedMatches[index]
            paramenters[key] = value
        }
        return paramenters
    }

    /**
     * Runs the middlewares in order. The last step is the route callback, so
     * when a middleware calls `next` it receives the response of the route
     *
     * @param request the request to pass along the chain
     * @param middlewares middlewares still to run
     * @param callback the route callback, run after the last middleware
     * @returns the response of the first middleware that returns one, or of the route
     */
    runChain(
        request: Request<any>,
        middlewares: MiddlewareCallback<any, any>[],
        callback: RouterCallback<any, any, any, any>,
        index: number = 0,
    ): Promise<unknown> {
        const middleware: MiddlewareCallback<any, any> | undefined =
            middlewares[index]
        if (middleware === undefined) {
            return callback(request)
        }
        return middleware(request, (newRequest: Request<any>) =>
            this.runChain(newRequest, middlewares, callback, index + 1),
        )
    }

    /**
     * Counts the parts of a route that are fixed text, so `/users/me` is more
     * specific than `/users/:id`
     *
     * @param template route path, e.g. `/users/:id`
     * @returns the number of parts that are not parameters
     */
    specificity(template: string): number {
        return template
            .split('/')
            .filter((part: string) => part !== '' && !part.startsWith(':'))
            .length
    }

    /**
     * Answer with the error as json: a BusinessError is a 422 with the name of
     * its class as type, anything else is a 500. The stacktrace is only added
     * when the APP_MODE environment variable is DEVELOPMENT
     *
     * @param error what the middleware or the callback threw
     * @param response object to send http responses
     */
    sendError(error: unknown, response: Http.ServerResponse) {
        const isBusinessError: boolean = error instanceof BusinessError
        const isDevelopment: boolean = process.env.APP_MODE === 'DEVELOPMENT'
        const message: string =
            error instanceof Error ? error.message : String(error)
        const body: ErrorResponse = {
            type:
                error instanceof BusinessError
                    ? error.constructor.name
                    : 'InternalServerError',
            error:
                isBusinessError || isDevelopment
                    ? message
                    : 'Internal server error',
        }
        if (isDevelopment) {
            const stack: string =
                error instanceof Error ? (error.stack ?? '') : ''
            body.stacktrace = stack
                .split('\n')
                .map((line: string) => line.trim())
                .filter((line: string) => line.startsWith('at '))
        }
        response.writeHead(isBusinessError ? 422 : 500, {
            'Content-Type': 'application/json',
        })
        response.end(JSON.stringify(body, null, 4))
    }

    /**
     * Execute the callback for the select prefix and request
     *
     * @param endpoints dictionary of callbacks that matches the method
     * @param prefix prefix assigned to the router
     * @param request incomming http request
     * @param response object to send http responses
     * @returns
     */
    async execute(
        endpoints: Endpoint,
        prefix: string,
        request: Http.IncomingMessage,
        response: Http.ServerResponse,
    ) {
        if (request.url === undefined) {
            throw new Error('missung url in http request')
        }
        if (request.method === undefined) {
            throw new Error('missung method in http request')
        }
        const method: string = request.method

        // request.url only has the path and query, the host is a placeholder
        const parsedUrl: URL = new URL(`http://localhost${request.url}`)
        const pathname: string = this.normalizePath(parsedUrl.pathname)

        const matches: string[] = Object.keys(endpoints).filter((endpoint) => {
            const available: string = `${prefix}${endpoint}`
            const regexp: string = `^${available.replace(/:\w+/g, '([^/]+)')}$`
            return pathname.match(regexp) !== null
        })
        const bestSpecificity: number = Math.max(
            ...matches.map((endpoint: string) => this.specificity(endpoint)),
        )
        const keys: string[] = matches.filter(
            (endpoint: string) =>
                this.specificity(endpoint) === bestSpecificity,
        )
        if (keys.length !== 1) {
            console.error(`not found endpoint to url "${pathname}"`)
            response.writeHead(404)
            response.end()
            return
        }

        try {
            const body: string = await this.parseBody(request)
            const key: string = keys[0]

            const frameworkRequest: Request<any> = {
                method: method,
                url: pathname,
                parameters: this.parseParameters(`${prefix}${key}`, pathname),
                headers: this.parseHeaders(request.headers),
                query: this.parseQuery(parsedUrl.searchParams),
                body,
            }

            const result: unknown = await this.runChain(
                frameworkRequest,
                endpoints[key].middlewares,
                endpoints[key].callback,
            )
            if (result === undefined) {
                throw new Error(`no response for "${pathname}"`)
            }
            response.setHeader('Content-Type', 'application/json')
            response.write(JSON.stringify(result, null, 4))
            response.end()
        } catch (error) {
            console.error(error)
            this.sendError(error, response)
        }
    }

    /**
     * Find the right callback for the prefix and request and execute it
     *
     * @param prefix prefix assigned to the router
     * @param request incomming http request
     * @param response object to send http responses
     * @returns
     */
    async enroute(
        prefix: string,
        request: Http.IncomingMessage,
        response: Http.ServerResponse,
    ) {
        const method: string | undefined = request.method
        if (method === undefined) {
            console.error('method of the request not defined')
            response.writeHead(500)
            response.end()
            return
        }

        if (Object.keys(this.endpoints[method]).length === 0) {
            console.error(`invalid http method "${method}"`)
            response.writeHead(405)
            response.end()
            return
        }

        await this.execute(this.endpoints[method], prefix, request, response)
    }
}
