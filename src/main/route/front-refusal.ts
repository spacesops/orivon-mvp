// Why a front did not carry a target, as what its opener rejects with: the status the client gets, and the words of the page a plain http request is shown. Pure.

/** The statuses a refusal may use: 407 is left out, since Chromium would answer it by asking for a sign-in. */
export const REFUSAL_STATUS = { 403: 'Forbidden', 404: 'Not Found', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' } as const

/** What `open` rejects with to say why a target is not carried: the status the client gets and, to a plain http request, the reason on the page it is shown, under `title` where it has one of its own. */
export class FrontRefusal extends Error {
  readonly status: keyof typeof REFUSAL_STATUS
  readonly reason: string
  readonly title: string | undefined
  constructor (status: keyof typeof REFUSAL_STATUS, reason: string, title?: string) {
    super(reason)
    this.status = status
    this.reason = reason
    this.title = title
  }
}
