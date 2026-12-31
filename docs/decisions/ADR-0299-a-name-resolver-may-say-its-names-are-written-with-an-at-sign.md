# ADR-0299: A name resolver may say its names are written with an at sign

- **Status:** accepted
- **Date:** 2026-12-30
- **Type:** contract
- **Decided by:** Owner (Spaces names open as `retro@space`, over plain HTTP, and are shown as not secure); AI recommendation for how
- **Relates to:** [ADR-0223](ADR-0223-a-name-resolver-may-answer-addresses-and-be-placed-above-the-built-in-engine.md) (the answer that gives a server's addresses), [ADR-0225](ADR-0225-every-host-is-decided-by-the-orivon-name-resolver-while-the-browser-runs.md) (who decides a host)

## Context

A Spaces name is `retro@space`, `sub.alice@bitcoin` or `@bitcoin`. A URL cannot hold one: `http://retro@space/` is the user `retro` at the
host `space`. A resolver claims namespaces made of a dot and a label, so nothing in a declaration could say that its names look otherwise.

The servers of these names know only the name. The one at `retro@space` answers `Host: retro@space` and closes the connection for any
other host. No certificate authority issues for such a name, so there is no HTTPS to ask for.

## Decision

1. **`NameResolutionIntegration` has an optional `writtenWith: '@'`.** It is taken only beside exactly one namespace that is not `*`, and
   `NAMES_0_3` in `codes`. A resolver that leaves it out is what it was.
2. **A written name opens at a host under that namespace.** `retro@space` is `retro--space.<namespace>`, `sub.alice@bitcoin` is
   `sub.alice--bitcoin.<namespace>`, `@bitcoin` is `bitcoin.<namespace>`. No label may hold two hyphens in a row, so each host stands for one
   name. Each name is an origin of its own; the resolver is asked for the host.
3. **The browser asks the server for the written name.** It opens over HTTP at port 80 with the written name in `Host`, and a redirect to a
   written name is turned back into its host. The page is shown as not secure, and "always use secure connections" asks first.
4. **The address bar shows the name as it is written**, for a page at that plain address only.
5. **One resolver's names are open at a time**: the first in the registry that is on. An update that adds the member asks the person again.

## Alternatives considered

- **A hard-coded rule for Spaces in the browser:** integration code in the core, and nothing for the next name system written this way.
- **A template or a pattern in the declaration:** a resolver could then draw any text over any host. One fixed character keeps the mapping in
  the browser, where it is one-to-one.
- **`retro.space` as the host:** `.space` is a top-level domain of the internet.
- **A URL scheme (`space://`):** a page there has no server of its own, and forms and redirects would need a protocol of their own.
- **Serving the page over HTTPS from the verifier:** the page would read as secure while its bytes crossed the network in the clear.

## Consequences

- Text such as `alice@bitcoin` opens a site when such a resolver is on. An e-mail address has a dot after the `@`, so it is still searched for.
- A page's own script sees the host (`retro--space.<namespace>`), and so does the `Origin` header. A server that compares `Origin` with `Host`
  refuses its own forms.
- Internationalised names, names whose joined label is over 63 characters, IPv6-only servers, WebSockets and HTTPS are not opened.

## Reversibility

Costly once resolvers outside this repository declare it: the hosts are the origins under which a site's storage is kept.
