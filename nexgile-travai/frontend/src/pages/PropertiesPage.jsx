import React, { useEffect, useState } from 'react';
import {
  Building2,
  MapPin,
  Star,
  Plus,
  Pencil,
  Trash2,
  Search,
  Phone,
  Mail,
  LayoutGrid,
  List,
  Wifi,
  Coffee,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  ConfirmDialog,
  EditorialImage,
  EmptyState,
  LoadingSpinner,
  Modal,
  SegmentedControl,
  SlideDrawer,
  formatCurrency,
} from '../components/UI';
import { LOCAL_IMAGES } from '../lib/images';

const emptyForm = {
  name: '',
  location: '',
  property_type: 'Resort',
  description: '',
  amenities: 'Free Wi-Fi, Spa, Breakfast Included, Infinity Pool',
  contact_email: '',
  contact_phone: '',
  rating: 4.7,
  image_url: '',
};

const getAmenityIcon = (label = '') => {
  const l = label.toLowerCase();
  if (l.includes('wi-fi')) return Wifi;
  if (l.includes('breakfast') || l.includes('dining')) return Coffee;
  return Sparkles;
};

export default function PropertiesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [viewMode, setViewMode] = useState('grid');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [confirmDel, setConfirmDel] = useState(null);
  const [detailProp, setDetailProp] = useState(null);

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
        showToast('New sanctuary added to collection');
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
      showToast(`Removed ${confirmDel.name}`);
      setConfirmDel(null);
      setDetailProp(null);
      load();
    } catch (err) {
      showToast(extractError(err, 'Delete failed'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Sanctuary Collection</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">Properties</h1>
          <p className="text-sm text-[#747D75] mt-1">Curate residences, rates, amenities, and live availability across your portfolio.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <SegmentedControl
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'grid', label: 'Grid', icon: LayoutGrid },
              { value: 'list', label: 'List', icon: List },
            ]}
          />
          {isAdmin && (
            <button onClick={openCreate} className="luxury-btn-primary text-xs py-2.5">
              <Plus className="w-4 h-4" /> Add Sanctuary
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="luxury-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#747D75] absolute left-3.5 top-3" />
          <input
            className="luxury-input pl-10"
            placeholder="Search by sanctuary name or destination..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="luxury-input sm:w-52" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All Collection Types</option>
          <option value="Resort">Resort</option>
          <option value="Hotel">Hotel</option>
          <option value="Boutique">Boutique</option>
          <option value="Business Hotel">Business Hotel</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Curating property collection..." />
      ) : properties.length === 0 ? (
        <div className="luxury-card">
          <EmptyState icon={Building2} title="No sanctuaries match" description="Try broadening your search or add a new property." />
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {properties.map((p) => (
            <article key={p.id} className="group luxury-card overflow-hidden flex flex-col transition-all duration-200 hover:shadow-elevated">
              <div className="relative h-60 cursor-pointer" onClick={() => setDetailProp(p)}>
                <EditorialImage
                  src={p.image_url || LOCAL_IMAGES.heroResort}
                  alt={p.name}
                  fallback={LOCAL_IMAGES.heroResort}
                  className="w-full h-full"
                  imgClassName="group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#151917]/80 via-transparent to-[#151917]/20" />
                <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                  <span className="luxury-badge bg-[#151917]/75 backdrop-blur-sm text-[#F8F5EE] border border-white/15">
                    {p.property_type}
                  </span>
                </div>
                <div className="absolute top-3.5 right-3.5 luxury-badge bg-[#FCFBF8]/95 text-[#142D26]">
                  <Star className="w-3 h-3 fill-[#C5A46D] text-[#C5A46D]" />
                  <span className="tabular-nums font-semibold">{p.rating}</span>
                </div>
                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-[#F8F5EE]">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#C5A46D] flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {p.location}
                    </p>
                    <h3 className="font-serif text-xl font-medium mt-0.5">{p.name}</h3>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[#FCFBF8]/20 backdrop-blur-sm flex items-center justify-center group-hover:bg-[#C5A46D] group-hover:text-[#151917] transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col">
                <p className="text-xs text-[#747D75] line-clamp-2 leading-relaxed">{p.description}</p>

                <div className="grid grid-cols-3 gap-3 mt-4 py-3.5 border-y border-[#E7E3DA]">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">Available</p>
                    <p className="text-sm font-semibold text-[#142D26] mt-0.5 tabular-nums">{p.available_rooms} / {p.total_rooms}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">Occupancy</p>
                    <p className="text-sm font-semibold text-[#142D26] mt-0.5 tabular-nums">{p.occupancy_rate}%</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">Avg Rate</p>
                    <p className="text-sm font-semibold text-[#7D6133] mt-0.5 tabular-nums">{formatCurrency(p.avg_price)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3.5 flex-1">
                  {(p.amenities || []).slice(0, 3).map((a) => {
                    const Icon = getAmenityIcon(a);
                    return (
                      <span key={a} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F2EDE2] text-[#202822] text-[11px]">
                        <Icon className="w-3 h-3 text-[#747D75]" /> {a}
                      </span>
                    );
                  })}
                </div>

                <div className="mt-4 pt-3 border-t border-[#E7E3DA] flex items-center justify-between">
                  <button
                    onClick={() => setDetailProp(p)}
                    className="text-xs font-semibold text-[#142D26] hover:text-[#C5A46D] transition-colors"
                  >
                    Inspect Details
                  </button>
                  {isAdmin && (
                    <div className="flex gap-1.5">
                      <button onClick={() => openEdit(p)} className="luxury-icon-btn w-8 h-8" title="Edit property">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setConfirmDel(p)} className="luxury-icon-btn w-8 h-8 hover:border-[#9E4D3E] hover:text-[#9E4D3E]" title="Delete property">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="luxury-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                <tr>
                  <th className="px-5 py-3.5 text-left">Sanctuary</th>
                  <th className="px-5 py-3.5 text-left">Type</th>
                  <th className="px-5 py-3.5 text-center">Rating</th>
                  <th className="px-5 py-3.5 text-center">Availability</th>
                  <th className="px-5 py-3.5 text-right">Occupancy</th>
                  <th className="px-5 py-3.5 text-right">Avg Rate</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {properties.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F2EDE2]/35 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <EditorialImage src={p.image_url} alt={p.name} className="w-12 h-9 rounded-md shrink-0" />
                        <div>
                          <p className="font-semibold text-[#202822]">{p.name}</p>
                          <p className="text-xs text-[#747D75]">{p.location}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">{p.property_type}</td>
                    <td className="px-5 py-3.5 text-center text-xs font-semibold tabular-nums">★ {p.rating}</td>
                    <td className="px-5 py-3.5 text-center text-xs tabular-nums">{p.available_rooms} / {p.total_rooms}</td>
                    <td className="px-5 py-3.5 text-right text-xs font-semibold tabular-nums">{p.occupancy_rate}%</td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#142D26]">{formatCurrency(p.avg_price)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button onClick={() => setDetailProp(p)} className="luxury-btn-secondary py-1 px-2.5 text-xs">Details</button>
                        {isAdmin && (
                          <button onClick={() => openEdit(p)} className="luxury-icon-btn w-8 h-8"><Pencil className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Property Details Slide-Over Drawer */}
      <SlideDrawer
        open={!!detailProp}
        onClose={() => setDetailProp(null)}
        title={detailProp?.name || ''}
        subtitle={detailProp ? `${detailProp.location} • ${detailProp.property_type}` : ''}
      >
        {detailProp && (
          <div className="space-y-6">
            <EditorialImage
              src={detailProp.image_url || LOCAL_IMAGES.heroResort}
              alt={detailProp.name}
              className="w-full h-56 rounded-[10px]"
            />
            <p className="text-sm text-[#747D75] leading-relaxed">{detailProp.description}</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="luxury-surface p-3.5">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">Suites Ready</p>
                <p className="font-serif text-2xl text-[#142D26] mt-1 tabular-nums">{detailProp.available_rooms}/{detailProp.total_rooms}</p>
              </div>
              <div className="luxury-surface p-3.5">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">Occupancy</p>
                <p className="font-serif text-2xl text-[#142D26] mt-1 tabular-nums">{detailProp.occupancy_rate}%</p>
              </div>
              <div className="luxury-surface p-3.5">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">Avg Rate</p>
                <p className="font-serif text-2xl text-[#7D6133] mt-1 tabular-nums">{formatCurrency(detailProp.avg_price)}</p>
              </div>
            </div>
            <div>
              <p className="luxury-label">Amenities & Experiences</p>
              <div className="flex flex-wrap gap-2">
                {(detailProp.amenities || []).map((a) => (
                  <span key={a} className="px-3 py-1 rounded-full border border-[#E7E3DA] bg-[#FCFBF8] text-xs text-[#202822]">{a}</span>
                ))}
              </div>
            </div>
            <div className="space-y-2 text-xs text-[#747D75] pt-3 border-t border-[#E7E3DA]">
              {detailProp.contact_email && <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-[#142D26]" /> {detailProp.contact_email}</p>}
              {detailProp.contact_phone && <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-[#142D26]" /> {detailProp.contact_phone}</p>}
            </div>
            {isAdmin && (
              <div className="flex gap-2.5 pt-4 border-t border-[#E7E3DA]">
                <button onClick={() => { setDetailProp(null); openEdit(detailProp); }} className="luxury-btn-primary flex-1">
                  <Pencil className="w-4 h-4" /> Edit Sanctuary
                </button>
                <button onClick={() => setConfirmDel(detailProp)} className="luxury-btn-danger">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </SlideDrawer>

      {/* Create/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Sanctuary' : 'Add New Sanctuary'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="luxury-label">Property Name</label>
              <input className="luxury-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Location</label>
              <input className="luxury-input" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Collection Type</label>
              <select className="luxury-input" value={form.property_type} onChange={(e) => setForm({ ...form, property_type: e.target.value })}>
                <option value="Resort">Resort</option>
                <option value="Hotel">Hotel</option>
                <option value="Boutique">Boutique</option>
                <option value="Business Hotel">Business Hotel</option>
              </select>
            </div>
            <div>
              <label className="luxury-label">Rating (0 - 5)</label>
              <input type="number" step="0.1" min="0" max="5" className="luxury-input" value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Contact Email</label>
              <input type="email" className="luxury-input" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Contact Phone</label>
              <input className="luxury-input" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="luxury-label">Editorial Description</label>
            <textarea rows={2} className="luxury-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label className="luxury-label">Amenities (comma separated)</label>
            <input className="luxury-input" value={form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} />
          </div>
          <div>
            <label className="luxury-label">Image URL (optional)</label>
            <input className="luxury-input" placeholder="https://..." value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="luxury-btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="luxury-btn-primary">{editing ? 'Save Changes' : 'Add Sanctuary'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDel}
        title="Remove Sanctuary"
        message={`Permanently delete "${confirmDel?.name}" and its rooms from your portfolio?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
