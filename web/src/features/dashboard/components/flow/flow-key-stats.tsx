/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { StatCard } from '@/features/dashboard/components/ui/stat-card'
import { OTHER_FLOW_NODE_IDS } from '@/features/dashboard/lib/flow'
import { safeDivide } from '@/features/dashboard/lib/stats'
import type { DashboardFlowNode } from '@/features/dashboard/types'
import { toIntlLocale } from '@/i18n/languages'
import { formatCompactNumber, formatNumber, formatQuota } from '@/lib/format'
import { cn } from '@/lib/utils'

const MAX_VISIBLE_KEY_CARDS = 8

interface FlowKeyStatsProps {
  nodes: DashboardFlowNode[]
  timeRangeMinutes: number
}

// Reuses the token nodes already built for the flow graph so card totals match
// the rendered ribbons, filters, overflow bucket, and masking with no extra call.
export function FlowKeyStats(props: FlowKeyStatsProps) {
  const { t, i18n } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const minutes =
    Number.isFinite(props.timeRangeMinutes) && props.timeRangeMinutes > 0
      ? props.timeRangeMinutes
      : 0

  const keys = props.nodes
    .filter((node) => node.kind === 'token')
    .sort((a, b) => {
      const aOther = a.id === OTHER_FLOW_NODE_IDS.token
      const bOther = b.id === OTHER_FLOW_NODE_IDS.token
      if (aOther !== bOther) return aOther ? 1 : -1
      return (
        b.tokens - a.tokens ||
        a.label.localeCompare(b.label) ||
        a.id.localeCompare(b.id)
      )
    })

  if (keys.length === 0) return null

  const hasOverflow = keys.length > MAX_VISIBLE_KEY_CARDS
  const visibleKeys =
    hasOverflow && !expanded ? keys.slice(0, MAX_VISIBLE_KEY_CARDS) : keys

  return (
    <div className='flex flex-col gap-2'>
      <div
        className={cn(
          'grid gap-2',
          visibleKeys.length <= 4
            ? 'grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]'
            : 'grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]'
        )}
      >
        {visibleKeys.map((key) => {
          const fullTokens = formatNumber(key.tokens, locale)
          const quotaDisplay = formatQuota(key.quota)
          const requestsDisplay = formatNumber(key.requests, locale)
          const avgRpm = minutes > 0 ? safeDivide(key.requests, minutes) : 0
          const avgTpm = minutes > 0 ? safeDivide(key.tokens, minutes) : 0
          const avgRpmDisplay = formatNumber(avgRpm, locale)

          return (
            <div
              key={key.id}
              role='group'
              aria-label={key.label}
              className='bg-card min-w-0 rounded-lg border px-4 py-3'
            >
              <StatCard
                title={key.label}
                value={formatCompactNumber(key.tokens, locale)}
                valueTitle={fullTokens}
                description={t('Tokens')}
                icon={KeyRound}
                iconTone='chart-4'
                details={[
                  {
                    label: t('Quota'),
                    value: quotaDisplay,
                    title: quotaDisplay,
                  },
                  {
                    label: t('Requests'),
                    value: requestsDisplay,
                    title: requestsDisplay,
                  },
                  {
                    label: t('Average RPM'),
                    value: avgRpmDisplay,
                    title: avgRpmDisplay,
                  },
                  {
                    label: t('Average TPM'),
                    value: formatCompactNumber(avgTpm, locale),
                    title: formatNumber(avgTpm, locale),
                  },
                ]}
              />
            </div>
          )
        })}
      </div>

      {hasOverflow && (
        <div className='flex justify-center'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded
              ? t('Show less')
              : t('Show all ({{count}})', { count: keys.length })}
          </Button>
        </div>
      )}
    </div>
  )
}
