const header = document.querySelector('[data-header]')
const menuButton = document.querySelector('.menu-toggle')
const nav = document.querySelector('#site-nav')
const posterDialog = document.querySelector('[data-poster-dialog]')
const closePosterButton = document.querySelector('[data-close-poster]')
const careButton = document.querySelector('[data-demo-care]')
const careToast = document.querySelector('[data-demo-toast]')

function updateHeader() {
  header?.classList.toggle('scrolled', window.scrollY > 24)
}

function closeMenu() {
  nav?.classList.remove('open')
  menuButton?.setAttribute('aria-expanded', 'false')
  menuButton?.setAttribute('aria-label', '打开导航')
}

menuButton?.addEventListener('click', () => {
  const nextOpen = !nav?.classList.contains('open')
  nav?.classList.toggle('open', nextOpen)
  menuButton.setAttribute('aria-expanded', String(nextOpen))
  menuButton.setAttribute('aria-label', nextOpen ? '关闭导航' : '打开导航')
})

nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu))

document.querySelectorAll('[data-open-poster]').forEach((button) => {
  button.addEventListener('click', () => {
    if (typeof posterDialog?.showModal === 'function') {
      posterDialog.showModal()
      document.body.classList.add('dialog-open')
    }
  })
})

function closePoster() {
  posterDialog?.close()
  document.body.classList.remove('dialog-open')
}

closePosterButton?.addEventListener('click', closePoster)
posterDialog?.addEventListener('click', (event) => {
  if (event.target === posterDialog) closePoster()
})
posterDialog?.addEventListener('close', () => document.body.classList.remove('dialog-open'))

let toastTimer
careButton?.addEventListener('click', () => {
  careToast?.classList.add('visible')
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => careToast?.classList.remove('visible'), 2200)
})

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
if (reducedMotion || !('IntersectionObserver' in window)) {
  document.querySelectorAll('.reveal').forEach((element) => element.classList.add('visible'))
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('visible')
        observer.unobserve(entry.target)
      })
    },
    { threshold: 0.12 }
  )
  document.querySelectorAll('.reveal').forEach((element) => observer.observe(element))
}

window.addEventListener('scroll', updateHeader, { passive: true })
updateHeader()
