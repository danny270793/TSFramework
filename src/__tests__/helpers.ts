import { afterAll, beforeAll } from 'vitest'
import { TSFramework, Router, Request } from '..'

export function randomDictionary(quantity: number): { [key: string]: string } {
    const dictionary: { [key: string]: string } = {}
    for (let index: number = 0; index < quantity; index++) {
        dictionary[`key${index}`] = `${Math.random()}`
    }
    return dictionary
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function echo(request: Request<any>): Promise<Request<any>> {
    return request
}

function createApp(): TSFramework {
    const apiRouter: Router = new Router()
    const paths: string[] = [
        '/users',
        '/users/:id',
        '/users/:user_id/location/:location_id',
    ]
    for (const path of paths) {
        apiRouter.get(path, [], echo)
        apiRouter.post(path, [], echo)
    }

    const app: TSFramework = new TSFramework()
    app.set('/api', apiRouter)

    return app
}

/**
 * Runs the test app while the tests of a file run. Test files run in parallel,
 * so each one needs its own port
 */
export function useApp(port: number) {
    const app: TSFramework = createApp()

    beforeAll(() => {
        app.run(port)
    })

    afterAll(() => {
        app.stop()
    })
}
