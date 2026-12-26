import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { EquipmentPage } from './pages/EquipmentPage';
import { TankJournalPage } from './pages/TankJournalPage';
import { DeliveriesPage } from './pages/DeliveriesPage';
import { NozzleSalesPage } from './pages/NozzleSalesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ShiftsPage } from './pages/ShiftsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/equipment" element={<EquipmentPage />} />
          <Route path="/tanks" element={<TankJournalPage />} />
          <Route path="/deliveries" element={<DeliveriesPage />} />
          <Route path="/sales" element={<NozzleSalesPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/shifts" element={<ShiftsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
};

export default App;
