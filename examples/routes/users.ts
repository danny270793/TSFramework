import { randomUUID } from 'node:crypto'
import { type GetRequest, type Request, Router } from '../../src'
import { type User, users } from '../entities/user'
import { UserNotFoundError } from '../exceptions/user-not-found'
import { LoggerMiddleware } from '../middlewares/logger'
import type { CreateUserRequest } from '../requests/create-user'
import type { UserCreated } from '../responses/user-created'

export const usersRouter: Router = new Router()

interface GetUser {
    userId: string
}

usersRouter.get(
    '/:userId',
    [LoggerMiddleware],
    async (request: GetRequest<GetUser>): Promise<User> => {
        const userFound: User | undefined = users.find(
            (user: User) => user.id === request.parameters.userId,
        )
        if (userFound === undefined) {
            throw new UserNotFoundError(
                `user ${request.parameters.userId} not found`,
            )
        }
        return userFound
    },
)

usersRouter.post(
    '/',
    [LoggerMiddleware],
    async (request: Request<CreateUserRequest>): Promise<UserCreated> => {
        const user: User = {
            id: randomUUID(),
            name: request.body.name,
            createdAt: Date.now(),
        }
        users.push(user)

        return user
    },
)

interface DeleteUser {
    userId: string
}

usersRouter.delete(
    '/:userId',
    [LoggerMiddleware],
    async (request: Request<unknown, DeleteUser>): Promise<User> => {
        const index: number = users.findIndex(
            (user: User) => user.id === request.parameters.userId,
        )
        if (index === -1) {
            throw new UserNotFoundError(
                `user ${request.parameters.userId} not found`,
            )
        }
        const [removed] = users.splice(index, 1)

        return removed
    },
)
