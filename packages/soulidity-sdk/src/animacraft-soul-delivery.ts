import { bcs } from '@mysten/sui/bcs'
import { sha256 } from '@noble/hashes/sha2.js'
import { toHex } from '@mysten/sui/utils'

export interface AnimacraftSoulDeliveryManifestV1 {
  schema: 'soulidity.animacraft-soul-delivery.v1'
  soulId: string
  stateId: string
  wardrobeId: string
  makerAccessPassId: string
  owner: string
  ownershipEpoch: string
  wardrobeRevision: string
  equipmentRevision: string
  equipmentCommitment: string
  passes: { passId: string; releaseId: string }[]
  items: { itemId: string; kind: 'base' | 'external'; state: 'stored' | 'equipped'; selectionIndex: string | null; withdrawable: boolean }[]
  selections: { selectionIndex: string; sourceClass: number; accessSubject: string; definitionCommitment: string }[]
  deliveryCommitment: string
}

export type AnimacraftSoulDeliveryContentsV1 = Omit<AnimacraftSoulDeliveryManifestV1, 'deliveryCommitment'>

const itemBcs = bcs.struct('SoulWardrobeAssetV1', {
  itemId: bcs.Address, assetClass: bcs.u8(), equipped: bcs.bool(), withdrawable: bcs.bool(),
})
/** Matches Runtime SoulWardrobeManifestV1 field order and hash input exactly. */
export const AnimacraftSoulDeliveryBcs = bcs.struct('SoulWardrobeManifestV1', {
  domain: bcs.vector(bcs.u8()), soulId: bcs.Address, stateId: bcs.Address, wardrobeId: bcs.Address,
  equipmentRevision: bcs.u64(), equipmentCommitment: bcs.vector(bcs.u8()),
  wardrobeRevision: bcs.u64(), items: bcs.vector(itemBcs), passIds: bcs.vector(bcs.Address),
})

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(`Soul delivery: ${message}`)
}
function id(value: unknown): asserts value is string {
  check(typeof value === 'string' && /^0x[0-9a-f]{64}$/.test(value) && !/^0x0+$/.test(value), 'canonical nonzero ID required')
}
function u64(value: unknown): asserts value is string {
  check(typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value)
    && BigInt(value) <= (1n << 64n) - 1n, 'exact u64 string required')
}

/** Encodes an authenticated custody read. Callers retain its checkpoint and
 * object references separately. Encoding alone supplies no ownership proof. */
export function encodeAnimacraftSoulDelivery(input: AnimacraftSoulDeliveryContentsV1): Uint8Array {
  const value = structuredClone(input)
  check(value.schema === 'soulidity.animacraft-soul-delivery.v1', 'unsupported schema')
  for (const key of ['soulId', 'stateId', 'wardrobeId', 'makerAccessPassId', 'owner'] as const) id(value[key])
  check(new Set([value.soulId, value.stateId, value.wardrobeId, value.makerAccessPassId]).size === 4, 'custody identities overlap')
  u64(value.ownershipEpoch)
  u64(value.wardrobeRevision)
  u64(value.equipmentRevision)
  check(typeof value.equipmentCommitment === 'string' && /^[0-9a-f]{64}$/.test(value.equipmentCommitment),
    'exact equipment commitment required')
  check(Array.isArray(value.passes) && Array.isArray(value.items) && Array.isArray(value.selections), 'complete custody arrays required')
  const assets = new Set<string>([value.soulId, value.stateId, value.wardrobeId, value.makerAccessPassId])
  const releases = new Set<string>()
  for (const pass of value.passes) {
    id(pass.passId)
    id(pass.releaseId)
    check(!assets.has(pass.passId) && !releases.has(pass.releaseId), 'duplicate Pass or Pack release')
    assets.add(pass.passId)
    releases.add(pass.releaseId)
  }
  const slots = new Set<string>()
  for (const selection of value.selections) {
    u64(selection.selectionIndex)
    id(selection.accessSubject)
    check(BigInt(selection.selectionIndex) < 500n && !slots.has(selection.selectionIndex), 'invalid or duplicate selection slot')
    slots.add(selection.selectionIndex)
    check([0, 1, 2].includes(selection.sourceClass), 'unsupported selection source')
    check(typeof selection.definitionCommitment === 'string' && /^[0-9a-f]{64}$/.test(selection.definitionCommitment), 'exact definition commitment required')
  }
  for (const item of value.items) {
    id(item.itemId)
    check(!assets.has(item.itemId), 'duplicate custody asset')
    assets.add(item.itemId)
    check(['base', 'external'].includes(item.kind) && ['stored', 'equipped'].includes(item.state) && typeof item.withdrawable === 'boolean', 'unsupported Item state')
    const selections = value.selections.filter(selection => selection.accessSubject === item.itemId)
    if (item.state === 'stored') {
      check(item.selectionIndex === null && selections.length === 0, 'stored Item occupies a slot')
    } else {
      u64(item.selectionIndex)
      check(selections.length === 1 && selections[0].selectionIndex === item.selectionIndex
        && selections[0].sourceClass === (item.kind === 'base' ? 0 : 2), 'equipped Item differs from its selection')
    }
  }
  for (const selection of value.selections) {
    const item = value.items.find(item => item.itemId === selection.accessSubject)
    if (selection.sourceClass === 1) {
      check(value.passes.some(pass => pass.passId === selection.accessSubject), 'Pack selection lacks Pass custody')
    } else {
      check((selection.sourceClass === 0 && selection.accessSubject === value.makerAccessPassId)
        || (item?.state === 'equipped' && item.selectionIndex === selection.selectionIndex
          && item.kind === (selection.sourceClass === 0 ? 'base' : 'external')),
        'selection lacks exact Item custody or Maker access')
    }
  }
  // Runtime preserves vector order. Both wallets encode the authenticated
  // inventory and entitlement order from the same on-chain objects.
  return AnimacraftSoulDeliveryBcs.serialize({
    domain: new TextEncoder().encode('animacraft-v8/soul-wardrobe/delivery-v1'),
    soulId: value.soulId, stateId: value.stateId, wardrobeId: value.wardrobeId,
    equipmentRevision: value.equipmentRevision,
    equipmentCommitment: Uint8Array.from(value.equipmentCommitment.match(/../g)!, byte => parseInt(byte, 16)),
    wardrobeRevision: value.wardrobeRevision,
    items: value.items.map(item => ({ itemId: item.itemId, assetClass: item.kind === 'base' ? 1 : 2,
      equipped: item.state === 'equipped', withdrawable: item.withdrawable })),
    passIds: value.passes.map(pass => pass.passId),
  }).toBytes()
}

export function animacraftSoulDeliveryCommitment(input: AnimacraftSoulDeliveryContentsV1): string {
  return toHex(sha256(encodeAnimacraftSoulDelivery(input)))
}

export function validateAnimacraftSoulDeliveryManifest(input: AnimacraftSoulDeliveryManifestV1): AnimacraftSoulDeliveryManifestV1 {
  const value = structuredClone(input)
  check(value.deliveryCommitment === animacraftSoulDeliveryCommitment(value), 'delivery commitment mismatch')
  return value
}
