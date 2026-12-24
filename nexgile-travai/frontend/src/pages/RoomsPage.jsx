import React, { useEffect, useState } from 'react';
import { BedDouble, Plus, Pencil, Trash2, Search, Sparkles } from 'lucide-react';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog, EmptyState, LoadingSpinner, Modal, StatusBadge, formatCurrency } from '../components/UI';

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
  amenities: 'Free Wi-Fi, Smart TV, Coffee Maker',
  description: '',
};

export default function RoomsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('rooms');
  const [rooms, setRooms] = useState([]);
  const [properties, setProperties] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [propFilter, setPropFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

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
  }, [propFilter, statusFilter, search]);

  const handleStatusChange = async (roomId, status) => {
    try {
      await api.patch(`/api/rooms/${roomId}/status`, { status });
      showToast(`Room status updated to ${status}`);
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
      showToast(`Room #${confirmDel.room_number} deleted`);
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
      showToast('Housekeeping/Maintenance task assigned');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex rounded-lg bg-slate-200/70 p-1 w-fit">
          <button
            onClick={() => setTab('rooms')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${
              tab === 'rooms' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Room Inventory ({rooms.length})
          </button>
          <button
            onClick={() => setTab('housekeeping')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${
              tab === 'housekeeping' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Housekeeping & Maintenance ({tasks.length})
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setTaskForm({ ...taskForm, property_id: rooms[0]?.property_id || '', room_id: rooms[0]?.id || '' });
              setTaskModal(true);
            }}
            className="btn-secondary"
          >
            <Sparkles className="w-4 h-4 text-teal-600" /> Assign Task
          </button>
          {isAdmin && (
            <button onClick={openCreateRoom} className="btn-primary">
              <Plus className="w-4 h-4" /> Add Room
            </button>
          )}
        </div>
      </div>

      {tab === 'rooms' && (
        <>
          <div className="card p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input className="input-field pl-9" placeholder="Search room number or type..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="input-field sm:w-56" value={propFilter} onChange={(e) => setPropFilter(e.target.value)}>
              <option value="">All Properties</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select className="input-field sm:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {ROOM_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="card overflow-hidden">
            {loading ? (
              <LoadingSpinner />
            ) : rooms.length === 0 ? (
              <EmptyState icon={BedDouble} title="No rooms match your filter" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 text-left">Room</th>
                      <th className="px-5 py-3 text-left">Property</th>
                      <th className="px-5 py-3 text-left">Type</th>
                      <th className="px-5 py-3 text-center">Capacity</th>
                      <th className="px-5 py-3 text-right">Base Rate</th>
                      <th className="px-5 py-3 text-right">Active Rate</th>
                      <th className="px-5 py-3 text-left">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rooms.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-semibold text-slate-900">#{r.room_number}</td>
                        <td className="px-5 py-3 text-xs text-slate-700">{r.property_name}</td>
                        <td className="px-5 py-3">{r.room_type}</td>
                        <td className="px-5 py-3 text-center text-xs">{r.max_occupancy} guests</td>
                        <td className="px-5 py-3 text-right text-slate-500">{formatCurrency(r.base_price)}</td>
                        <td className="px-5 py-3 text-right font-semibold text-blue-700">{formatCurrency(r.current_price)}</td>
                        <td className="px-5 py-3">
                          <select
                            value={r.status}
                            onChange={(e) => handleStatusChange(r.id, e.target.value)}
                            className="text-xs rounded-md border border-slate-200 px-2 py-1 bg-white focus:border-blue-600 focus:outline-none"
                          >
                            {ROOM_STATUSES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {isAdmin && (
                            <div className="inline-flex gap-1.5">
                              <button onClick={() => openEditRoom(r)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setConfirmDel(r)} className="p-1.5 rounded hover:bg-rose-50 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'housekeeping' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">Room</th>
                  <th className="px-5 py-3 text-left">Task Type</th>
                  <th className="px-5 py-3 text-left">Assigned To</th>
                  <th className="px-5 py-3 text-left">Priority</th>
                  <th className="px-5 py-3 text-left">Notes</th>
                  <th className="px-5 py-3 text-left">Status</th>
                  <th className="px-5 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium">{t.property_name} • #{t.room_number}</td>
                    <td className="px-5 py-3">{t.task_type}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{t.assigned_to}</td>
                    <td className="px-5 py-3"><StatusBadge status={t.priority} /></td>
                    <td className="px-5 py-3 text-xs text-slate-500 max-w-xs truncate">{t.notes || '—'}</td>
                    <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <select
                        value={t.status}
                        onChange={(e) => updateTaskStatus(t.id, e.target.value)}
                        className="text-xs rounded-md border border-slate-200 px-2 py-1 bg-white"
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
      <Modal open={roomModal} onClose={() => setRoomModal(false)} title={editingRoom ? 'Edit Room' : 'Add Room'} size="lg">
        <form onSubmit={saveRoom} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Property</label>
              <select className="input-field" required disabled={!!editingRoom} value={roomForm.property_id} onChange={(e) => setRoomForm({ ...roomForm, property_id: e.target.value })}>
                <option value="">Select property</option>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Room Number</label>
              <input className="input-field" required value={roomForm.room_number} onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Room Type</label>
              <select className="input-field" value={roomForm.room_type} onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })}>
                <option value="Standard">Standard</option>
                <option value="Deluxe">Deluxe</option>
                <option value="Executive">Executive</option>
                <option value="Suite">Suite</option>
                <option value="Villa">Villa</option>
              </select>
            </div>
            <div>
              <label className="label-text">Status</label>
              <select className="input-field" value={roomForm.status} onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}>
                {ROOM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Base Price ($)</label>
              <input type="number" min="1" required className="input-field" value={roomForm.base_price} onChange={(e) => setRoomForm({ ...roomForm, base_price: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Max Occupancy</label>
              <input type="number" min="1" max="12" required className="input-field" value={roomForm.max_occupancy} onChange={(e) => setRoomForm({ ...roomForm, max_occupancy: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Min Price Limit ($)</label>
              <input type="number" min="1" required className="input-field" value={roomForm.min_price} onChange={(e) => setRoomForm({ ...roomForm, min_price: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Max Price Limit ($)</label>
              <input type="number" min="1" required className="input-field" value={roomForm.max_price} onChange={(e) => setRoomForm({ ...roomForm, max_price: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-text">Amenities (comma separated)</label>
            <input className="input-field" value={roomForm.amenities} onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea rows={2} className="input-field" value={roomForm.description} onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setRoomModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary">{editingRoom ? 'Save Changes' : 'Create Room'}</button>
          </div>
        </form>
      </Modal>

      {/* Housekeeping Task Modal */}
      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="Assign Housekeeping / Maintenance Task" size="md">
        <form onSubmit={createTask} className="space-y-4">
          <div>
            <label className="label-text">Room</label>
            <select className="input-field" required value={taskForm.room_id} onChange={(e) => setTaskForm({ ...taskForm, room_id: e.target.value })}>
              <option value="">Select room</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.property_name} — #{r.room_number} ({r.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-text">Task Type</label>
              <select className="input-field" value={taskForm.task_type} onChange={(e) => setTaskForm({ ...taskForm, task_type: e.target.value })}>
                <option value="Turnover Cleaning">Turnover Cleaning</option>
                <option value="Deep Clean">Deep Clean</option>
                <option value="Inspection">Inspection</option>
                <option value="Linen Change">Linen Change</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
            <div>
              <label className="label-text">Priority</label>
              <select className="input-field" value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Assigned Team / Staff</label>
            <input className="input-field" value={taskForm.assigned_to} onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Notes</label>
            <textarea rows={2} className="input-field" value={taskForm.notes} onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setTaskModal(false)}>Cancel</button>
            <button type="submit" className="btn-teal">Create Task</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDel}
        title="Delete Room"
        message={`Delete Room #${confirmDel?.room_number} at ${confirmDel?.property_name}?`}
        confirmLabel="Delete"
        danger
        onConfirm={deleteRoom}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
