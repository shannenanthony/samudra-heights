import { FLOORS, matches, type Filter } from './data'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'available', label: 'Available' },
  { key: '2 BHK', label: '2 BHK' },
  { key: '3 BHK', label: '3 BHK' },
]

type Props = { selected: number | null; filter: Filter; onSelect: (index: number | null) => void; onFilter: (filter: Filter) => void; balcony: number | null; onBalcony: (flat: number | null) => void }

export default function Panel({ selected, filter, onSelect, onFilter, balcony, onBalcony }: Props) {
  const floor = selected === null ? null : FLOORS[selected]
  const free = FLOORS.flatMap((f) => f.flats).filter((flat) => matches(flat, filter === 'all' ? 'available' : filter)).length

  return (
    <aside className="panel">
      <header>
        <h1>Samudra Heights</h1>
        <p>Homes by the sea. Pick a floor to look inside.</p>
      </header>

      {floor ? (
        <section className="detail" aria-live="polite">
          <div className="detail-head">
            <h2>Floor {floor.number}</h2>
            <div className="move">
              <button aria-label="Floor below" disabled={floor.index === 0} onClick={() => onSelect(floor.index - 1)}>↓</button>
              <button aria-label="Floor above" disabled={floor.index === FLOORS.length - 1} onClick={() => onSelect(floor.index + 1)}>↑</button>
            </div>
          </div>
          {floor.flats.map((flat, i) => (
            <article key={flat.id} className="flat">
              <div className="flat-top"><h3>{flat.type}</h3><span className={`tag ${flat.status}`}>{flat.status}</span></div>
              <p className="price">{flat.status === 'sold' ? 'Sold' : flat.price}</p>
              <dl>
                <div><dt>Home</dt><dd>{flat.id}</dd></div>
                <div><dt>Area</dt><dd>{flat.area} sq ft</dd></div>
                <div><dt>Faces</dt><dd>{flat.facing}</dd></div>
              </dl>
              <button className="see" aria-pressed={balcony === i} onClick={() => onBalcony(balcony === i ? null : i)}>{balcony === i ? 'Leave the balcony' : 'See the balcony view'}</button>
            </article>
          ))}
          <button className="back" onClick={() => onSelect(null)}>Show whole building</button>
        </section>
      ) : (
        <section className="list">
          <div className="filters" role="group" aria-label="Filter homes">
            {FILTERS.map((f) => <button key={f.key} aria-pressed={filter === f.key} onClick={() => onFilter(f.key)}>{f.label}</button>)}
          </div>
          <p className="count"><b>{free}</b> homes available{filter === '2 BHK' || filter === '3 BHK' ? `, ${filter}` : ''}</p>
          <ol>
            {[...FLOORS].reverse().map((f) => (
              <li key={f.number}>
                <button onClick={() => onSelect(f.index)} className={f.flats.some((flat) => matches(flat, filter)) ? '' : 'dim'}
                  aria-label={`Floor ${f.number}: ${f.flats.map((flat) => `${flat.type} ${flat.status}`).join(', ')}`}>
                  <span className="num">{f.number}</span>
                  {f.flats.map((flat) => <span key={flat.id} className={`cell ${flat.status} ${matches(flat, filter) ? '' : 'out'}`}>{flat.type}</span>)}
                </button>
              </li>
            ))}
          </ol>
          <ul className="key"><li className="available">Available</li><li className="reserved">Reserved</li><li className="sold">Sold</li></ul>
        </section>
      )}
      <footer>Concept project with sample data. Built by Shannen Anthony.</footer>
    </aside>
  )
}
