import { useState } from 'react'
import { Row } from './TicketFiles'

const money = amount => '€' + amount.toFixed(2)
const amountOf = text => {
  const amount = parseFloat(String(text ?? '').replace(/[^\d.,]/g, '').replace(',', '.'))
  return Number.isFinite(amount) ? amount : 0
}

// Costs of one show: the total, a bar split by what the money went on, and the budget.
export default function CostsTab({ concert, tickets, onSave, onEditTickets, onEditCosts }) {
  const [adding, setAdding] = useState(null)
  const merch = (concert.merch || []).reduce((sum, item) => sum + amountOf(item.price), 0)
  const travel = amountOf(concert.travelCost)
  const others = concert.otherCosts || []
  const otherTotal = others.reduce((sum, item) => sum + amountOf(item.price), 0)
  const total = tickets + merch + travel + otherTotal
  const budget = amountOf(concert.budget)
  const split = [['#a78bfa', tickets], ['#f472b6', merch], ['#38bdf8', travel], ['#fbbf24', otherTotal]].filter(([, amount]) => amount > 0)
  const addons = concert.ticketAddons || []
  const change = patch => onSave({ ...concert, ...patch })
  const saveOther = (index, text) => {
    const price = amountOf(text)
    change({ otherCosts: price ? others.map((item, i) => i === index ? { ...item, price } : item) : others.filter((_, i) => i !== index) })
  }

  return <>
    <div className="tk-bx">
      <h3>What it costs</h3>
      <div className="tk-total">{money(total)}</div>
      {total > 0 && <div className="tk-split" aria-hidden="true">{split.map(([color, amount]) => <span key={color} style={{ flexGrow: amount, background: color }} />)}</div>}
      <Row label="Tickets" dot="#a78bfa" value={tickets ? money(tickets) : ''} onTap={onEditTickets} />
      {addons.length > 0 && <div className="tk-note">includes {addons.join(', ')}</div>}
      <Row label="Merch" dot="#f472b6" value={merch ? money(merch) : ''} onTap={onEditCosts} />
      <Row label="Travel" dot="#38bdf8" value={travel ? money(travel) : ''} inputValue={concert.travelCost || ''} inputMode="decimal" onSave={text => change({ travelCost: amountOf(text) || null })} />
      {others.map((item, index) => <Row key={index} label={item.name || 'Other'} dot="#fbbf24" value={amountOf(item.price) ? money(amountOf(item.price)) : ''} inputValue={item.price || ''} inputMode="decimal" onSave={text => saveOther(index, text)} />)}
      {adding === 'choose' ? <div className="tk-add">
        {['Food and drinks', 'Hotel', 'Parking', 'Other'].map(name => <button key={name} type="button" onClick={() => setAdding(name)}>{name}</button>)}
      </div> : adding ? <Row label={adding} dot="#fbbf24" value="" inputMode="decimal" startEditing onSave={text => {
        setAdding(null)
        if (amountOf(text)) change({ otherCosts: [...others, { name: adding, price: amountOf(text) }] })
      }} /> : <div className="tk-r"><button type="button" onClick={() => setAdding('choose')}><i>+ add food, drinks or other</i></button></div>}
    </div>

    <div className="tk-bx">
      <h3>Budget</h3>
      <Row label="Budget" value={budget ? money(budget) : ''} inputValue={concert.budget || ''} inputMode="decimal" onSave={text => change({ budget: amountOf(text) ? String(amountOf(text)) : '' })} />
      {budget > 0 && <div className="tk-r"><span>{total > budget ? 'Over' : 'Left'}</span><b style={total > budget ? { color: '#fb7185' } : undefined}>{money(Math.abs(budget - total))}</b></div>}
    </div>
  </>
}
