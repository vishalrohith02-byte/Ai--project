import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { api } from './api/client';
import { useAuth } from './context/AuthContext';
import AiInsightsTab from './components/AiInsightsTab';
import AuthPage from './components/AuthPage';
import DataExplorerTab from './components/DataExplorerTab';
import DepartmentTab from './components/DepartmentTab';
import Header from './components/Header';
import OverviewTab from './components/OverviewTab';
import ReportsTab from './components/ReportsTab';
import SatisfactionOvertimeTab from './components/SatisfactionOvertimeTab';
import SettingsModal from './components/SettingsModal';
import Sidebar from './components/Sidebar';

export default function App() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState(null);
  const [analyticsPayload, setAnalyticsPayload] = useState(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [globalError, setGlobalError] = useState('');

  const loadDatasets = async (preferredId = null) => {
    try {
      const res = await api.listDatasets();
      const list = res.datasets || [];
      setDatasets(list);
      if (preferredId && list.some((d) => d.id === preferredId)) {
        setSelectedDatasetId(preferredId);
      } else if (list.length > 0 && (!selectedDatasetId || !list.some((d) => d.id === selectedDatasetId))) {
        setSelectedDatasetId(list[0].id);
      } else if (list.length === 0) {
        setSelectedDatasetId(null);
      }
    } catch (err) {
      setGlobalError(err.message || 'Could not load datasets.');
    }
  };

  const loadAnalytics = async (datasetId) => {
    if (!datasetId) return;
    setLoadingDashboard(true);
    setGlobalError('');
    try {
      const res = await api.getAnalytics(datasetId);
      setAnalyticsPayload(res);
    } catch (err) {
      setGlobalError(err.message || 'Could not load workforce analytics.');
    } finally {
      setLoadingDashboard(false);
    }
  };

  const handleQuickDownloadPdf = async () => {
    if (!selectedDatasetId) return;
    setGlobalError('');
    try {
      await api.downloadFile(
        `/api/reports/${selectedDatasetId}/pdf`,
        `HR_Attrition_Report_${selectedDatasetId}.pdf`
      );
    } catch (err) {
      setGlobalError(err.message || 'PDF report download failed.');
    }
  };

  useEffect(() => {
    if (user) {
      loadDatasets();
    } else {
      setDatasets([]);
      setSelectedDatasetId(null);
      setAnalyticsPayload(null);
      setGlobalError('');
    }
  }, [user?.id]);

  useEffect(() => {
    if (user && selectedDatasetId) {
      loadAnalytics(selectedDatasetId);
    }
  }, [user?.id, selectedDatasetId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 app-bg">
        <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          <span className="text-sm font-medium">Loading HR Pulse AI...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const currentDataset = datasets.find((d) => d.id === selectedDatasetId) || analyticsPayload?.dataset;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 app-bg text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          datasets={datasets}
          selectedDatasetId={selectedDatasetId}
          onSelectDataset={setSelectedDatasetId}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onGoToUpload={() => setActiveTab('data')}
          onQuickDownloadPdf={handleQuickDownloadPdf}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {globalError && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-600 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{globalError}</span>
              </div>
              <button
                onClick={() => setGlobalError('')}
                className="p-1 rounded-lg hover:bg-rose-500/20"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {loadingDashboard && !analyticsPayload ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
              <span className="text-sm">Computing workforce analytics...</span>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewTab
                  dataset={currentDataset}
                  analytics={analyticsPayload?.analytics}
                  onNavigate={setActiveTab}
                  onQuickDownloadPdf={handleQuickDownloadPdf}
                />
              )}
              {activeTab === 'departments' && (
                <DepartmentTab analytics={analyticsPayload?.analytics} />
              )}
              {activeTab === 'satisfaction' && (
                <SatisfactionOvertimeTab analytics={analyticsPayload?.analytics} />
              )}
              {activeTab === 'data' && (
                <DataExplorerTab
                  datasets={datasets}
                  selectedDatasetId={selectedDatasetId}
                  analytics={analyticsPayload?.analytics}
                  onSelectDataset={setSelectedDatasetId}
                  onDatasetsChanged={async (newId) => {
                    const sameId = newId === selectedDatasetId;
                    await loadDatasets(newId);
                    if (newId && sameId) await loadAnalytics(newId);
                  }}
                />
              )}
              {activeTab === 'ai' && (
                <AiInsightsTab
                  dataset={currentDataset}
                  aiPayloadPreview={analyticsPayload?.ai_payload_preview}
                  latestReport={analyticsPayload?.latest_report}
                  onReportGenerated={(report) =>
                    setAnalyticsPayload((prev) => (prev ? { ...prev, latest_report: report } : prev))
                  }
                  onOpenSettings={() => setSettingsOpen(true)}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsTab
                  dataset={currentDataset}
                  analytics={analyticsPayload?.analytics}
                  latestReport={analyticsPayload?.latest_report}
                  onNavigate={setActiveTab}
                />
              )}
            </>
          )}
        </main>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
