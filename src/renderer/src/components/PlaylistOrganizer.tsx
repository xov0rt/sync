import { useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react'
import type { Playlist } from '../types'

export default function PlaylistOrganizer({ playlist, de, onSave, onClose }: {
  playlist: Playlist
  de: boolean
  onSave: (order: number[]) => void
  onClose: () => void
}) {
  const [order, setOrder] = useState(() => playlist.tracks.map((_, index) => index))
  const [selection, setSelection] = useState<number[]>([])
  const [dragged, setDragged] = useState<number | null>(null)
  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= order.length) return
    const next = [...order]
    next.splice(to, 0, ...next.splice(from, 1))
    setOrder(next)
  }
  return (
    <div className="organizer-overlay" onClick={onClose}>
      <section className="panel organizer" role="dialog" aria-modal="true" aria-labelledby="organizer-title" onClick={event => event.stopPropagation()}>
        <h2 id="organizer-title">{playlist.name}</h2>
        <div className="organizer-tools">
          <button type="button" onClick={() => setSelection(selection.length === order.length ? [] : [...order])}>
            {selection.length === order.length && order.length ? (de ? 'Auswahl aufheben' : 'Deselect all') : (de ? 'Alle auswählen' : 'Select all')}
          </button>
          <button type="button" disabled={!selection.length} onClick={() => {
            setOrder(order.filter(index => !selection.includes(index)))
            setSelection([])
          }}><Trash2 size={16}/> {de ? 'Auswahl entfernen' : 'Remove selected'} ({selection.length})</button>
        </div>
        <p>{de ? 'Ziehe die Titel in die gewünschte Reihenfolge oder nutze die Pfeile.' : 'Drag tracks to reorder them or use the arrow buttons.'}</p>
        <ol>
          {order.map((index,position) => <li key={index} onDragOver={event => {
            if (dragged !== null) event.preventDefault()
          }} onDrop={event => {
            event.preventDefault()
            if (dragged !== null) move(order.indexOf(dragged),position)
            setDragged(null)
          }}>
            <span className="organizer-grip" draggable onDragStart={event => {
              event.dataTransfer.setData('text/plain',String(index))
              event.dataTransfer.effectAllowed = 'move'
              setDragged(index)
            }} onDragEnd={() => setDragged(null)}><GripVertical size={17} aria-hidden="true"/></span>
            <label><input type="checkbox" checked={selection.includes(index)} onChange={event => {
              setSelection(event.target.checked ? [...selection,index] : selection.filter(value => value !== index))
            }}/><span>{playlist.tracks[index]?.title}</span></label>
            <button type="button" aria-label={de ? 'Nach oben' : 'Move up'} disabled={position === 0} onClick={() => move(position,position-1)}><ArrowUp size={16}/></button>
            <button type="button" aria-label={de ? 'Nach unten' : 'Move down'} disabled={position === order.length-1} onClick={() => move(position,position+1)}><ArrowDown size={16}/></button>
          </li>)}
        </ol>
        <div className="organizer-tools">
          <button type="button" onClick={onClose}>{de ? 'Abbrechen' : 'Cancel'}</button>
          <button className="organizer-save" type="button" onClick={() => onSave(order)}>{de ? 'Speichern' : 'Save changes'}</button>
        </div>
      </section>
    </div>
  )
}
