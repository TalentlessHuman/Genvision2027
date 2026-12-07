import React, { useEffect, useState } from 'react';
import api from './api';

// Main site admin: edit the Stay & Food page (places to stay and eat near IIT Bombay).
// This list is stored apart from the rest of the website content, so it has its own Save button.
const blank = kind => ({ kind, name: '', address: '', distance: '', price: '', details: '', phone: '', link: '' });
const FIELDS = [
    ['name', 'Name'],
    ['address', 'Address (also used for the Maps link)'],
    ['distance', 'Distance'],
    ['price', 'Price'],
    ['details', 'Details'],
    ['phone', 'Phone (optional)'],
    ['link', 'Website (optional, starts with https://)']
];

export default function NearbyEditor({ onMessage }) {
    const [list, setList] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        api.get('/content/nearby')
            .then(response => setList({ ...response.data, items: response.data.items || [] }))
            .catch(() => setError('Could not load the list. Reload the page and try again.'));
    }, []);

    if (!list) return <p>{error || 'Loading places…'}</p>;

    const set = (key, value) => setList(current => ({ ...current, [key]: value }));
    const setItem = (index, key, value) => setList(current => ({
        ...current,
        items: current.items.map((item, i) => (i === index ? { ...item, [key]: value } : item))
    }));
    // Moves a place up or down among places of the same type.
    const move = (index, step) => setList(current => {
        const items = [...current.items];
        let other = index + step;
        while (other >= 0 && other < items.length && items[other].kind !== items[index].kind) other += step;
        if (other < 0 || other >= items.length) return current;
        [items[index], items[other]] = [items[other], items[index]];
        return { ...current, items };
    });
    const remove = index => {
        const item = list.items[index];
        if (item.name && !window.confirm(`Remove ${item.name} from the list?`)) return;
        setList(current => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
    };
    const save = async () => {
        setSaving(true);
        setError('');
        try {
            const response = await api.put('/content/nearby', list);
            setList({ ...response.data, items: response.data.items || [] });
            onMessage?.('Stay & Food list saved. It is live now.');
        } catch (err) {
            setError(err.response?.data?.message || 'Could not save the list.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="nearby-editor">
            <label className="editor-field">Page title
                <input value={list.title || ''} maxLength={120} onChange={e => set('title', e.target.value)} />
            </label>
            <label className="editor-field">Intro
                <textarea rows={3} value={list.intro || ''} maxLength={1000} onChange={e => set('intro', e.target.value)} />
            </label>
            <label className="editor-field">Meals note (on the "Places to eat" tab)
                <textarea rows={2} value={list.mealsNote ?? ''} maxLength={400} onChange={e => set('mealsNote', e.target.value)} />
                <small className="editor-help">The first sentence is shown in bold. Leave empty to hide the note.</small>
            </label>

            {[['stay', 'Places to stay', 'place to stay'], ['food', 'Places to eat', 'place to eat']].map(([kind, heading, noun]) => (
                <fieldset className="editor-array" key={kind}>
                    <legend>{heading} ({list.items.filter(item => item.kind === kind).length})</legend>
                    <div className="editor-array-list">
                        {list.items.map((item, index) => (item.kind !== kind ? null : (
                            <fieldset className="editor-item" key={index}>
                                <legend>{item.name || `New ${noun}`}</legend>
                                <label className="editor-field">Type
                                    <select value={item.kind} onChange={e => setItem(index, 'kind', e.target.value)}>
                                        <option value="stay">Place to stay</option>
                                        <option value="food">Place to eat</option>
                                    </select>
                                </label>
                                {FIELDS.map(([key, label]) => (
                                    <label className="editor-field" key={key}>{label}
                                        {key === 'details'
                                            ? <textarea rows={3} value={item[key] || ''} onChange={e => setItem(index, key, e.target.value)} />
                                            : <input value={item[key] || ''} onChange={e => setItem(index, key, e.target.value)} />}
                                    </label>
                                ))}
                                <div className="nearby-editor-actions">
                                    <button type="button" className="small-button" onClick={() => move(index, -1)}>Move up</button>
                                    <button type="button" className="small-button" onClick={() => move(index, 1)}>Move down</button>
                                    <button type="button" className="small-danger" onClick={() => remove(index)}>Remove</button>
                                </div>
                            </fieldset>
                        )))}
                    </div>
                    <button type="button" className="small-button"
                        onClick={() => setList(current => ({ ...current, items: [...current.items, blank(kind)] }))}>
                        Add {noun}
                    </button>
                </fieldset>
            ))}

            {error && <p className="nearby-editor-error" role="alert">{error}</p>}
            <div className="editor-savebar">
                <span>Saved separately from other website changes. Goes live as soon as you save.</span>
                <button type="button" className="btn" onClick={save} disabled={saving}>
                    {saving ? 'Saving…' : 'Save Stay & Food list'}
                </button>
            </div>
        </div>
    );
}
