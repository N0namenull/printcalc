// На отдельном статическом хостинге запросы идут в Amvera.
window.API_BASE = ['127.0.0.1','localhost','::1','[::1]','printcalc-russiankurva.msk1.amvera.tech'].includes(location.hostname)
  ? '' : 'https://printcalc-russiankurva.msk1.amvera.tech'
