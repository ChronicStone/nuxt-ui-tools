import { faker } from '@faker-js/faker/locale/fr'

import type { TableBoardMoveParams, TableRemoteSourceRequest } from '#ui-tools/table'
import { executeClientFacets, filterClientRows, sortClientRows } from '#ui-tools/table/utils'

export const CONTRACT_STAGES = {
  draft: { color: 'neutral', label: 'Brouillon' },
  review: { color: '#e0b44c', label: 'À valider' },
  sent: { color: 'info', label: 'Envoyé' },
  signed: { color: 'success', label: 'Signé' },
  // oxlint-disable-next-line sort-keys -- the stages follow the life of a contract
  lost: { color: 'error', label: 'Perdu' },
} as const

export type ContractStage = keyof typeof CONTRACT_STAGES

export const CONTRACT_OWNERS = {
  ab: 'Angèle Barbier',
  cr: 'Caroline Renard',
  mf: 'Marianne François',
  ng: 'Nicolas Gauthier',
} as const

export type ContractOwner = keyof typeof CONTRACT_OWNERS

export interface Contract {
  id: string
  reference: string
  account: string
  product: string
  amount: number | null
  owner: ContractOwner
  dueAt: string
  stage: ContractStage | null
  rank: number
}

const PRODUCTS = [
  'Licence annuelle',
  'Pack 500 tests',
  'Centre de test',
  'Renouvellement',
  'Pack 2 000 tests',
  'Certification sur site',
] as const

const LONG_NAME =
  'Groupement Interprofessionnel des Établissements de Formation Continue et de Certification Linguistique du Grand Ouest'

export interface ContractServerOptions {
  counts: Partial<Record<ContractStage | 'none', number>>
  /** How long each answer takes, in ms. */
  delay: number
  /** Refuses every save, to see a card go back. */
  refuseSaves?: boolean
}

/** An in-memory server that only speaks the table's remote protocol. */
export function createContractServer(options: ContractServerOptions) {
  faker.seed(11)
  const accounts = Array.from({ length: 60 }, () => faker.company.name())
  const contracts = Object.entries(options.counts).flatMap(([stage, count]) =>
    Array.from({ length: count }, (_, index): Contract => {
      const amount = faker.number.int({ max: 420, min: 8 }) * 100
      return {
        account:
          index % 40 === 3 ? LONG_NAME : (accounts[(index * 7 + stage.length) % 60] ?? LONG_NAME),
        amount: index % 11 === 1 ? null : amount,
        dueAt: faker.date.between({ from: '2026-12-10', to: '2027-02-20' }).toISOString(),
        id: `${stage}-${index + 1}`,
        owner: faker.helpers.objectKey(CONTRACT_OWNERS),
        product: faker.helpers.arrayElement(PRODUCTS),
        rank: index,
        reference: `CT-2026-${String(faker.number.int({ max: 99_999 })).padStart(5, '0')}`,
        stage: isStage(stage) ? stage : null,
      }
    }),
  )

  const wait = () => new Promise((resolve) => setTimeout(resolve, options.delay))
  const matching = (request: Pick<TableRemoteSourceRequest, 'filters' | 'search'>) =>
    filterClientRows({
      filters: { children: request.filters, combinator: 'and', type: 'group' },
      rows: contracts,
      search: request.search,
    })

  return {
    async facets(request: Pick<TableRemoteSourceRequest, 'facets' | 'filters' | 'search'>) {
      await wait()
      return executeClientFacets({
        facets: request.facets ?? [],
        request: {
          context: {},
          filters: { children: request.filters, combinator: 'and', type: 'group' },
          pagination: { mode: 'none' },
          search: request.search,
          sorting: [],
        },
        rows: contracts,
      })
    },
    async list(request: TableRemoteSourceRequest) {
      await wait()
      const rows = sortClientRows({ rows: matching(request), sorting: request.sorting })
      const { pagination } = request
      const size = pagination?.pageSize ?? rows.length
      const pageIndex = pagination?.mode === 'offset' ? pagination.pageIndex : 1
      const start = (pageIndex - 1) * size
      return {
        pageInfo: {
          count: 'exact' as const,
          hasNextPage: start + size < rows.length,
          mode: 'offset' as const,
          pageIndex,
          pageSize: size,
          rowCount: rows.length,
        },
        rows: rows.slice(start, start + size).map((row) => ({ ...row })),
        summary: { total: rows.reduce((sum, row) => sum + (row.amount ?? 0), 0) },
      }
    },
    async move({ after, rows, to }: TableBoardMoveParams<Contract, ContractStage>) {
      await wait()
      if (options.refuseSaves) throw new Error('Refused')
      const anchor = after ? contracts.find((row) => row.id === after.id) : undefined
      const next = contracts
        .filter((row) => row.stage === to && row.rank > (anchor?.rank ?? Number.NEGATIVE_INFINITY))
        .reduce((lowest, row) => Math.min(lowest, row.rank), Number.POSITIVE_INFINITY)
      const from = anchor?.rank ?? (Number.isFinite(next) ? next - 1 : 0)
      const until = Number.isFinite(next) ? next : from + 1
      for (const [index, { id }] of rows.entries()) {
        const row = contracts.find((candidate) => candidate.id === id)
        if (!row) continue
        row.stage = to
        row.rank = from + ((until - from) * (index + 1)) / (rows.length + 1)
      }
    },
  }
}

function isStage(value: string): value is ContractStage {
  return value in CONTRACT_STAGES
}
