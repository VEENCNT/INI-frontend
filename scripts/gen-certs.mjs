#!/usr/bin/env node
/**
 * Локальные сертификаты для HTTPS dev-сервера Vite.
 *
 * Скрипт создаёт собственный центр сертификации (ca.key / ca.crt) и серверный
 * сертификат (cert.key / cert.crt), подписанный этим CA. В сертификат попадают
 * localhost, 127.0.0.1, ::1 и все локальные IPv4-адреса (кроме VPN-интерфейсов),
 * поэтому сайт открывается по https и с телефона в той же сети.
 *
 * Запуск:
 *   npm run certs                  — создать/обновить сертификат (CA сохраняется);
 *   npm run certs -- --force       — пересоздать и CA, и сертификат;
 *   npm run certs -- --host 10.0.0.5 — добавить произвольный адрес в SAN.
 *
 * Сертификаты и ключи попадают в .gitignore: приватные ключи нельзя коммитить.
 */
import { createCA, createCert } from 'mkcert'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const projectRoot = path.resolve(import.meta.dirname, '..')

/** Интерфейсы, которые не нужны в сертификате (VPN, туннели, виртуальные адаптеры). */
const VPN_INTERFACE = /vpn|openvpn|wireguard|wintun|tailscale|zerotier|hamachi|tap|tun/i

const argv = process.argv.slice(2)
const force = argv.includes('--force')
const extraHosts = []
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === '--host' && argv[i + 1]) {
    extraHosts.push(argv[i + 1])
    i += 1
  }
}

const files = {
  caKey: path.join(projectRoot, 'ca.key'),
  caCert: path.join(projectRoot, 'ca.crt'),
  certKey: path.join(projectRoot, 'cert.key'),
  certCert: path.join(projectRoot, 'cert.crt'),
}

/** Адреса, на которые выписывается сертификат. */
function collectHosts() {
  const hosts = new Set(['localhost', '127.0.0.1', '::1'])
  const skipped = []

  for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.internal || address.family !== 'IPv4') continue
      if (VPN_INTERFACE.test(name)) {
        skipped.push(`${name} — ${address.address}`)
        continue
      }
      hosts.add(address.address)
    }
  }

  for (const host of extraHosts) hosts.add(host)

  return { hosts: [...hosts], skipped }
}

function readCa() {
  const exists = fs.existsSync(files.caKey) && fs.existsSync(files.caCert)
  if (!exists || force) return null
  return {
    key: fs.readFileSync(files.caKey, 'utf8'),
    cert: fs.readFileSync(files.caCert, 'utf8'),
  }
}

function write(file, content, isPrivateKey = false) {
  fs.writeFileSync(file, content, isPrivateKey ? { mode: 0o600 } : undefined)
}

async function main() {
  const { hosts, skipped } = collectHosts()

  let ca = readCa()
  if (ca) {
    console.log('• Использую существующий CA: ca.crt')
  } else {
    console.log('• Создаю новый CA: ca.crt / ca.key')
    ca = await createCA({
      organization: 'INI Frontend Dev CA',
      countryCode: 'RU',
      state: 'Moscow',
      locality: 'Moscow',
      validity: 3650,
    })
    write(files.caKey, ca.key, true)
    write(files.caCert, ca.cert)
  }

  const cert = await createCert({
    ca: { key: ca.key, cert: ca.cert },
    domains: hosts,
    validity: 825,
    organization: 'INI Frontend',
  })

  write(files.certKey, cert.key, true)
  write(files.certCert, cert.cert)

  console.log('• Сертификат выписан на:')
  for (const host of hosts) console.log(`    ${host}`)
  if (skipped.length > 0) {
    console.log('• Пропущены VPN-интерфейсы:')
    for (const item of skipped) console.log(`    ${item}`)
  }
  console.log('')
  console.log('Готово: ca.crt, ca.key, cert.crt, cert.key')
  console.log('Дальше:')
  console.log('  1) один раз доверьте CA в системе:')
  console.log('     certutil -addstore -user Root ca.crt')
  console.log('  2) запустите dev-сервер: npm run dev')
}

main().catch((error) => {
  console.error('Не удалось создать сертификаты:', error)
  process.exitCode = 1
})
