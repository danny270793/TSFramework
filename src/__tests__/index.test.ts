import Axios, { AxiosResponse } from 'axios'
import { describe, expect, test } from 'vitest'
import { Request } from '..'
import { useApp } from './helpers'

const port: number = 8431
useApp(port)

describe('check base of web server', () => {
    test('url should exists', async () => {
        /* eslint-disable @typescript-eslint/no-explicit-any */
        const response: AxiosResponse<Request<any>> = await Axios({
            method: 'get',
            url: `http://127.0.0.1:${port}/api/users`,
        })
        expect(response.status).toBe(200)
    })
    test('url should not exists', async () => {
        await expect(
            Axios({
                method: 'get',
                url: `http://127.0.0.1:${port}/api/non-users`,
            })
        ).rejects.toMatchObject({ response: { status: 404 } })
    })
    test('method should not exists', async () => {
        await expect(
            Axios({
                method: 'delete',
                url: `http://127.0.0.1:${port}/api/users`,
            })
        ).rejects.toMatchObject({ response: { status: 405 } })
    })
    test('parse invalid requests', async () => {
        await expect(
            Axios({
                method: 'non-existing-method',
                url: `http://127.0.0.1:${port}/api/users`,
            })
        ).rejects.toMatchObject({ response: { status: 400 } })
    })
})
