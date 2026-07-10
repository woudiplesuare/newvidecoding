import { useEffect, useState } from 'react'
import { Monitor, Palette, Bell, Radar, Server, KeyRound } from 'lucide-react'
import { CHAINS, CHAIN_LABELS } from '@shared/constants'
import type { AppSettings } from '@shared/types'
import { Card, CardBody, CardHeader, Input, Select, Toggle } from '@renderer/components/ui'
import { useSettingsStore } from '@renderer/store/useSettingsStore'
import { api } from '@renderer/lib/api'

const THEME_OPTIONS = [
  { value: 'dark', label: 'Terminal Dark (amber)' },
  { value: 'midnight', label: 'Midnight (indigo)' },
  { value: 'matrix', label: 'Matrix (green)' }
]

export function SettingsPage() {
  const { settings, load, update } = useSettingsStore()
  const [version, setVersion] = useState<Record<string, string> | null>(null)

  useEffect(() => {
    load()
    api.system.version().then(setVersion).catch(() => setVersion(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const set = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => update({ [key]: value })

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Appearance */}
      <Card>
        <CardHeader title="Appearance" subtitle="Customise the terminal theme" />
        <CardBody className="space-y-4">
          <Row icon={<Palette size={16} />} title="Theme" description="Colour scheme for the interface">
            <div className="w-64">
              <Select
                value={settings.theme}
                onChange={(e) => set('theme', e.target.value as AppSettings['theme'])}
                options={THEME_OPTIONS}
              />
            </div>
          </Row>
        </CardBody>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader title="Notifications" subtitle="How you get alerted" />
        <CardBody className="space-y-4">
          <Row
            icon={<Bell size={16} />}
            title="Desktop notifications"
            description="Show native OS toasts for important alerts"
          >
            <Toggle
              checked={settings.enableDesktopNotifications}
              onChange={(v) => set('enableDesktopNotifications', v)}
            />
          </Row>
          <Row
            icon={<Monitor size={16} />}
            title="Minimise to tray"
            description="Keep running in the background when the window closes"
          >
            <Toggle checked={settings.minimizeToTray} onChange={(v) => set('minimizeToTray', v)} />
          </Row>
        </CardBody>
      </Card>

      {/* Solana RPC */}
      <Card>
        <CardHeader
          title="Solana RPC"
          subtitle="Endpoint used to watch Pump.fun launches in real time"
        />
        <CardBody className="space-y-4">
          <Row
            icon={<KeyRound size={16} />}
            title="Helius API key"
            description="Recommended. When set, connects to Helius RPC by default."
          >
            <div className="w-72">
              <Input
                type="password"
                autoComplete="off"
                placeholder="Paste your Helius API key"
                value={settings.heliusApiKey}
                onChange={(e) => set('heliusApiKey', e.target.value)}
              />
            </div>
          </Row>
          <Row
            icon={<Server size={16} />}
            title="Custom RPC URL"
            description="QuickNode or any standard Solana RPC endpoint. Used when no Helius key is set."
          >
            <div className="w-72">
              <Input
                type="text"
                autoComplete="off"
                placeholder="https://your-endpoint.example.com"
                value={settings.solanaRpcUrl}
                onChange={(e) => set('solanaRpcUrl', e.target.value)}
              />
            </div>
          </Row>
          <p className="text-2xs text-content-muted">
            Leave both blank to use the public mainnet-beta endpoint (rate-limited; a dedicated
            Helius or QuickNode endpoint is strongly recommended). Changes apply on the next
            monitoring cycle.
          </p>
        </CardBody>
      </Card>

      {/* Monitoring */}
      <Card>
        <CardHeader title="Monitoring" subtitle="Engine defaults" />
        <CardBody className="space-y-4">
          <Row
            icon={<Radar size={16} />}
            title="Simulated activity (demo)"
            description="Generate synthetic launches instead of monitoring the real blockchain. Off by default."
          >
            <Toggle
              checked={settings.simulationEnabled}
              onChange={(v) => set('simulationEnabled', v)}
            />
          </Row>
          <Row icon={<Radar size={16} />} title="Default chain" description="Pre-selected chain for new developers">
            <div className="w-48">
              <Select
                value={settings.defaultChain}
                onChange={(e) => set('defaultChain', e.target.value)}
                options={CHAINS.map((c) => ({ value: c, label: CHAIN_LABELS[c] }))}
              />
            </div>
          </Row>
          <Row
            icon={<Radar size={16} />}
            title="Poll interval (ms)"
            description="How often the monitoring engine checks watched wallets"
          >
            <div className="w-32">
              <Input
                type="number"
                min={1000}
                step={1000}
                value={settings.monitoringPollIntervalMs}
                onChange={(e) => set('monitoringPollIntervalMs', Number(e.target.value) || 15000)}
              />
            </div>
          </Row>
          <Row
            icon={<Radar size={16} />}
            title="Alpha score threshold"
            description="Minimum score to trigger a high-priority alert"
          >
            <div className="w-32">
              <Input
                type="number"
                min={0}
                max={100}
                value={settings.alphaScoreThreshold}
                onChange={(e) => set('alphaScoreThreshold', Number(e.target.value) || 0)}
              />
            </div>
          </Row>
        </CardBody>
      </Card>

      {/* About */}
      <Card>
        <CardHeader title="About" subtitle="Build information" />
        <CardBody>
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-content-muted">Application</dt>
            <dd className="font-mono text-content-primary">Crypto Alpha Intelligence</dd>
            <dt className="text-content-muted">Version</dt>
            <dd className="font-mono text-content-primary">{version?.app ?? '—'}</dd>
            <dt className="text-content-muted">Electron</dt>
            <dd className="font-mono text-content-primary">{version?.electron ?? '—'}</dd>
            <dt className="text-content-muted">Node</dt>
            <dd className="font-mono text-content-primary">{version?.node ?? '—'}</dd>
            <dt className="text-content-muted">Chromium</dt>
            <dd className="font-mono text-content-primary">{version?.chrome ?? '—'}</dd>
          </dl>
        </CardBody>
      </Card>
    </div>
  )
}

function Row({
  icon,
  title,
  description,
  children
}: {
  icon: React.ReactNode
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-content-muted">{icon}</span>
        <div>
          <p className="text-sm text-content-primary">{title}</p>
          <p className="text-xs text-content-muted">{description}</p>
        </div>
      </div>
      {children}
    </div>
  )
}
