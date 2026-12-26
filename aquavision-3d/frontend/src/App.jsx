import React, { useEffect, useState, useCallback } from 'react';
import { api } from './services/api.js';
import { Sidebar } from './components/Sidebar.jsx';
import { TopBar } from './components/TopBar.jsx';
import { NotificationPanel } from './components/NotificationPanel.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { DigitalTwinPage } from './pages/DigitalTwinPage.jsx';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage.jsx';
import { AIPredictionsPage } from './pages/AIPredictionsPage.jsx';
import { SimulationPage } from './pages/SimulationPage.jsx';
import { SensorManagementPage } from './pages/SensorManagementPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';

export default function App() {
  const [activePage, setActivePage] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [health, setHealth] = useState(null);
  const [topology, setTopology] = useState(null);
  const [eventProfiles, setEventProfiles] = useState([]);
  const [sensors, setSensors] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [dataMode, setDataMode] = useState('simulated');
  const [backendOnline, setBackendOnline] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  // Simulation jump state shared across pages
  const [simSourceMp, setSimSourceMp] = useState('MP-02');
  const [simIsolationNode, setSimIsolationNode] = useState('NODE_ROOF_HDR');
  const [simAutoRunToken, setSimAutoRunToken] = useState(0);

  const fetchAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [h, net, latest, al] = await Promise.all([
        api.getHealth(),
        api.getNetwork(),
        api.getLatestReadings(),
        api.getAlerts(40),
      ]);
      setHealth(h);
      setTopology(net.topology);
      setEventProfiles(net.event_profiles || []);
      setSensors(latest.sensors || []);
      setDataMode(latest.data_mode || 'simulated');
      setAlerts(al.alerts || []);
      setBackendOnline(true);
    } catch (err) {
      console.error('Backend sync failed:', err);
      setBackendOnline(false);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleSimulateFromNode = (mpId) => {
    setSimSourceMp(mpId);
    setSimAutoRunToken((n) => n + 1);
    setActivePage('simulation');
  };

  const handleIsolateNode = (nodeId) => {
    setSimIsolationNode(nodeId);
    setActivePage('simulation');
  };

  const handleStartHackathonDemo = async () => {
    setDemoLoading(true);
    try {
      await api.injectSensorAnomaly({ mp_id: 'MP-02', event_id: 'chemical_shift' });
      await fetchAll();
      setSimSourceMp('MP-02');
      setSimIsolationNode('NODE_ROOF_HDR');
      setSimAutoRunToken((n) => n + 1);
      setActivePage('simulation');
    } catch (err) {
      console.error('Demo mode error:', err);
    } finally {
      setDemoLoading(false);
    }
  };

  const activeAnomalyCount = sensors.filter(
    (s) => s.water_status === 'warning' || s.water_status === 'critical'
  ).length;

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return (
          <OverviewPage
            topology={topology}
            sensors={sensors}
            alerts={alerts}
            health={health}
            dataMode={dataMode}
            onNavigate={setActivePage}
            onStartHackathonDemo={handleStartHackathonDemo}
          />
        );
      case 'twin':
        return (
          <DigitalTwinPage
            topology={topology}
            sensors={sensors}
            onSimulateFromNode={handleSimulateFromNode}
            onIsolateNode={handleIsolateNode}
          />
        );
      case 'monitoring':
        return (
          <LiveMonitoringPage
            sensors={sensors}
            dataMode={dataMode}
            storageLabel={health?.storage?.label}
            onDataUpdated={fetchAll}
          />
        );
      case 'ai':
        return <AIPredictionsPage onSimulateFromNode={handleSimulateFromNode} />;
      case 'simulation':
        return (
          <SimulationPage
            topology={topology}
            sensors={sensors}
            eventProfiles={eventProfiles}
            initialSourceMp={simSourceMp}
            initialIsolationNode={simIsolationNode}
            autoRunToken={simAutoRunToken}
            onSimulationSaved={fetchAll}
          />
        );
      case 'sensors':
        return (
          <SensorManagementPage
            sensors={sensors}
            dataMode={dataMode}
            storageLabel={health?.storage?.label}
            onDataUpdated={fetchAll}
          />
        );
      case 'reports':
        return <ReportsPage />;
      default:
        return null;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#040a17] text-slate-100">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        alertCount={activeAnomalyCount}
      />

      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopBar
          activePage={activePage}
          onOpenSidebar={() => setSidebarOpen(true)}
          onToggleNotifications={() => setNotificationsOpen((o) => !o)}
          alertCount={alerts.length}
          dataMode={dataMode}
          onRefresh={fetchAll}
          isRefreshing={isRefreshing}
          onStartHackathonDemo={handleStartHackathonDemo}
          demoLoading={demoLoading}
          backendOnline={backendOnline}
        />

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {!backendOnline && (
            <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
              Cannot reach the Flask backend at <code className="text-white">http://localhost:5000</code>.
              Start it with <code className="text-white">python backend/app.py</code> and click refresh.
            </div>
          )}
          {renderPage()}
        </main>
      </div>

      <NotificationPanel
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        alerts={alerts}
        onSelectAlert={(al) => {
          if (al?.mp_id) handleSimulateFromNode(al.mp_id);
        }}
      />
    </div>
  );
}
