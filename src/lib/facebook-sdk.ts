// Facebook JS SDK loader + login wrapper.
// Loads asynchronously on first call, then reuses the global FB instance.

declare global {
  interface Window {
    FB?: any
    fbAsyncInit?: () => void
  }
}

const FB_APP_ID = import.meta.env.VITE_FB_APP_ID as string | undefined
const FB_CONFIG_ID = import.meta.env.VITE_FB_CONFIG_ID as string | undefined

let loadPromise: Promise<any> | null = null

export function loadFB(): Promise<any> {
  if (!FB_APP_ID) return Promise.reject(new Error('VITE_FB_APP_ID not set'))
  if (window.FB) return Promise.resolve(window.FB)
  if (loadPromise) return loadPromise

  loadPromise = new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB.init({ appId: FB_APP_ID, cookie: false, xfbml: false, version: 'v21.0' })
      resolve(window.FB)
    }
    const s = document.createElement('script')
    s.src = 'https://connect.facebook.net/en_US/sdk.js'
    s.async = true
    s.defer = true
    s.crossOrigin = 'anonymous'
    s.onerror = () => reject(new Error('Failed to load Facebook SDK'))
    document.body.appendChild(s)
  })
  return loadPromise
}

export interface FBLoginResult {
  shortLivedToken: string
  fbUserId: string
}

export async function loginWithFacebook(): Promise<FBLoginResult> {
  if (!FB_CONFIG_ID) throw new Error('VITE_FB_CONFIG_ID not set')
  const FB = await loadFB()
  return new Promise((resolve, reject) => {
    FB.login(
      (resp: any) => {
        if (resp.status !== 'connected' || !resp.authResponse) {
          reject(new Error('Connexion Facebook annulée'))
          return
        }
        resolve({
          shortLivedToken: resp.authResponse.accessToken,
          fbUserId: resp.authResponse.userID,
        })
      },
      { config_id: FB_CONFIG_ID, response_type: 'token', override_default_response_type: true },
    )
  })
}

export async function logoutFacebook(): Promise<void> {
  const FB = window.FB
  if (!FB) return
  return new Promise((resolve) => FB.logout(() => resolve()))
}

export async function getLoginStatus(): Promise<{ connected: boolean; fbUserId?: string; token?: string }> {
  const FB = await loadFB()
  return new Promise((resolve) => {
    FB.getLoginStatus((resp: any) => {
      if (resp.status === 'connected' && resp.authResponse) {
        resolve({
          connected: true,
          fbUserId: resp.authResponse.userID,
          token: resp.authResponse.accessToken,
        })
      } else {
        resolve({ connected: false })
      }
    })
  })
}

export interface PageTokenInfo {
  id: string
  name: string
  category?: string
  tasks?: string[]
  access_token?: string
}

// Fetch every Page the authenticated FB user has admin/edit access to.
// Uses the user access token from FB.login() to call /me/accounts.
// Returns each page WITH its own page access token, ready to persist.
export async function fetchUserPages(userAccessToken: string): Promise<PageTokenInfo[]> {
  const url = `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,category,tasks,access_token&limit=200&access_token=${encodeURIComponent(userAccessToken)}`
  const res = await fetch(url)
  const json = await res.json()
  if (!res.ok || json.error) {
    throw new Error(json.error?.message ?? `Impossible de lister les pages (${res.status})`)
  }
  return (json.data ?? []) as PageTokenInfo[]
}

// Verify a manually-pasted Page Access Token by calling Graph API directly.
// Throws if invalid; returns the page metadata if valid.
export async function validatePageToken(pageId: string, pageAccessToken: string): Promise<PageTokenInfo> {
  const url = `https://graph.facebook.com/v21.0/${pageId}?fields=id,name,category,tasks&access_token=${encodeURIComponent(pageAccessToken)}`
  const res = await fetch(url)
  const json = await res.json()
  if (!res.ok || json.error) {
    throw new Error(json.error?.message ?? `Token invalide (${res.status})`)
  }
  if (String(json.id) !== String(pageId)) {
    throw new Error(`Le token n'appartient pas à la page ${pageId} (token pour ${json.id})`)
  }
  return json as PageTokenInfo
}

// Subscribe a page to the app's webhooks (messages, messaging_postbacks).
// Uses the page access token returned by /me/accounts.
export async function subscribePage(pageId: string, pageAccessToken: string): Promise<void> {
  const url = `https://graph.facebook.com/v21.0/${pageId}/subscribed_apps`
  const params = new URLSearchParams({
    subscribed_fields: 'messages,messaging_postbacks,message_deliveries,message_reads',
    access_token: pageAccessToken,
  })
  const res = await fetch(url, { method: 'POST', body: params })
  const json = await res.json()
  if (!res.ok || json.success === false) {
    throw new Error(json.error?.message ?? 'Échec de l\'abonnement webhook')
  }
}

export async function unsubscribePage(pageId: string, pageAccessToken: string): Promise<void> {
  const url = `https://graph.facebook.com/v21.0/${pageId}/subscribed_apps?access_token=${encodeURIComponent(pageAccessToken)}`
  const res = await fetch(url, { method: 'DELETE' })
  const json = await res.json()
  if (!res.ok || json.success === false) {
    throw new Error(json.error?.message ?? 'Échec du désabonnement')
  }
}
