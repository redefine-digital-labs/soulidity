import { describe, expect, it } from 'vitest'
import { animacraftSoulDeliveryCommitment, encodeAnimacraftSoulDelivery, validateAnimacraftSoulDeliveryManifest,
  type AnimacraftSoulDeliveryContentsV1 } from '../../packages/soulidity-sdk/src/animacraft-soul-delivery'
const id = (value: number) => '0x' + value.toString(16).padStart(64, '0')
function manifest(): AnimacraftSoulDeliveryContentsV1 {
  return { schema: 'soulidity.animacraft-soul-delivery.v1', soulId: id(1), stateId: id(2), wardrobeId: id(3), makerAccessPassId: id(20), owner: id(4),
    ownershipEpoch: '9007199254740993', wardrobeRevision: '7', equipmentRevision:'8', equipmentCommitment:'ef'.repeat(32), passes: [{ passId: id(5), releaseId: id(6) }],
    items: [{ itemId: id(8), kind: 'external', state: 'stored', selectionIndex: null, withdrawable: true },
      { itemId: id(7), kind: 'base', state: 'equipped', selectionIndex: '4', withdrawable: false }],
    selections: [{ selectionIndex: '4', sourceClass: 0, accessSubject: id(7), definitionCommitment: 'ab'.repeat(32) }] }
}
describe('Soul custody delivery manifest', () => {
  it('commits the same Soul, stored and equipped instances and purchased Pack using the original chain inventory order', () => {
    const value = manifest(), commitment = animacraftSoulDeliveryCommitment(value)
    const reversed = structuredClone(value); reversed.items.reverse()
    expect(animacraftSoulDeliveryCommitment(reversed)).not.toBe(commitment)
    expect(value.items[0].itemId).toBe(id(8))
    expect(validateAnimacraftSoulDeliveryManifest({ ...value, deliveryCommitment: commitment }).deliveryCommitment).toBe(commitment)
  })
  it.each(['soulId', 'wardrobeId', 'wardrobeRevision', 'equipmentRevision'])('invalidates the manifest when %s changes', key => {
    const value = manifest(), commitment = animacraftSoulDeliveryCommitment(value)
    const changed = { ...value, [key]: key.endsWith('Id') || key === 'owner' ? id(40) : '9' }
    expect(() => validateAnimacraftSoulDeliveryManifest({ ...changed, deliveryCommitment: commitment })).toThrow('commitment')
  })
  it('rejects a wallet-only external Item masquerading as delivered equipment', () => {
    const value = manifest()
    value.selections.push({ selectionIndex: '5', sourceClass: 2, accessSubject: id(99), definitionCommitment: 'cd'.repeat(32) })
    expect(() => encodeAnimacraftSoulDelivery(value)).toThrow('custody')
  })
  it.each(['duplicate Item', 'stored selection', 'wrong slot', 'wrong kind', 'duplicate Pass', 'two Passes for one Pack', 'lossy epoch', 'overflow revision'])(
    'rejects inconsistent custody for %s', failure => {
      const value = manifest()
      if (failure === 'duplicate Item') value.items.push(structuredClone(value.items[0]))
      if (failure === 'stored selection') value.items[1].state = 'stored'
      if (failure === 'wrong slot') value.items[1].selectionIndex = '1'
      if (failure === 'wrong kind') value.items[1].kind = 'external'
      if (failure === 'duplicate Pass') value.passes.push(structuredClone(value.passes[0]))
      if (failure === 'two Passes for one Pack') value.passes.push({ passId: id(9), releaseId: id(6) })
      if (failure === 'lossy epoch') value.ownershipEpoch = '01'
      if (failure === 'overflow revision') value.wardrobeRevision = '18446744073709551616'
      expect(() => encodeAnimacraftSoulDelivery(value)).toThrow()
    })
})

it.each([0, 1, 2])('rejects a selection with missing custody source %s', sourceClass => {
  const value = manifest()
  value.selections.push({ selectionIndex: '10', sourceClass, accessSubject: id(99), definitionCommitment: 'cd'.repeat(32) })
  expect(() => encodeAnimacraftSoulDelivery(value)).toThrow('custody')
})
it('accepts explicit Maker access and the Soul-owned Pack Pass as usage selections', () => {
  const value = manifest()
  value.selections.push({ selectionIndex: '2', sourceClass: 0, accessSubject: value.makerAccessPassId, definitionCommitment: 'cd'.repeat(32) })
  value.selections.push({ selectionIndex: '3', sourceClass: 1, accessSubject: value.passes[0].passId, definitionCommitment: 'de'.repeat(32) })
  expect(encodeAnimacraftSoulDelivery(value)).toBeInstanceOf(Uint8Array)
})

it.each(['soulId', 'stateId', 'wardrobeId', 'itemId', 'passId'])('rejects Maker access identity aliasing %s', key => {
  const value = manifest()
  value.makerAccessPassId = key === 'itemId' ? value.items[0].itemId : key === 'passId' ? value.passes[0].passId : value[key as 'soulId']
  expect(() => encodeAnimacraftSoulDelivery(value)).toThrow()
})

it('preserves the Runtime delivery commitment across an ownership rotation', () => {
  const value = manifest(), commitment = animacraftSoulDeliveryCommitment(value)
  const buyer = { ...value, owner:id(40), ownershipEpoch:'9007199254740994', deliveryCommitment:commitment }
  expect(validateAnimacraftSoulDeliveryManifest(buyer).deliveryCommitment).toBe(commitment)
})
