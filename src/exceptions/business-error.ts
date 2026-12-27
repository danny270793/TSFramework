/**
 * Parent of the errors your app throws on purpose, the router answers them with
 * a 422 and the name of the child class as `type`
 */
export class BusinessError extends Error {}
