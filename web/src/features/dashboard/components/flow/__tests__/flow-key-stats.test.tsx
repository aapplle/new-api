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
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18next from 'i18next'
import { afterEach, describe, expect, test } from 'vitest'

import { OTHER_FLOW_NODE_IDS } from '@/features/dashboard/lib/flow'
import type { DashboardFlowNode } from '@/features/dashboard/types'
import { formatCompactNumber, formatNumber } from '@/lib/format'

import { FlowKeyStats } from '../flow-key-stats'

function makeNode(
  id: string,
  label: string,
  kind: DashboardFlowNode['kind'],
  tokens: number,
  requests: number
): DashboardFlowNode {
  return {
    id,
    label,
    kind,
    value: tokens,
    requests,
    quota: tokens / 5,
    tokens,
    color: '#000000',
    colorKey: id,
  }
}

async function setInterfaceLanguage(language: string) {
  if (!i18next.hasResourceBundle(language, 'translation')) {
    i18next.addResourceBundle(language, 'translation', {})
  }
  await act(() => i18next.changeLanguage(language))
}

afterEach(async () => {
  await act(() => i18next.changeLanguage('en'))
})

describe('flow key stats', () => {
  test('ranks token nodes descending, breaks ties deterministically, and keeps overflow last', () => {
    render(
      <FlowKeyStats
        nodes={[
          makeNode(
            OTHER_FLOW_NODE_IDS.token,
            'Other tokens',
            'token',
            9999,
            10
          ),
          makeNode('token:3', 'zebra', 'token', 200, 2),
          makeNode('token:2', 'alpha', 'token', 200, 2),
          makeNode('token:1', 'top-key', 'token', 500, 5),
          makeNode('user:1', 'demo', 'user', 999999, 1),
        ]}
        timeRangeMinutes={60}
      />
    )

    const cards = screen.getAllByRole('group')
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      'top-key',
      'alpha',
      'zebra',
      'Other tokens',
    ])
    expect(screen.queryByText('demo')).not.toBeInTheDocument()
  })

  test('computes rates accurately for standard, sub-minute, and zero ranges', () => {
    const tokens = 5309608370
    const requests = 1896289
    const standard = render(
      <FlowKeyStats
        nodes={[makeNode('token:1', 'qq-bot', 'token', tokens, requests)]}
        timeRangeMinutes={1440}
      />
    )

    expect(screen.getByText(formatCompactNumber(tokens, 'en'))).toHaveAttribute(
      'title',
      formatNumber(tokens, 'en')
    )
    expect(screen.getByText('1,316.87')).toBeInTheDocument()
    expect(screen.getByText('3.7M')).toBeInTheDocument()
    standard.unmount()

    const subMinute = render(
      <FlowKeyStats
        nodes={[makeNode('token:1', 'burst-key', 'token', 600, 10)]}
        timeRangeMinutes={0.5}
      />
    )
    expect(screen.getByText('20')).toBeInTheDocument()
    expect(screen.getByText('1.2K')).toBeInTheDocument()
    subMinute.unmount()

    render(
      <FlowKeyStats
        nodes={[makeNode('token:1', 'zero-window', 'token', 600, 10)]}
        timeRangeMinutes={0}
      />
    )
    expect(screen.getAllByText('0')).toHaveLength(2)
  })

  test('collapses beyond eight key cards and expands on demand', async () => {
    const user = userEvent.setup()
    const nodes = Array.from({ length: 10 }, (_, index) =>
      makeNode(
        `token:${index + 1}`,
        `key-${index + 1}`,
        'token',
        1000 - index,
        10
      )
    )

    render(<FlowKeyStats nodes={nodes} timeRangeMinutes={60} />)

    expect(screen.getAllByRole('group')).toHaveLength(8)
    const toggleButton = screen.getByRole('button', { name: 'Show all (10)' })
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')

    await user.click(toggleButton)
    expect(screen.getAllByRole('group')).toHaveLength(10)
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )

    await user.click(screen.getByRole('button', { name: 'Show less' }))
    expect(screen.getAllByRole('group')).toHaveLength(8)
  })

  test('updates compact formatting when switching between en, zhCN, and zhTW', async () => {
    const tokens = 5300000000
    render(
      <FlowKeyStats
        nodes={[makeNode('token:1', 'qq-bot', 'token', tokens, 10)]}
        timeRangeMinutes={60}
      />
    )
    expect(
      screen.getByText(formatCompactNumber(tokens, 'en'))
    ).toBeInTheDocument()

    await setInterfaceLanguage('zhCN')
    expect(
      screen.getByText(formatCompactNumber(tokens, 'zh-CN'))
    ).toBeInTheDocument()

    await setInterfaceLanguage('zhTW')
    expect(
      screen.getByText(formatCompactNumber(tokens, 'zh-TW'))
    ).toBeInTheDocument()
  })

  test('renders nothing when no token nodes are present', () => {
    const { container } = render(
      <FlowKeyStats
        nodes={[makeNode('user:1', 'demo', 'user', 10, 1)]}
        timeRangeMinutes={60}
      />
    )

    expect(container).toBeEmptyDOMElement()
  })
})
