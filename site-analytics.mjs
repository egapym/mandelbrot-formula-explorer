// 開発環境での操作を公開サイトの計測に含めない。
const measurementId = 'G-4W09FBQQKN'
const pageLocation = new URL(window.location.href)
pageLocation.searchParams.delete('params')
pageLocation.hash = ''

if (pageLocation.hostname === 'mandelbrot-formula-explorer.com') {
  window.dataLayer = window.dataLayer || []
  window.gtag = function () {
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  const config = { page_location: pageLocation.href }
  if (document.referrer) {
    const referrer = new URL(document.referrer)
    if (referrer.origin === pageLocation.origin) {
      referrer.searchParams.delete('params')
      config.page_referrer = referrer.href
    }
  }
  window.gtag('config', measurementId, config)

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  document.head.appendChild(script)
}

export function trackSiteEvent(name, parameters = {}) {
  window.gtag?.('event', name, { page_location: pageLocation.href, ...parameters })
}
