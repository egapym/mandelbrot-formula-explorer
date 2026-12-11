if (new URLSearchParams(window.location.search).get('embedded') === 'true') {
  document.documentElement.classList.add('embedded-mode')
}
