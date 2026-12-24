import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  BedDouble,
  CalendarCheck2,
  TrendingUp,
  Compass,
  Sparkles,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  Search,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import CommandPalette from '../components/CommandPalette';
import { SlideDrawer } from '../components/UI';

const NAV_GROUPS = [
  {
    title: 'Sanctuary',
    items: [
      { label: 'Overview', to: '/', icon: LayoutDashboard, roles: ['admin', 'staff', 'guest'] },
      { label: 'Marketplace', to: '/marketplace', icon: Compass, roles: ['admin', 'staff', 'guest'] },
      { label: 'AI Concierge', to: '/concierge', icon: Sparkles, roles: ['admin', 'staff', 'guest'] },
    ],
  },
  {
    title: 'Portfolio',
    items: [
      { label: 'Properties', to: '/properties', icon: Building2, roles: ['admin', 'staff'] },
      { label: 'Rooms & Care', to: '/rooms', icon: BedDouble, roles: ['admin', 'staff'] },
      { label: 'Reservations', to: '/reservations', icon: CalendarCheck2, roles: ['admin', 'staff', 'guest'] },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { label: 'Revenue Studio', to: '/revenue', icon: TrendingUp, roles: ['admin', 'staff'] },
      { label: 'Guest Relations', to: '/guests', icon: Users, roles: ['admin', 'staff'] },
      { label: 'Analytics', to: '/analytics', icon: BarChart3, roles: ['admin', 'staff'] },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Settings', to: '/settings', icon: Settings, roles: ['admin', 'staff', 'guest'] },
    ],
  },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [propMenuOpen, setPropMenuOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [properties, setProperties] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState('All Properties');

  const role = user?.role || 'guest';
  const unreadCount = notifs.filter((n) => !n.is_read).length;

  const flatItems = NAV_GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, group: g.title })));
  const activeItem =
    flatItems.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to))) ||
    flatItems[0];

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    api.get('/api/notifications').then((res) => setNotifs(res.data)).catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    api.get('/api/properties').then((res) => setProperties(res.data)).catch(() => {});
  }, []);

  const markRead = async (id) => {
    try {
      await api.post(`/api/notifications/${id}/read`);
      setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {}
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleLabels = {
    admin: 'Portfolio Director',
    staff: 'Hospitality Staff',
    guest: 'Preferred Guest',
  };

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const SidebarBody = (
    <div className="flex flex-col h-full bg-[#151917] text-[#A4B3A5] border-r border-white/5 select-none">
      {/* Brand Wordmark */}
      <div className={`h-16 flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-5'} border-b border-white/[0.06]`}>
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-7 h-7 rounded-full border border-[#C5A46D]/70 bg-[#142D26] flex items-center justify-center shrink-0">
            <span className="font-serif text-sm font-semibold text-[#C5A46D] leading-none">T</span>
          </div>
          {!collapsed && (
            <div className="truncate">
              <p className="font-serif text-[19px] tracking-[0.04em] text-[#F8F5EE] leading-none">
                Trav<span className="text-[#C5A46D]">AI</span>
              </p>
              <p className="text-[9px] uppercase tracking-[0.22em] text-[#747D75] mt-0.5">by Nexgile</p>
            </div>
          )}
        </div>
        <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1 text-[#A4B3A5] hover:text-[#F8F5EE]">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => i.roles.includes(role));
          if (items.length === 0) return null;
          return (
            <div key={group.title}>
              {!collapsed && (
                <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5B645D]">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `relative flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-[#142D26] text-[#F8F5EE]'
                            : 'text-[#A4B3A5] hover:text-[#F8F5EE] hover:bg-white/[0.04]'
                        } ${collapsed ? 'justify-center px-2' : ''}`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#C5A46D]" />
                          )}
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#C5A46D]' : ''}`} />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Collapse Toggle + Sign out */}
      <div className="p-2.5 border-t border-white/[0.06] space-y-1">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className={`hidden lg:flex w-full items-center gap-3 px-3 py-2 rounded-lg text-xs text-[#747D75] hover:text-[#F8F5EE] hover:bg-white/[0.04] transition-colors ${collapsed ? 'justify-center px-2' : ''}`}
          title={collapsed ? 'Expand rail' : 'Collapse rail'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          {!collapsed && <span>Collapse rail</span>}
        </button>
        <button
          onClick={handleLogout}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-[#A4B3A5] hover:text-[#F8F5EE] hover:bg-[#9E4D3E]/25 transition-colors ${collapsed ? 'justify-center px-2' : ''}`}
          title="Sign out"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F5EE]">
      {/* Desktop Slim Collapsible Rail */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? 'w-[68px]' : 'w-[228px]'}`}>
        <div className="sticky top-0 h-screen">{SidebarBody}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#151917]/60 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 h-full z-10">{SidebarBody}</div>
        </div>
      )}

      {/* Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Refined Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-[#F8F5EE]/92 backdrop-blur-md border-b border-[#E7E3DA] flex items-center justify-between gap-4 px-4 sm:px-7">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden luxury-icon-btn w-9 h-9"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#747D75]">
                <span>{activeItem.group}</span>
                <span className="text-[#C5A46D]">/</span>
                <span className="text-[#142D26] font-semibold truncate">{activeItem.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Property Switcher */}
            {role !== 'guest' && (
              <div className="relative hidden md:block">
                <button
                  onClick={() => setPropMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#D6D0C4] bg-[#FCFBF8] text-xs font-medium text-[#202822] hover:border-[#C5A46D] transition-colors max-w-[200px]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#142D26] shrink-0" />
                  <span className="truncate">{selectedProperty}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#747D75] shrink-0" />
                </button>
                {propMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setPropMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-60 bg-[#FCFBF8] border border-[#E7E3DA] rounded-[10px] shadow-elevated z-50 py-1.5 page-enter">
                      <button
                        onClick={() => { setSelectedProperty('All Properties'); setPropMenuOpen(false); }}
                        className={`w-full text-left px-3.5 py-2 text-xs hover:bg-[#F2EDE2] ${selectedProperty === 'All Properties' ? 'font-semibold text-[#142D26]' : 'text-[#747D75]'}`}
                      >
                        All Properties ({properties.length})
                      </button>
                      <div className="my-1 border-t border-[#E7E3DA]" />
                      {properties.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => { setSelectedProperty(p.name); setPropMenuOpen(false); navigate('/properties'); }}
                          className="w-full text-left px-3.5 py-2 text-xs text-[#202822] hover:bg-[#F2EDE2] flex items-center justify-between"
                        >
                          <span className="truncate">{p.name}</span>
                          <span className="text-[10px] text-[#747D75]">{p.location.split(',')[0]}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Ctrl+K Search Trigger */}
            <button
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#E7E3DA] bg-[#FCFBF8] text-xs text-[#747D75] hover:border-[#C5A46D] hover:text-[#202822] transition-colors"
              title="Open command palette (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
              <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[#EFEBE2] text-[#747D75]">⌘K</kbd>
            </button>
            <button onClick={() => setCmdOpen(true)} className="sm:hidden luxury-icon-btn w-9 h-9" aria-label="Search">
              <Search className="w-4 h-4" />
            </button>

            {/* Notifications */}
            <button
              onClick={() => setNotifOpen(true)}
              className="relative luxury-icon-btn w-9 h-9"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C5A46D] ring-2 ring-[#FCFBF8]" />
              )}
            </button>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-[#E7E3DA] bg-[#FCFBF8] hover:border-[#C5A46D] transition-colors"
              >
                <span className="w-7 h-7 rounded-full bg-[#142D26] text-[#C5A46D] text-[11px] font-semibold flex items-center justify-center">
                  {initials}
                </span>
                <span className="hidden xl:block text-xs font-medium text-[#202822] max-w-[110px] truncate">
                  {user?.full_name}
                </span>
                <ChevronDown className="w-3 h-3 text-[#747D75]" />
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-[#FCFBF8] border border-[#E7E3DA] rounded-[10px] shadow-elevated z-50 p-2 page-enter">
                    <div className="px-3 py-2 border-b border-[#E7E3DA]">
                      <p className="text-xs font-semibold text-[#202822] truncate">{user?.full_name}</p>
                      <p className="text-[11px] text-[#747D75] truncate">{user?.email}</p>
                      <span className="inline-block mt-1.5 luxury-badge bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/40">
                        {roleLabels[role]}
                      </span>
                    </div>
                    <button
                      onClick={() => { setProfileOpen(false); navigate('/settings'); }}
                      className="w-full text-left px-3 py-2 mt-1 rounded-md text-xs text-[#202822] hover:bg-[#F2EDE2]"
                    >
                      Account & Preferences
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-3 py-2 rounded-md text-xs text-[#9E4D3E] hover:bg-[#F8ECE9]"
                    >
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Outlet with subtle transition */}
        <main key={location.pathname} className="flex-1 p-4 pb-24 sm:p-7 sm:pb-24 max-w-[1520px] w-full mx-auto page-enter">
          <Outlet />
        </main>
      </div>

      {/* Floating Refined AI Concierge Shortcut */}
      {!location.pathname.startsWith('/concierge') && (
        <button
          onClick={() => navigate('/concierge')}
          className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-[#142D26] text-[#F8F5EE] border border-[#C5A46D]/50 px-4 py-2.5 text-xs font-medium shadow-elevated hover:bg-[#1F4238] hover:-translate-y-0.5 transition-all duration-200"
          title="Open AI Concierge"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
          <span className="hidden sm:inline tracking-wide">AI Concierge</span>
        </button>
      )}

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />

      {/* Notification Slide-Over Drawer */}
      <SlideDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        subtitle={`${unreadCount} unread updates across your portfolio`}
        width="max-w-md"
      >
        {notifs.length === 0 ? (
          <p className="text-xs text-[#747D75] text-center py-10">You are completely caught up.</p>
        ) : (
          <div className="space-y-2.5">
            {notifs.map((n) => (
              <button
                key={n.id}
                onClick={() => markRead(n.id)}
                className={`w-full text-left p-4 rounded-[10px] border transition-colors ${
                  n.is_read
                    ? 'bg-[#FCFBF8] border-[#E7E3DA]'
                    : 'bg-[#F5EFE2]/60 border-[#C5A46D]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#202822]">{n.title}</p>
                  {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />}
                </div>
                <p className="text-xs text-[#747D75] mt-1 leading-relaxed">{n.message}</p>
                <p className="text-[10px] uppercase tracking-[0.1em] text-[#A4B3A5] mt-2">{n.category}</p>
              </button>
            ))}
          </div>
        )}
      </SlideDrawer>
    </div>
  );
}
