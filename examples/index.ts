
import { TSFramework } from '../src/app/app'
import { usersRouter } from './routes/users'


const port: number = 8000
const app: TSFramework = new TSFramework()
app.set('/api/users', usersRouter)
app.run(port)
