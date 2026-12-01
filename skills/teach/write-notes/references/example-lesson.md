# Example lessons

Two excerpts from lesson notes, one per form. Every claim names the real origin, header, or request it is about.

<example form="derived">

Objective: explain why the browser blocks the dashboard from reading the API's response, and which header lets it.

## Starting facts: the browser holds credentials and runs strangers' code

You are building a dashboard at `https://dashboard.example` that reads data from `https://api.example`. Two facts about the browser shape everything that follows:

1. It runs scripts from every page the user opens, including pages you do not trust.
2. It can attach the user's cookies for `api.example` to any request sent to `api.example`, whichever page's script sent it.

## The problem: any page could read the user's data

Put the two facts together. A script on `https://evil.example` sends a request to `https://api.example/account`; the browser attaches the user's cookies; the API sees a logged-in user and returns private data. If the script could read that response, every page the user visits could read every site the user is logged in to.

## The default rule follows: only the same origin may read

The browser is the only party that holds both the response and the script, so the browser must decide who may read. It draws the line at the origin, the scheme, host, and port that loaded the script: a script may read responses only from its own origin. This is the same-origin policy. It stops `evil.example`, and by the same rule it stops your dashboard, whose origin differs from the API's.

## The exception must come from the API

The browser cannot tell your dashboard from `evil.example`; only the API knows which origins it trusts with its data. So the API states it in its response, and the browser enforces it. That is CORS:

```http
Access-Control-Allow-Origin: https://dashboard.example
```

The browser compares this value with the requesting script's origin and exposes the response only on a match. The header grants read access to an origin; it does not authenticate the user.

The same reasoning fixes the rule for credentialed requests. If `Access-Control-Allow-Origin: *` let scripts read responses to requests sent with cookies, every origin could read the user's private data again, which is the problem above. So for those requests the API must name the exact origin and also send `Access-Control-Allow-Credentials: true`.

## Consequence: the check comes after the request

The browser can check the header only once the response has arrived, so the request has already reached the server. Hiding a response does not undo what the server did with the request. CORS therefore does not protect against cross-site request forgery.

## Consequence: some requests must ask first

HTML forms could send cross-origin `GET` and `POST` requests with form content types long before CORS existed, so servers already had to defend against them. A request a form could not send, such as `PUT` or a `POST` with `Content-Type: application/json`, could reach servers built on the assumption that it only comes from their own pages. For those, the browser first sends an `OPTIONS` preflight and sends the real request only if the API's answer allows it. So whether a request needs a preflight depends on whether a form could send it (its method, headers, and content type), not on whether it changes server state.

## Where you got stuck

- **Question:** the dashboard's `fetch` fails with a CORS error. Did the API receive the `POST`?
  **Wrong idea:** the browser blocked the request, so the server never saw it.
  **Answer:** the `POST` with a form content type needs no preflight, so the API received and processed it; the browser only withheld the response from the script.

</example>

<example form="direct">

Objective: decide whether two URLs have the same origin.

An origin is the scheme, host, and port of a URL. Two URLs have the same origin only when all three match; the path does not count.

| URL compared with `https://dashboard.example/home` | Same origin? | Reason |
| --- | --- | --- |
| `https://dashboard.example/settings` | Yes | Only the path differs. |
| `http://dashboard.example/home` | No | Scheme `http` vs `https`. |
| `https://dashboard.example:8443/home` | No | Port 8443 vs the default 443. |
| `https://api.dashboard.example/home` | No | Host differs. |

</example>
