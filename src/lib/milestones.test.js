import test from 'node:test'
import assert from 'node:assert/strict'
import { attendedShows, reachedMilestones, newMilestones, planCelebration, readCelebrated, writeCelebrated, milestoneLabel } from './milestones.js'

const today = '2026-12-15'
const show = (n, extra = {}) => ({ id: `s${n}`, date: `2020-01-${String((n % 28) + 1).padStart(2, '0')}`, ...extra })
const many = n => Array.from({ length: n }, (_, i) => show(i))

test('wishlist, future, undated and duplicate shows are not counted', () => {
  const list = [show(1), show(1), { id: 'w', date: '2020-01-01', wishlist: true }, { id: 'f', date: '2027-01-01' }, { id: 'u' }, { id: 'bad', date: 'soon' }, null]
  assert.equal(attendedShows(list, today).length, 1)
  assert.equal(attendedShows(undefined, today).length, 0)
})

test('a show today is not yet attended (matches the app\'s own counting)', () => {
  assert.equal(attendedShows([{ id: 'a', date: today }], today).length, 0)
})

test('step milestones appear at 1, 10, 25, 50, 100 and every 50 after', () => {
  assert.deepEqual([...reachedMilestones(many(0), { today })], [])
  assert.deepEqual([...reachedMilestones(many(1), { today })], ['shows-1'])
  assert.deepEqual([...reachedMilestones(many(24), { today })], ['shows-1', 'shows-10'])
  assert.equal(reachedMilestones(many(25), { today }).has('shows-25'), true)
  assert.equal(reachedMilestones(many(100), { today }).has('shows-100'), true)
  assert.equal(reachedMilestones(many(149), { today }).has('shows-150'), false)
  assert.equal(reachedMilestones(many(200), { today }).has('shows-200'), true)
})

test('first festival and perfect rating follow the rating scale', () => {
  const festival = [{ id: 'a', date: '2020-05-01', type: 'festival', rating: 4 }]
  const r = reachedMilestones(festival, { today })
  assert.equal(r.has('first-festival'), true)
  assert.equal(r.has('perfect-rating'), false)
  assert.equal(reachedMilestones([{ id: 'b', date: '2020-05-01', rating: 5 }], { today }).has('perfect-rating'), true)
  assert.equal(reachedMilestones([{ id: 'b', date: '2020-05-01', rating: 5 }], { today, ratingMax: 10 }).has('perfect-rating'), false)
  assert.equal(reachedMilestones([{ id: 'b', date: '2020-05-01', rating: 10 }], { today, ratingMax: 10 }).has('perfect-rating'), true)
  assert.equal(reachedMilestones([{ id: 'b', date: '2020-05-01', rating: 0 }], { today }).has('perfect-rating'), false)
})

test('a wishlist festival never counts as first festival', () => {
  assert.equal(reachedMilestones([{ id: 'a', date: '2020-05-01', type: 'festival', wishlist: true }], { today }).has('first-festival'), false)
})

test('first run on a device quietly marks everything already earned', () => {
  const reached = reachedMilestones(many(60), { today })
  const plan = planCelebration(reached, null)
  assert.equal(plan.kind, 'catchup')
  assert.deepEqual(new Set(plan.mark), reached)
})

test('one new milestone celebrates, several at once become one summary, none is quiet', () => {
  assert.equal(planCelebration(new Set(['shows-1']), new Set(['shows-1'])).kind, 'none')
  assert.deepEqual(planCelebration(new Set(['shows-1', 'shows-10']), new Set(['shows-1'])), { kind: 'single', id: 'shows-10', mark: ['shows-10'] })
  const summary = planCelebration(new Set(['shows-1', 'shows-10', 'shows-25']), new Set())
  assert.equal(summary.kind, 'summary')
  assert.equal(summary.count, 3)
})

test('deleting a show and adding it back does not celebrate twice', () => {
  const celebrated = new Set(['shows-1'])
  assert.deepEqual(newMilestones(reachedMilestones(many(1), { today }), celebrated), [])
})

test('celebrated flags round-trip per account and survive bad data', () => {
  const store = new Map()
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  assert.equal(readCelebrated(storage, 'a'), null)
  writeCelebrated(storage, 'a', new Set(['shows-1']))
  assert.deepEqual([...readCelebrated(storage, 'a')], ['shows-1'])
  assert.equal(readCelebrated(storage, 'b'), null)
  store.set('settracker.celebrated.v1:a', '{broken')
  assert.equal(readCelebrated(storage, 'a'), null)
})

test('labels read naturally', () => {
  assert.equal(milestoneLabel('shows-10'), '10 shows')
  assert.equal(milestoneLabel('first-festival'), 'your first festival')
})

test('cancelled shows and same-day duplicates are not counted', () => {
  const list = [
    { id: 'a', artist: 'X', venue: 'V', date: '2020-01-01' },
    { id: 'b', artist: 'x ', venue: 'v', date: '2020-01-01' },
    { id: 'c', artist: 'Y', venue: 'V', date: '2020-01-02', cancelled: true },
    { id: 'd', artist: 'Z', venue: 'V', date: '2020-01-03', status: 'cancelled' },
  ]
  assert.equal(attendedShows(list, today).length, 1)
})

test('clearing the flags starts a fresh log for that account only', async () => {
  const { clearCelebrated, writeCelebrated, readCelebrated, BADGES_CELEBRATED_KEY } = await import('./milestones.js')
  const store = new Map()
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }
  writeCelebrated(storage, 'a', new Set(['shows-1']))
  writeCelebrated(storage, 'a', new Set(['first-show:earned']), BADGES_CELEBRATED_KEY)
  writeCelebrated(storage, 'b', new Set(['shows-1']))
  clearCelebrated(storage, 'a')
  assert.equal(readCelebrated(storage, 'a'), null)
  assert.equal(readCelebrated(storage, 'a', BADGES_CELEBRATED_KEY), null)
  assert.ok(readCelebrated(storage, 'b'))
})
