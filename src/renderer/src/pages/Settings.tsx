import { useEffect, useState } from 'react'
import { Monitor, Palette, Bell, Radar } from 'lucide-react'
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

      {/* Monitoring */}
      <Card>
        <CardHeader title="Monitoring" subtitle="Live Pump.fun feed and engine defaults" />
        <CardBody className="space-y-4">
          <Row
            icon={<Radar size={16} />}
            title="Simulation mode (demo)"
            description="Replace the live Pump.fun feed with synthetic launches. Leave off for real monitoring."
          >
            <Toggle
              checked={settings.simulationEnabled}
              onChange={(v) => set('simulationEnabled', v)}
            />
          </Row>
          <Row
            icon={<Radar size={16} />}
            title="Solana RPC endpoint"
            description="HTTPS JSON-RPC URL used for the live feed (WebSocket derived automatically). A dedicated provider is recommended over the public endpoint."
          >
            <div className="w-80">
              <Input
                key={settings.solanaRpcUrl}
                type="url"
                placeholder="https://api.mainnet-beta.solana.com"
                defaultValue={settings.solanaRpcUrl}
                onBlur={(e) => {
                  const value = e.target.value.trim()
                  if (value && value !== settings.solanaRpcUrl) set('solanaRpcUrl', value)
                }}
              />
            </div>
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
            description="How often simulation mode generates activity (live mode streams in real time)"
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
