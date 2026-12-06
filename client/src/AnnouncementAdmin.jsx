import React, { useEffect, useState } from 'react';
import api from './api';

function AnnouncementAdmin() {

    const [announcements, setAnnouncements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);

    const [form, setForm] = useState({
        title: '',
        description: '',
        category: 'General',
        publishDate: '',
        pinned: false,
        linkLabel: '',
        linkUrl: ''
    });

    // Fetch all announcements
    const fetchAnnouncements = async () => {
        try {
            const res = await api.get('/announcements/admin');
            setAnnouncements(res.data);
        } catch (error) {
            alert('Failed to load announcements.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnnouncements();
    }, []);

    // Handle input changes
    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;

        setForm({
            ...form,
            [name]: type === 'checkbox' ? checked : value
        });
    };

    // Reset form
    const resetForm = () => {
        setForm({
            title: '',
            description: '',
            category: 'General',
            publishDate: '',
            pinned: false,
            linkLabel: '',
            linkUrl: ''
        });

        setEditingId(null);
    };

    // Add or update announcement
    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const payload = {
                ...form,
                publishDate: new Date(form.publishDate).toISOString()
            };

            if (editingId) {
                await api.put(`/announcements/${editingId}`, payload);
                alert('Announcement updated successfully!');
            } else {
                await api.post('/announcements', payload);
                alert('Announcement published successfully!');
            }

            resetForm();
            fetchAnnouncements();

        } catch (error) {
            alert(
                error.response?.data?.message ||
                'Failed to save announcement.'
            );
        }
    };

    // Edit announcement
    const handleEdit = (item) => {

        setEditingId(item._id);

        setForm({
            title: item.title,
            description: item.description,
            category: item.category,
            publishDate: new Date(item.publishDate)
                .toISOString()
                .slice(0, 16),
            pinned: item.pinned,
            linkLabel: item.linkLabel || '',
            linkUrl: item.linkUrl || ''
        });
    };

    // Delete announcement
    const handleDelete = async (id) => {

        if (!window.confirm('Delete this announcement?')) return;

        try {
            await api.delete(`/announcements/${id}`);
            fetchAnnouncements();
        } catch (error) {
            alert('Failed to delete announcement.');
        }
    };

    // Toggle pin
    const handlePin = async (item) => {

        try {
            await api.put(`/announcements/${item._id}`, {
                pinned: !item.pinned
            });

            fetchAnnouncements();

        } catch (error) {
            alert('Failed to update pin status.');
        }
    };

    if (loading) return <p>Loading announcements...</p>;

    return (

        <div className="announcement-admin">

            <h2>Manage Announcements</h2>

            <form onSubmit={handleSubmit}>

                <label>
                    Announcement Title

                    <input
                        type="text"
                        name="title"
                        value={form.title}
                        onChange={handleChange}
                        required
                    />
                </label>

                <label>
                    Description

                    <textarea
                        name="description"
                        value={form.description}
                        onChange={handleChange}
                        required
                    />
                </label>

                <label>
                    Category

                    <select
                        name="category"
                        value={form.category}
                        onChange={handleChange}
                    >
                        <option>Important</option>
                        <option>Event Update</option>
                        <option>General</option>
                        <option>Registration</option>
                        <option>Schedule</option>
                    </select>
                </label>

                <label>
                    Publish Date & Time

                    <input
                        type="datetime-local"
                        name="publishDate"
                        value={form.publishDate}
                        onChange={handleChange}
                        required
                    />
                </label>

                <label>
                    Button text (optional)

                    <input
                        name="linkLabel"
                        value={form.linkLabel}
                        onChange={handleChange}
                        maxLength={60}
                        placeholder="e.g. Register now"
                    />
                </label>

                <label>
                    Button link (optional)

                    <input
                        name="linkUrl"
                        value={form.linkUrl}
                        onChange={handleChange}
                        placeholder="https://… or /events"
                    />
                </label>

                <label>
                    <input
                        type="checkbox"
                        name="pinned"
                        checked={form.pinned}
                        onChange={handleChange}
                    />

                    Pin Announcement
                </label>

                <button type="submit">
                    {editingId ? 'Update Announcement' : 'Add Announcement'}
                </button>

                {editingId && (
                    <button type="button" onClick={resetForm}>
                        Cancel Edit
                    </button>
                )}

            </form>

            <hr />

            <h3>All Announcements ({announcements.length})</h3>

            {announcements.map(item => (

                <article className="admin-announcement" key={item._id}>
                  <div className="admin-announcement-copy">

                    <h3>{item.title}</h3>

                    <p>{item.description}</p>

                    <small>
                        {item.category} |{' '}
                        {new Date(item.publishDate).toLocaleString()}
                    </small>

                    <p>
                        {item.pinned ? 'Pinned' : 'Not pinned'}
                    </p>

                  </div>
                  <div className="admin-announcement-actions">
                    <button onClick={() => handleEdit(item)}>
                        Edit
                    </button>

                    <button onClick={() => handlePin(item)}>
                        {item.pinned ? 'Unpin' : 'Pin'}
                    </button>

                    <button onClick={() => handleDelete(item._id)}>
                        Delete
                    </button>

                  </div>
                </article>

            ))}

        </div>
    );
}

export default AnnouncementAdmin;
