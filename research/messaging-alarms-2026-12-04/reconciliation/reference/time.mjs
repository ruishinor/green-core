// A UTC instant is one moment. A local clock reading may represent zero or two
// moments on a daylight-saving change. Require an explicit offset in this lab.
export function scheduleInstant(at, zone) {
  if (typeof at !== 'string' || typeof zone !== 'string' || zone.length > 64 ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d$/.test(at)) throw new Error('Use local time, UTC offset and time zone')
  const utc = Date.parse(at)
  if (!Number.isFinite(utc)) throw new Error('Invalid time')
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })
  const part = Object.fromEntries(fmt.formatToParts(new Date(utc)).map(p => [p.type, p.value]))
  const local = part.year + '-' + part.month + '-' + part.day + 'T' + part.hour + ':' + part.minute
  if (local !== at.slice(0, 16)) throw new Error('No matching local time with that offset')
  return utc
}

export function localAt(ms, zone) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset',
  })
  const p = Object.fromEntries(fmt.formatToParts(ms).map(x => [x.type, x.value]))
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute +
    (p.timeZoneName === 'GMT' ? '+00:00' : p.timeZoneName.slice(3).replace('−', '-'))
}
