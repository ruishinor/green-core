self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (open.length) { await open[0].focus(); return }
    await self.clients.openWindow('/')
  })())
})
