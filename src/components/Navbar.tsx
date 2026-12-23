import React from 'react';
import { Calendar, Users, DollarSign, Stethoscope, Settings as SettingsIcon, BarChart3 } from 'lucide-react';

export type ActiveTab = 'specialties' | 'odontogram' | 'appointments' | 'patients' | 'budgets' | 'accounting' | 'settings';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  todayAppointmentsCount: number;
  clinicName?: string;
  syncStatus?: 'idle' | 'syncing' | 'synced' | 'error';
  onSyncNow?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  todayAppointmentsCount,
  clinicName = 'Colsul',
  syncStatus = 'synced',
  onSyncNow
}) => {
  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'specialties', label: 'Especialidades', icon: <Stethoscope className="w-3.5 h-3.5" /> },
    { id: 'appointments', label: 'Turnos', icon: <Calendar className="w-3.5 h-3.5" />, badge: todayAppointmentsCount },
    { id: 'patients', label: 'Historias', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'budgets', label: 'Presupuestos', icon: <DollarSign className="w-3.5 h-3.5" /> },
    { id: 'accounting', label: 'Contabilidad', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'settings', label: 'Configuración', icon: <SettingsIcon className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 h-16">
          
          {/* Logo Brand */}
          <div className="flex items-center space-x-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white font-black text-lg flex items-center justify-center shadow-md ring-2 ring-teal-200 shrink-0">
              🏥
            </div>
            <div className="whitespace-nowrap">
              <h1 className="font-extrabold text-base text-slate-900 tracking-tight leading-tight flex items-center gap-1.5">
                {clinicName}
                <span className="hidden xl:inline-block text-[10px] font-bold uppercase bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full border border-teal-200">
                  Policonsultorio
                </span>
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-400 font-medium leading-tight">15 Especialidades · 10 Boxes</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center space-x-0.5 bg-slate-100 p-1 rounded-2xl border border-slate-200 shrink-0 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeTab === item.id || (item.id === 'specialties' && activeTab === 'odontogram');
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center space-x-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-white text-teal-700 shadow-sm ring-1 ring-slate-200'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="ml-0.5 bg-teal-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full leading-none">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Actions & Profile */}
          <div className="flex items-center space-x-2 shrink-0">
            {/* MySQL Sync Pill Button */}
            {onSyncNow && (
              <button
                onClick={onSyncNow}
                disabled={syncStatus === 'syncing'}
                className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                  syncStatus === 'syncing'
                    ? 'bg-amber-50 border-amber-300 text-amber-800 animate-pulse'
                    : syncStatus === 'error'
                    ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 shadow-2xs'
                }`}
                title="Sincronizar cambios con MySQL Ferozo (DonWeb)"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${
                  syncStatus === 'syncing' ? 'bg-amber-500 animate-ping' :
                  syncStatus === 'error' ? 'bg-rose-500' : 'bg-emerald-500'
                }`} />
                <span className="font-mono text-[11px]">
                  {syncStatus === 'syncing' ? 'Sync...' : 'MySQL'}
                </span>
                <span className="text-[10px] bg-white/80 px-1 py-0.2 rounded text-slate-700 font-semibold">
                  ↻
                </span>
              </button>
            )}

            {/* User profile badge */}
            <div className="hidden xl:flex items-center space-x-2 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 whitespace-nowrap shrink-0">
              <div className="w-7 h-7 rounded-full bg-teal-600 text-white font-bold text-[11px] flex items-center justify-center shadow-xs shrink-0">
                OA
              </div>
              <div className="text-left leading-tight">
                <span className="block font-bold text-[11px] text-slate-800">Omar Adamo</span>
                <span className="block text-[10px] text-teal-600 font-semibold">Director</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </header>
  );
};
