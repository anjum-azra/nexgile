import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BedDouble, Plus, Pencil, Trash2, Search, Sparkles, LayoutGrid, List, Users } from 'lucide-react';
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
  StatusBadge,
  formatCurrency,
} from '../components/UI';
import { getRoomImage, LOCAL_IMAGES } from '../lib/images';

const ROOM_STATUSES = ['Available', 'Occupied', 'Reserved', 'Cleaning', 'Maintenance'];

const emptyRoom = {
  property_id: '',
  room_number: '',
  room_type: 'Deluxe',
  base_price: 180,
  min_price: 130,
  max_price: 300,
  max_occupancy: 2,
  floor: 1,
  status: 'Available',
  amenities: 'Free Wi-Fi, Rain Shower, Espresso Bar',
  description: '',
};

export default function RoomsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('rooms');
  const [viewMode, setViewMode] = useState('grid');
  const [rooms, setRooms] = useState([]);
  const [properties, setProperties] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [propFilter, setPropFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [roomModal, setRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState(emptyRoom);
  const [confirmDel, setConfirmDel] = useState(null);

  const [taskModal, setTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({
    property_id: '',
    room_id: '',
    task_type: 'Turnover Cleaning',
    assigned_to: 'Housekeeping Team A',
    priority: 'Medium',
    notes: '',
  });

  const loadAll = async () => {
    try {
      const [pRes, rRes, tRes] = await Promise.all([
        api.get('/api/properties'),
        api.get('/api/rooms', {
          params: {
            ...(propFilter ? { property_id: propFilter } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(typeFilter ? { room_type: typeFilter } : {}),
            ...(search ? { search } : {}),
          },
        }),
        api.get('/api/housekeeping'),
      ]);
      setProperties(pRes.data);
      setRooms(rRes.data);
      setTasks(tRes.data);
    } catch (err) {
      showToast(extractError(err, 'Failed to load rooms'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [propFilter, statusFilter, typeFilter, search]);

  const handleStatusChange = async (roomId, status) => {
    try {
      await api.patch(`/api/rooms/${roomId}/status`, { status });
      showToast(`Suite status updated to ${status}`);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const openCreateRoom = () => {
    setEditingRoom(null);
    setRoomForm({ ...emptyRoom, property_id: properties[0]?.id || '' });
    setRoomModal(true);
  };

  const openEditRoom = (r) => {
    setEditingRoom(r);
    setRoomForm({
      property_id: r.property_id,
      room_number: r.room_number,
      room_type: r.room_type,
      base_price: r.base_price,
      min_price: r.min_price,
      max_price: r.max_price,
      max_occupancy: r.max_occupancy,
      floor: r.floor,
      status: r.status,
      amenities: (r.amenities || []).join(', '),
      description: r.description,
    });
    setRoomModal(true);
  };

  const saveRoom = async (e) => {
    e.preventDefault();
    const payload = {
      ...roomForm,
      property_id: Number(roomForm.property_id),
      base_price: Number(roomForm.base_price),
      min_price: Number(roomForm.min_price),
      max_price: Number(roomForm.max_price),
      max_occupancy: Number(roomForm.max_occupancy),
      floor: Number(roomForm.floor),
      amenities: roomForm.amenities.split(',').map((a) => a.trim()).filter(Boolean),
    };
    try {
      if (editingRoom) {
        await api.put(`/api/rooms/${editingRoom.id}`, payload);
        showToast('Room updated');
      } else {
        await api.post('/api/rooms', payload);
        showToast('Room created');
      }
      setRoomModal(false);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const deleteRoom = async () => {
    try {
      await api.delete(`/api/rooms/${confirmDel.id}`);
      showToast(`Room #${confirmDel.room_number} removed`);
      setConfirmDel(null);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const createTask = async (e) => {
    e.preventDefault();
    try {
      const selectedRoom = rooms.find((r) => r.id === Number(taskForm.room_id));
      await api.post('/api/housekeeping', {
        ...taskForm,
        property_id: selectedRoom?.property_id || Number(taskForm.property_id),
        room_id: Number(taskForm.room_id),
      });
      showToast('Housekeeping task assigned');
      setTaskModal(false);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const updateTaskStatus = async (taskId, status) => {
    try {
      await api.patch(`/api/housekeeping/${taskId}`, { status });
      showToast(`Task marked ${status}`);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Accommodations & Care</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">Rooms & Suites</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'rooms', label: `Suites (${rooms.length})` },
              { value: 'housekeeping', label: `Housekeeping (${tasks.length})` },
            ]}
          />
          {tab === 'rooms' && (
            <SegmentedControl
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'grid', label: 'Grid', icon: LayoutGrid },
                { value: 'list', label: 'List', icon: List },
              ]}
            />
          )}
          <button
            onClick={() => {
              setTaskForm({ ...taskForm, property_id: rooms[0]?.property_id || '', room_id: rooms[0]?.id || '' });
              setTaskModal(true);
            }}
            className="luxury-btn-secondary text-xs py-2.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" /> Assign Care
          </button>
          {isAdmin && (
            <button onClick={openCreateRoom} className="luxury-btn-primary text-xs py-2.5">
              <Plus className="w-3.5 h-3.5" /> Add Suite
            </button>
          )}
        </div>
      </div>

      {tab === 'rooms' && (
        <>
          <div className="luxury-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#747D75] absolute left-3.5 top-3" />
              <input className="luxury-input pl-10" placeholder="Search room number..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="luxury-input" value={propFilter} onChange={(e) => setPropFilter(e.target.value)}>
              <option value="">All Sanctuaries</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select className="luxury-input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">All Categories</option>
              {['Standard', 'Deluxe', 'Executive', 'Suite', 'Villa'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className="luxury-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {ROOM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : rooms.length === 0 ? (
            <div className="luxury-card"><EmptyState icon={BedDouble} title="No accommodations found" /></div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {rooms.map((r, idx) => (
                <article key={r.id} className="group luxury-card overflow-hidden flex flex-col hover:shadow-elevated transition-all duration-200">
                  <div className="relative h-48">
                    <EditorialImage
                      src={getRoomImage(r.room_type, idx)}
                      fallback={LOCAL_IMAGES.suiteLuxury}
                      alt={`${r.room_type} room`}
                      className="w-full h-full"
                      imgClassName="group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#151917]/65 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3">
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-[#F8F5EE]">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#C5A46D]">{r.property_name}</p>
                        <h3 className="font-serif text-lg">Suite #{r.room_number} — {r.room_type}</h3>
                      </div>
                      <p className="font-serif text-xl tabular-nums">{formatCurrency(r.current_price)}</p>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#747D75]">
                        <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Up to {r.max_occupancy} guests</span>
                        <span className="tabular-nums">Base {formatCurrency(r.base_price)}/night</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {(r.amenities || []).slice(0, 3).map((a) => (
                          <span key={a} className="px-2 py-0.5 rounded bg-[#F2EDE2] text-[11px] text-[#202822]">{a}</span>
                        ))}
                      </div>
                    </div>
                    <div className="pt-3 border-t border-[#E7E3DA] flex items-center justify-between gap-2">
                      <select
                        value={r.status}
                        onChange={(e) => handleStatusChange(r.id, e.target.value)}
                        className="text-xs rounded-md border border-[#D6D0C4] bg-[#FCFBF8] px-2.5 py-1.5 text-[#202822] focus:border-[#142D26] focus:outline-none"
                      >
                        {ROOM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <div className="flex items-center gap-1.5">
                        {isAdmin && (
                          <>
                            <button onClick={() => openEditRoom(r)} className="luxury-icon-btn w-8 h-8" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                            <button onClick={() => setConfirmDel(r)} className="luxury-icon-btn w-8 h-8 hover:border-[#9E4D3E] hover:text-[#9E4D3E]" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                          </>
                        )}
                        <button onClick={() => navigate('/reservations')} className="luxury-btn-primary text-xs py-1.5 px-3">Reserve</button>
                      </div>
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
                      <th className="px-5 py-3.5 text-left">Suite</th>
                      <th className="px-5 py-3.5 text-left">Sanctuary</th>
                      <th className="px-5 py-3.5 text-left">Category</th>
                      <th className="px-5 py-3.5 text-center">Guests</th>
                      <th className="px-5 py-3.5 text-right">Base Rate</th>
                      <th className="px-5 py-3.5 text-right">Active Rate</th>
                      <th className="px-5 py-3.5 text-left">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E3DA]">
                    {rooms.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F2EDE2]/35 transition-colors">
                        <td className="px-5 py-3 font-semibold text-[#142D26]">#{r.room_number}</td>
                        <td className="px-5 py-3 text-xs text-[#747D75]">{r.property_name}</td>
                        <td className="px-5 py-3">{r.room_type}</td>
                        <td className="px-5 py-3 text-center text-xs tabular-nums">{r.max_occupancy}</td>
                        <td className="px-5 py-3 text-right text-[#747D75] tabular-nums">{formatCurrency(r.base_price)}</td>
                        <td className="px-5 py-3 text-right font-semibold text-[#142D26] tabular-nums">{formatCurrency(r.current_price)}</td>
                        <td className="px-5 py-3">
                          <select
                            value={r.status}
                            onChange={(e) => handleStatusChange(r.id, e.target.value)}
                            className="text-xs rounded-md border border-[#D6D0C4] px-2 py-1 bg-[#FCFBF8]"
                          >
                            {ROOM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {isAdmin && (
                            <div className="inline-flex gap-1.5">
                              <button onClick={() => openEditRoom(r)} className="luxury-icon-btn w-7 h-7"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setConfirmDel(r)} className="luxury-icon-btn w-7 h-7 hover:text-[#9E4D3E]"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'housekeeping' && (
        <div className="luxury-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                <tr>
                  <th className="px-5 py-3.5 text-left">Suite</th>
                  <th className="px-5 py-3.5 text-left">Care Type</th>
                  <th className="px-5 py-3.5 text-left">Assigned Team</th>
                  <th className="px-5 py-3.5 text-left">Priority</th>
                  <th className="px-5 py-3.5 text-left">Notes</th>
                  <th className="px-5 py-3.5 text-left">Status</th>
                  <th className="px-5 py-3.5 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F2EDE2]/35 transition-colors">
                    <td className="px-5 py-3 font-medium text-[#202822]">{t.property_name} • #{t.room_number}</td>
                    <td className="px-5 py-3">{t.task_type}</td>
                    <td className="px-5 py-3 text-xs text-[#747D75]">{t.assigned_to}</td>
                    <td className="px-5 py-3"><StatusBadge status={t.priority} /></td>
                    <td className="px-5 py-3 text-xs text-[#747D75] max-w-xs truncate">{t.notes || '—'}</td>
                    <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <select
                        value={t.status}
                        onChange={(e) => updateTaskStatus(t.id, e.target.value)}
                        className="text-xs rounded-md border border-[#D6D0C4] px-2.5 py-1 bg-[#FCFBF8]"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Room Modal */}
      <Modal open={roomModal} onClose={() => setRoomModal(false)} title={editingRoom ? 'Edit Accommodation' : 'Add Accommodation'} size="lg">
        <form onSubmit={saveRoom} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="luxury-label">Sanctuary</label>
              <select className="luxury-input" required disabled={!!editingRoom} value={roomForm.property_id} onChange={(e) => setRoomForm({ ...roomForm, property_id: e.target.value })}>
                <option value="">Select sanctuary</option>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="luxury-label">Suite / Room Number</label>
              <input className="luxury-input" required value={roomForm.room_number} onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Category</label>
              <select className="luxury-input" value={roomForm.room_type} onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })}>
                {['Standard', 'Deluxe', 'Executive', 'Suite', 'Villa'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="luxury-label">Status</label>
              <select className="luxury-input" value={roomForm.status} onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}>
                {ROOM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="luxury-label">Base Nightly Rate ($)</label>
              <input type="number" min="1" required className="luxury-input" value={roomForm.base_price} onChange={(e) => setRoomForm({ ...roomForm, base_price: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Guest Capacity</label>
              <input type="number" min="1" max="12" required className="luxury-input" value={roomForm.max_occupancy} onChange={(e) => setRoomForm({ ...roomForm, max_occupancy: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Min Price Guardrail ($)</label>
              <input type="number" min="1" required className="luxury-input" value={roomForm.min_price} onChange={(e) => setRoomForm({ ...roomForm, min_price: e.target.value })} />
            </div>
            <div>
              <label className="luxury-label">Max Price Guardrail ($)</label>
              <input type="number" min="1" required className="luxury-input" value={roomForm.max_price} onChange={(e) => setRoomForm({ ...roomForm, max_price: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="luxury-label">Amenities (comma separated)</label>
            <input className="luxury-input" value={roomForm.amenities} onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })} />
          </div>
          <div>
            <label className="luxury-label">Description</label>
            <textarea rows={2} className="luxury-input" value={roomForm.description} onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="luxury-btn-secondary" onClick={() => setRoomModal(false)}>Cancel</button>
            <button type="submit" className="luxury-btn-primary">{editingRoom ? 'Save Changes' : 'Create Suite'}</button>
          </div>
        </form>
      </Modal>

      {/* Housekeeping Task Modal */}
      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="Assign Housekeeping / Maintenance" size="md">
        <form onSubmit={createTask} className="space-y-4">
          <div>
            <label className="luxury-label">Suite</label>
            <select className="luxury-input" required value={taskForm.room_id} onChange={(e) => setTaskForm({ ...taskForm, room_id: e.target.value })}>
              <option value="">Select suite</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.property_name} — #{r.room_number} ({r.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="luxury-label">Task Type</label>
              <select className="luxury-input" value={taskForm.task_type} onChange={(e) => setTaskForm({ ...taskForm, task_type: e.target.value })}>
                <option value="Turnover Cleaning">Turnover Cleaning</option>
                <option value="Deep Clean">Deep Clean</option>
                <option value="Inspection">Inspection</option>
                <option value="Linen Change">Linen Change</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
            <div>
              <label className="luxury-label">Priority</label>
              <select className="luxury-input" value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="luxury-label">Assigned Team</label>
            <input className="luxury-input" value={taskForm.assigned_to} onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })} />
          </div>
          <div>
            <label className="luxury-label">Notes</label>
            <textarea rows={2} className="luxury-input" value={taskForm.notes} onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="luxury-btn-secondary" onClick={() => setTaskModal(false)}>Cancel</button>
            <button type="submit" className="luxury-btn-premium">Assign Task</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDel}
        title="Delete Suite"
        message={`Remove Suite #${confirmDel?.room_number} at ${confirmDel?.property_name}?`}
        confirmLabel="Delete"
        danger
        onConfirm={deleteRoom}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
