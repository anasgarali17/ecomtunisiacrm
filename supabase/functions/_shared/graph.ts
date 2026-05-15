const GRAPH = 'https://graph.facebook.com/v21.0'

export async function graphGet<T = unknown>(path: string, params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams(params).toString()
  const res = await fetch(`${GRAPH}/${path.replace(/^\//, '')}?${qs}`)
  const json = await res.json()
  if (!res.ok || json.error) {
    throw new Error(json.error?.message ?? `Graph GET ${path} failed (${res.status})`)
  }
  return json as T
}

export interface GraphPage {
  id: string
  name: string
  access_token: string
  tasks?: string[]
}

export interface ExchangedToken {
  access_token: string
  expires_in?: number
}
