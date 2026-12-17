import { lookup } from 'node:dns/promises'
import { Agent, fetch } from 'undici'
import ipaddr from 'ipaddr.js'

export function publicAddress(ip) {
  return ipaddr.process(ip).range() === 'unicast'
}

export function secureURL(value) {
  const url = new URL(value)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    ipaddr.isValid(url.hostname.replace(/[\[\]]/g, '')) ||
    url.hostname === 'localhost'
  ) {
    throw Error('Podaj publiczny adres HTTPS dokumentacji.')
  }
  return url
}

// Filter the actual addresses used by the socket, including after redirects.
const dispatcher = new Agent({
  connect: {
    lookup(host, opts, callback) {
      lookup(host, { all: true, family: opts.family }).then((addresses) => {
        const safe = addresses.filter(({ address }) => publicAddress(address))
        if (!safe.length) return callback(Error('Adres lokalny'))
        if (opts.all) callback(null, safe)
        else callback(null, safe[0].address, safe[0].family)
      }, callback)
    },
  },
})

export async function download(value) {
  let url = secureURL(value)
  const signal = AbortSignal.timeout(30000)
  for (let n = 0; n < 6; n++) {
    const response = await fetch(url, {
      dispatcher,
      signal,
      redirect: 'manual',
      headers: { 'user-agent': 'Docpath/0.1 (desktop documentation reader)', 'accept-language': 'en' },
    }).catch(() => {
      throw Error('Nie można pobrać strony. Sprawdź adres i połączenie z internetem.')
    })
    if (response.status >= 300 && response.status < 400 && response.headers.has('location')) {
      await response.body?.cancel()
      url = secureURL(new URL(response.headers.get('location'), url))
      continue
    }
    if (!response.ok || !response.headers.get('content-type')?.includes('html')) {
      await response.body?.cancel()
      throw Error('Nie udało się odczytać HTML (HTTP ' + response.status + ').')
    }
    const chunks = []
    let size = 0
    for await (const chunk of response.body) {
      size += chunk.length
      if (size > 12 * 1024 * 1024) throw Error('Strona przekracza 12 MB.')
      chunks.push(chunk)
    }
    return { html: Buffer.concat(chunks).toString('utf8'), url: url.href }
  }
  throw Error('Zbyt wiele przekierowań.')
}
