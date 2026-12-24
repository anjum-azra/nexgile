import React, { useEffect, useState } from 'react';
import { Building2, MapPin, Star, Plus, Pencil, Trash2, Search, Phone, Mail } from 'lucide-react';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog, EmptyState, LoadingSpinner, Modal, formatCurrency } from '../components/UI';

const emptyForm = {
  name: '',
  location: '',
  property_type: 'Hotel',
  description: '',
  amenities: 'Free Wi-Fi, Breakfast Included, Gym',
  contact_email: '',
  contact_phone: '',
  rating: 4.5,
  image_url: '',
};

export default function PropertiesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [confirmDel, setConfirmDel] = useState(null);

  const load = async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (typeFilter) params.property_type = typeFilter;
      const { data } = await api.get('/api/properties', { params });
      setProperties(data);
    } catch (err) {
      showToast(extractError(err, 'Failed to load properties'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, typeFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name,
      location: p.location,
      property_type: p.property_type,
      description: p.description,
      amenities: (p.amenities || []).join(', '),
      contact_email: p.contact_email,
      contact_phone: p.contact_phone,
      rating: p.rating,
      image_url: p.image_url,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      rating: Number(form.rating),
      amenities: form.amenities.split(',').map((a) => a.trim()).filter(Boolean),
    };
    try {
      if (editing) {
        await api.put(`/api/properties/${editing.id}`, payload);
        showToast('Property updated');
      } else {
        await api.post('/api/properties', payload);
        showToast('Property created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(extractError(err, 'Save failed'), 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/api/properties/${confirmDel.id}`);
      showToast(`Deleted ${confirmDel.name}`);
      setConfirmDel(null);
      load();
    } catch (err) {
      showToast(extractError(err, 'Delete failed'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Property Portfolio</h2>
          <p className="text-xs text-slate-500">Manage hotels, resorts, and occupancy metrics across locations.</p>
        </div>
        {isAdmin && (
          <button onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Property
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            className="input-field pl-9"
            placeholder="Search by property name or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input-field sm:w-48" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All Property Types</option>
          <option value="Hotel">Hotel</option>
          <option value="Resort">Resort</option>
          <option value="Boutique">Boutique</option>
          <option value="Business Hotel">Business Hotel</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : properties.length === 0 ? (
        <div className="card">
          <EmptyState icon={Building2} title="No properties found" description="Try adjusting your filters or create a new property." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {properties.map((p) => (
            <div key={p.id} className="card overflow-hidden flex flex-col">
              <div className="h-44 bg-slate-200 relative overflow-hidden">
                <img
                  src={p.image_url || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&auto=format&fit=crop'}
                  alt={p.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 left-3 badge bg-navy-900/85 text-white">{p.property_type}</span>
                <span className="absolute top-3 right-3 badge bg-white/95 text-slate-900 gap-1">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {p.rating}
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="text-base font-semibold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" /> {p.location}
                </p>
                <p className="text-xs text-slate-600 mt-3 line-clamp-2">{p.description}</p>

                <div className="grid grid-cols-3 gap-2 mt-4 py-3 border-y border-slate-100 text-center">
                  <div>
                    <p className="text-[11px] text-slate-500">Rooms</p>
                    <p className="text-sm font-bold text-slate-900">{p.available_rooms}/{p.total_rooms}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Occupancy</p>
                    <p className="text-sm font-bold text-blue-700">{p.occupancy_rate}%</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Avg Rate</p>
                    <p className="text-sm font-bold text-teal-700">{formatCurrency(p.avg_price)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(p.amenities || []).slice(0, 4).map((a) => (
                    <span key={a} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[11px]">{a}</span>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="space-y-0.5 truncate">
                    {p.contact_email && <p className="flex items-center gap-1 truncate"><Mail className="w-3 h-3" /> {p.contact_email}</p>}
                    {p.contact_phone && <p className="flex items-center gap-1"><Phone className="w-3 h-3" /> {p.contact_phone}</p>}
                  </div>
                  {isAdmin && (
                    <div className="flex gap-1.5 shrink-0">
                      <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700" title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setConfirmDel(p)} className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600" title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Property' : 'Add New Property'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Property Name</label>
              <input className="input-field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Location</label>
              <input className="input-field" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Property Type</label>
              <select className="input-field" value={form.property_type} onChange={(e) => setForm({ ...form, property_type: e.target.value })}>
                <option value="Hotel">Hotel</option>
                <option value="Resort">Resort</option>
                <option value="Boutique">Boutique</option>
                <option value="Business Hotel">Business Hotel</option>
              </select>
            </div>
            <div>
              <label className="label-text">Rating (0 - 5)</label>
              <input type="number" step="0.1" min="0" max="5" className="input-field" value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Contact Email</label>
              <input type="email" className="input-field" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Contact Phone</label>
              <input className="input-field" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea rows={2} className="input-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Amenities (comma separated)</label>
            <input className="input-field" value={form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Image URL (optional)</label>
            <input className="input-field" placeholder="https://..." value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Save Changes' : 'Create Property'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDel}
        title="Delete Property"
        message={`Are you sure you want to delete "${confirmDel?.name}" and all of its rooms?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
